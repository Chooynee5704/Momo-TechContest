import { decryptSecret, timingSafeEqualText, verifyHmacSha256Signature } from "./crypto";
import {
  findConnectedAccountForWebhook,
  getMessengerContactName,
  insertMessagesIgnore,
  upsertMessengerContact,
} from "./store";
import { tokenAad } from "./token-manager";
import { WebhookAuthError } from "./zalo";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

export function getMetaAppSecret(): string | null {
  return (process.env.META_APP_SECRET ?? process.env.LIFE_INBOX_META_APP_SECRET ?? "").trim() || null;
}

export function getMetaVerifyToken(): string | null {
  return (process.env.META_VERIFY_TOKEN ?? process.env.LIFE_INBOX_META_VERIFY_TOKEN ?? "").trim() || null;
}

export function verifyMessengerChallenge(requestUrl: URL, expectedVerifyToken?: string | null): string | null {
  const expected = expectedVerifyToken ?? getMetaVerifyToken();
  if (!expected) return null;
  const mode = requestUrl.searchParams.get("hub.mode");
  const token = requestUrl.searchParams.get("hub.verify_token");
  const challenge = requestUrl.searchParams.get("hub.challenge");
  if (mode !== "subscribe" || !token || !challenge) return null;
  if (!timingSafeEqualText(token, expected)) return null;
  return challenge;
}

export function verifyMessengerSignature(
  rawBody: string,
  signatureHeader: string | null,
  secretOverride?: string | null,
): boolean {
  const secret = secretOverride ?? getMetaAppSecret();
  if (!secret) return false;
  return verifyHmacSha256Signature(rawBody, secret, signatureHeader);
}

export interface MessengerWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    messaging?: Array<{
      sender?: { id?: string };
      recipient?: { id?: string };
      timestamp?: number;
      message?: {
        mid?: string;
        text?: string;
        is_echo?: boolean;
        attachments?: Array<{ type?: string }>;
      };
    }>;
  }>;
}

export function mapMessengerWebhookPayload(
  userId: string,
  payload: MessengerWebhookPayload,
  resolveName: (psid: string) => string | null,
): UnifiedMessage[] {
  const messages: UnifiedMessage[] = [];
  for (const entry of payload.entry ?? []) {
    for (const event of entry.messaging ?? []) {
      const msg = event.message;
      if (!msg || msg.is_echo) continue; // Ignore echo messages sent by the Page itself
      const mid = msg.mid?.trim();
      const psid = event.sender?.id?.trim();
      if (!mid || !psid) continue;

      const text =
        msg.text?.trim() ||
        (msg.attachments?.length ? `[Đính kèm: ${msg.attachments.map((a) => a.type ?? "tệp").join(", ")}]` : "");
      if (!text) continue;

      const senderName = resolveName(psid) || `Khách Messenger #${psid.slice(-4)}`;
      const sentAt =
        typeof event.timestamp === "number" && event.timestamp > 0
          ? new Date(event.timestamp).toISOString()
          : new Date().toISOString();

      messages.push({
        id: `messenger:${mid}`,
        userId,
        channel: "messenger",
        externalId: mid,
        threadId: psid,
        threadTitle: senderName,
        layout: "chat",
        senderName,
        bodyText: text,
        sentAt,
        isRead: false,
      });
    }
  }
  return messages;
}

interface ConversationsApiResponse {
  data?: Array<{
    id?: string;
    messages?: {
      data?: Array<{
        id?: string;
        message?: string;
        from?: { id?: string; name?: string; email?: string };
        created_time?: string;
      }>;
    };
  }>;
}

export async function syncMessengerHistory(
  account: ConnectedAccount,
  options?: { fetchImpl?: typeof fetch },
): Promise<UnifiedMessage[]> {
  let pageId = account.externalAccountId;
  if (!pageId && account.metaJson) {
    try {
      pageId = (JSON.parse(account.metaJson) as { pageId?: string }).pageId ?? "";
    } catch {
      pageId = "";
    }
  }
  const token = account.accessTokenEnc
    ? decryptSecret(account.accessTokenEnc, tokenAad(account.userId, "messenger", "access"))
    : (process.env.LIFE_INBOX_META_PAGE_TOKEN ?? "").trim();

  if (!pageId || !token) {
    throw new Error("Thiếu Page ID hoặc Page Access Token cho Messenger.");
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/conversations?platform=messenger&fields=messages{id,message,from,created_time}&limit=25&access_token=${encodeURIComponent(token)}`;
  const res = await fetchFn(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`Messenger Conversations API lỗi HTTP ${res.status}`);
  }

  const data = (await res.json()) as ConversationsApiResponse;
  const messages: UnifiedMessage[] = [];

  for (const conv of data.data ?? []) {
    const items = conv.messages?.data ?? [];
    // Resolve customer PSID & name from the conversation
    let customerPsid: string | null = null;
    let customerName: string | null = null;
    for (const item of items) {
      if (item.from?.id && item.from.id !== pageId) {
        customerPsid = item.from.id;
        if (item.from.name) {
          customerName = item.from.name;
          await upsertMessengerContact(account.userId, item.from.id, item.from.name);
        }
        break;
      }
    }

    for (const item of items) {
      if (!item.id || !item.message?.trim()) continue;
      if (item.from?.id === pageId) continue; // Ignore Page's own outgoing replies
      const psid = item.from?.id ?? customerPsid ?? conv.id ?? item.id;
      const name = item.from?.name ?? customerName ?? await getMessengerContactName(account.userId, psid) ?? `Khách Messenger #${psid.slice(-4)}`;
      if (item.from?.id && item.from.name) {
        await upsertMessengerContact(account.userId, item.from.id, item.from.name);
      }
      const sentAt = item.created_time ? new Date(item.created_time).toISOString() : new Date().toISOString();

      messages.push({
        id: `messenger:${item.id}`,
        userId: account.userId,
        channel: "messenger",
        externalId: item.id,
        threadId: psid,
        threadTitle: name,
        layout: "chat",
        senderName: name,
        bodyText: item.message.trim(),
        sentAt,
        isRead: false,
      });
      if (messages.length >= 100) break;
    }
    if (messages.length >= 100) break;
  }

  return messages;
}

export const messengerConnector: Connector = {
  id: "messenger",
  mode: "webhook",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    const messages = await syncMessengerHistory(account);
    return {
      messages,
      nextCursor: new Date().toISOString() || cursor,
    };
  },

  async handleWebhook(req: Request): Promise<UnifiedMessage[]> {
    // CRITICAL: read raw body BEFORE JSON.parse so HMAC SHA-256 signature matches exact bytes
    const rawBody = await req.text();
    const signature = req.headers.get("x-hub-signature-256");
    if (!verifyMessengerSignature(rawBody, signature)) {
      throw new WebhookAuthError("Chữ ký X-Hub-Signature-256 không hợp lệ.");
    }

    const payload = JSON.parse(rawBody) as MessengerWebhookPayload;
    const pageId = payload.entry?.[0]?.id;
    const account = await findConnectedAccountForWebhook("messenger", pageId);
    if (!account) return [];

    const senders = new Set(payload.entry?.flatMap(entry => entry.messaging?.flatMap(event => event.sender?.id ? [event.sender.id] : []) ?? []));
    const names = new Map(await Promise.all([...senders].map(async psid => [psid, await getMessengerContactName(account.userId, psid)] as const)));
    const mapped = mapMessengerWebhookPayload(account.userId, payload, psid => names.get(psid) ?? null);
    await insertMessagesIgnore(mapped);
    return mapped;
  },
};
