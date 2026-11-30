import { createHmac } from "node:crypto";
import { decryptSecret, timingSafeEqualText } from "./crypto";
import { findConnectedAccountForWebhook, insertMessagesIgnore } from "./store";
import { ensureFreshAccessToken, tokenAad } from "./token-manager";
import { WebhookAuthError } from "./zalo";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

const SLACK_API_BASE = "https://slack.com/api";

export interface SlackConversation {
  id: string;
  name?: string;
  is_im?: boolean;
  is_mpim?: boolean;
  is_private?: boolean;
  is_member?: boolean;
  user?: string;
  last_read?: string;
}

export interface SlackRawMessage {
  ts: string;
  type?: string;
  subtype?: string;
  user?: string;
  bot_id?: string;
  username?: string;
  text?: string;
  thread_ts?: string;
}

export interface SlackAccountMeta {
  teamId?: string;
  teamName?: string;
  userId?: string;
  workspaceUrl?: string;
}

export function getSlackSigningSecret(): string | null {
  return (process.env.LIFE_INBOX_SLACK_SIGNING_SECRET ?? process.env.SLACK_SIGNING_SECRET ?? "").trim() || null;
}

export function resolveEnvSlackToken(): string | null {
  return (process.env.LIFE_INBOX_SLACK_TOKEN ?? process.env.SLACK_BOT_TOKEN ?? "").trim() || null;
}

export function verifySlackSignature(
  rawBody: string,
  timestampHeader: string | null,
  signatureHeader: string | null,
  signingSecretOverride?: string | null,
  nowSec: number = Math.floor(Date.now() / 1000),
): boolean {
  const secret = signingSecretOverride ?? getSlackSigningSecret();
  if (!secret || !timestampHeader || !signatureHeader) return false;
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) return false;
  const baseString = `v0:${timestampHeader}:${rawBody}`;
  const expected = "v0=" + createHmac("sha256", secret).update(baseString, "utf8").digest("hex");
  return timingSafeEqualText(signatureHeader.trim().toLowerCase(), expected.toLowerCase());
}

export function slackTsToIso(ts: string | undefined): string {
  const sec = Number(ts);
  if (!Number.isFinite(sec) || sec <= 0) return new Date().toISOString();
  return new Date(Math.floor(sec * 1000)).toISOString();
}

export function cleanSlackText(text: string, resolveUser?: (userId: string) => string | undefined): string {
  return text
    .replace(/<@([A-Z0-9]+)(?:\|([^>]+))?>/g, (_m, id: string, label?: string) => {
      const name = label || resolveUser?.(id) || id;
      return `@${name}`;
    })
    .replace(/<#([A-Z0-9]+)(?:\|([^>]+))?>/g, (_m, id: string, label?: string) => `#${label || id}`)
    .replace(/<(https?:\/\/[^|>]+)\|([^>]+)>/g, "$2 ($1)")
    .replace(/<(https?:\/\/[^>]+)>/g, "$1")
    .replace(/<!(here|channel|everyone)(?:\|[^>]+)?>/g, "@$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

const IGNORED_SUBTYPES = new Set([
  "channel_join",
  "channel_leave",
  "channel_topic",
  "channel_purpose",
  "channel_name",
  "channel_archive",
  "channel_unarchive",
  "group_join",
  "group_leave",
  "message_deleted",
  "message_changed",
  "tombstone",
]);

export function mapSlackMessage(
  userId: string,
  channel: SlackConversation,
  msg: SlackRawMessage,
  options?: {
    currentSlackUserId?: string;
    workspaceUrl?: string;
    resolveUser?: (slackUserId: string) => string | undefined;
  },
): UnifiedMessage | null {
  if (!msg.ts) return null;
  if (msg.subtype && IGNORED_SUBTYPES.has(msg.subtype)) return null;
  const rawText = (msg.text ?? "").trim();
  if (!rawText) return null;

  const resolveUser = options?.resolveUser;
  const bodyText = cleanSlackText(rawText, resolveUser);
  if (!bodyText) return null;

  const isOwn = Boolean(options?.currentSlackUserId && msg.user === options.currentSlackUserId);
  const senderName = isOwn
    ? "Bạn"
    : (msg.user ? resolveUser?.(msg.user) : undefined) || msg.username || (msg.bot_id ? "Slack Bot" : "Thành viên Slack");

  const dmPeerName = channel.is_im && channel.user ? resolveUser?.(channel.user) : undefined;
  const threadTitle = channel.is_im
    ? dmPeerName || senderName
    : channel.name
      ? `#${channel.name}`
      : `Slack #${channel.id}`;

  const msgSec = Number(msg.ts);
  const lastReadSec = channel.last_read ? Number(channel.last_read) : NaN;
  const isRead = isOwn || (Number.isFinite(lastReadSec) && Number.isFinite(msgSec) && msgSec <= lastReadSec);

  const baseUrl = options?.workspaceUrl?.replace(/\/$/, "");
  const sourceUrl = baseUrl ? `${baseUrl}/archives/${encodeURIComponent(channel.id)}/p${msg.ts.replace(".", "")}` : undefined;

  return {
    id: `slack:${channel.id}:${msg.ts}`,
    userId,
    channel: "slack",
    externalId: `${channel.id}:${msg.ts}`,
    threadId: channel.id,
    threadTitle,
    layout: "chat",
    senderName,
    bodyText,
    sentAt: slackTsToIso(msg.ts),
    isRead,
    sourceUrl,
  };
}

export interface SlackWebhookPayload {
  type?: string;
  challenge?: string;
  team_id?: string;
  event?: {
    type?: string;
    subtype?: string;
    channel?: string;
    user?: string;
    bot_id?: string;
    text?: string;
    ts?: string;
    event_ts?: string;
  };
}

export function mapSlackWebhookEvent(userId: string, payload: SlackWebhookPayload): UnifiedMessage[] {
  if (payload.type !== "event_callback" || !payload.event) return [];
  const ev = payload.event;
  if (ev.type !== "message" || ev.bot_id) return [];
  if (ev.subtype && IGNORED_SUBTYPES.has(ev.subtype)) return [];
  if (!ev.channel || !ev.ts || !ev.text?.trim()) return [];

  const mapped = mapSlackMessage(
    userId,
    { id: ev.channel, name: ev.channel },
    { ts: ev.ts, user: ev.user, text: ev.text, subtype: ev.subtype },
  );
  return mapped ? [mapped] : [];
}

async function slackApiGet<T>(
  token: string,
  method: string,
  params?: Record<string, string>,
  fetchImpl: typeof fetch = fetch,
): Promise<T & { ok: boolean; error?: string }> {
  const url = new URL(`${SLACK_API_BASE}/${method}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  }
  const res = await fetchImpl(url.href, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`Slack API ${method} lỗi HTTP ${res.status}`);
  return (await res.json()) as T & { ok: boolean; error?: string };
}

export async function testSlackToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{
  ok: boolean;
  team?: string;
  teamId?: string;
  user?: string;
  userId?: string;
  url?: string;
  error?: string;
}> {
  const res = await fetchImpl(`${SLACK_API_BASE}/auth.test`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    team?: string;
    team_id?: string;
    user?: string;
    user_id?: string;
    url?: string;
    error?: string;
  };
  return {
    ok: res.ok && data.ok === true,
    team: data.team,
    teamId: data.team_id,
    user: data.user,
    userId: data.user_id,
    url: data.url,
    error: data.error,
  };
}

export const slackConnector: Connector = {
  id: "slack",
  mode: "oauth",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    let token: string;
    if (account.accessTokenEnc) {
      token =
        account.expiresAt !== null
          ? await ensureFreshAccessToken(account)
          : decryptSecret(account.accessTokenEnc, tokenAad(account.userId, "slack", "access"));
    } else {
      const envToken = resolveEnvSlackToken();
      if (!envToken) throw new Error("Thiếu token kết nối Slack.");
      token = envToken;
    }

    let meta: SlackAccountMeta = {};
    if (account.metaJson) {
      try {
        meta = JSON.parse(account.metaJson) as SlackAccountMeta;
      } catch {
        meta = {};
      }
    }

    if (!meta.workspaceUrl || !meta.userId) {
      const auth = await testSlackToken(token);
      if (!auth.ok) {
        throw new Error(`Token Slack không hợp lệ (${auth.error || "auth.test failed"}). Vui lòng kết nối lại.`);
      }
      meta = {
        teamId: auth.teamId ?? meta.teamId,
        teamName: auth.team ?? meta.teamName,
        userId: auth.userId ?? meta.userId,
        workspaceUrl: auth.url ?? meta.workspaceUrl,
      };
    }

    // Fast path: request all conversation types; if missing_scope, query each type individually and merge
    let allChannels: SlackConversation[] = [];
    let listError: string | null = null;
    const combined = await slackApiGet<{ channels?: SlackConversation[]; needed?: string }>(token, "conversations.list", {
      types: "public_channel,private_channel,mpim,im",
      exclude_archived: "true",
      limit: "30",
    });
    if (combined.ok) {
      allChannels = combined.channels ?? [];
    } else if (combined.error === "missing_scope") {
      const seenIds = new Set<string>();
      for (const singleType of ["public_channel", "private_channel", "im", "mpim"]) {
        const res = await slackApiGet<{ channels?: SlackConversation[]; needed?: string }>(token, "conversations.list", {
          types: singleType,
          exclude_archived: "true",
          limit: "30",
        });
        if (res.ok) {
          for (const ch of res.channels ?? []) {
            if (!seenIds.has(ch.id)) {
              seenIds.add(ch.id);
              allChannels.push(ch);
            }
          }
        } else if (!listError) {
          listError = res.needed ? `${res.error} (cần thêm scope: ${res.needed})` : (res.error || "missing_scope");
        }
      }
      if (!allChannels.length && listError) {
        throw new Error(`Slack conversations.list lỗi: ${listError}`);
      }
    } else {
      throw new Error(`Slack conversations.list lỗi: ${combined.error || "unknown"}`);
    }

    const conversations = allChannels.filter((c) => c.is_im || c.is_mpim || c.is_member !== false);
    let prevCursors: Record<string, string> = {};
    if (cursor) {
      try {
        prevCursors = JSON.parse(cursor) as Record<string, string>;
      } catch {
        prevCursors = {};
      }
    }
    const nextCursors: Record<string, string> = { ...prevCursors };
    const sevenDaysAgoSec = String(Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60);

    const userCache = new Map<string, string>();
    async function lookupUser(slackUserId: string): Promise<string | undefined> {
      if (userCache.has(slackUserId)) return userCache.get(slackUserId);
      try {
        const res = await slackApiGet<{
          user?: { real_name?: string; name?: string; profile?: { display_name?: string; real_name?: string } };
        }>(token, "users.info", { user: slackUserId });
        const label =
          res.user?.profile?.display_name?.trim() ||
          res.user?.profile?.real_name?.trim() ||
          res.user?.real_name?.trim() ||
          res.user?.name?.trim();
        if (label) {
          userCache.set(slackUserId, label);
          return label;
        }
      } catch {
        // Ignore missing users:read scope gracefully
      }
      return undefined;
    }

    const messages: UnifiedMessage[] = [];
    let historyError: string | null = null;
    for (const conv of conversations) {
      if (conv.is_im && conv.user) {
        await lookupUser(conv.user);
      }
      const oldest = prevCursors[conv.id] || sevenDaysAgoSec;
      const hist = await slackApiGet<{ messages?: SlackRawMessage[]; needed?: string }>(token, "conversations.history", {
        channel: conv.id,
        limit: "25",
        oldest,
      });
      if (!hist.ok) {
        if (!historyError) {
          historyError = hist.needed ? `${hist.error} (cần thêm scope: ${hist.needed})` : (hist.error || "unknown");
        }
        continue;
      }

      let newestTs = prevCursors[conv.id] || "";
      for (const raw of hist.messages ?? []) {
        if (prevCursors[conv.id] && raw.ts === prevCursors[conv.id]) continue;
        if (raw.user) await lookupUser(raw.user);
        const mapped = mapSlackMessage(account.userId, conv, raw, {
          currentSlackUserId: meta.userId,
          workspaceUrl: meta.workspaceUrl,
          resolveUser: (uid) => userCache.get(uid),
        });
        if (!mapped) continue;
        messages.push(mapped);
        if (!newestTs || Number(raw.ts) > Number(newestTs)) newestTs = raw.ts;
        if (messages.length >= 100) break;
      }
      if (newestTs) nextCursors[conv.id] = newestTs;
      if (messages.length >= 100) break;
    }

    if (!messages.length && historyError) {
      throw new Error(`Slack conversations.history lỗi: ${historyError}`);
    }

    return {
      messages,
      nextCursor: JSON.stringify(nextCursors),
    };
  },

  async handleWebhook(req: Request): Promise<UnifiedMessage[]> {
    const rawBody = await req.text();
    const ts = req.headers.get("x-slack-request-timestamp");
    const sig = req.headers.get("x-slack-signature");
    if (!verifySlackSignature(rawBody, ts, sig)) {
      throw new WebhookAuthError("Chữ ký X-Slack-Signature không hợp lệ.");
    }
    const payload = JSON.parse(rawBody) as SlackWebhookPayload;
    const account = findConnectedAccountForWebhook("slack", payload.team_id);
    if (!account) return [];
    const mapped = mapSlackWebhookEvent(account.userId, payload);
    insertMessagesIgnore(mapped);
    return mapped;
  },
};
