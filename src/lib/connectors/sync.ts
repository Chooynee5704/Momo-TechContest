import type { InboxApp, InboxData, InboxMessage } from "@/app/inbox-data";
import { extractJiraTaskSuggestions } from "./jira";
import { connectors } from "./registry";
import { getOAuthAccounts } from "./oauth-accounts";
import {
  getConnectedAccounts,
  getConnectedAccountById,
  getSyncState,
  listSyncStates,
  listUserMessages,
  upsertMessages,
  upsertSyncState,
} from "./store";
import { CHANNEL_META, type ChannelId, type Connector, type JiraTaskSuggestion, type UnifiedMessage } from "./types";

const PRESERVE_LOCAL_READ_CHANNELS = new Set<ChannelId>(["jira", "confluence", "zalo", "messenger"]);

export interface ChannelSyncOutcome {
  channel: ChannelId;
  ok: boolean;
  count: number;
  error: string | null;
}

export async function syncUserChannels(
  userId: string,
  options?: {
    channels?: ChannelId[];
    includeWebhooks?: boolean;
    connectorsMap?: Partial<Record<ChannelId, Connector>>;
  },
): Promise<ChannelSyncOutcome[]> {
  let accounts = await (options?.connectorsMap ? getConnectedAccounts(userId) : getOAuthAccounts(userId));

  if (options?.channels?.length) {
    const allowed = new Set(options.channels);
    accounts = accounts.filter((a) => allowed.has(a.channel));
  }

  const map = options?.connectorsMap ?? connectors;
  const targets = accounts.filter((account) => {
    const connector = map[account.channel];
    if (!connector) return false;
    if (connector.mode === "webhook" && !options?.includeWebhooks) return false;
    return true;
  });

  // Rule: run each channel sync independently so one failing channel never blocks others
  const settled = await Promise.allSettled(
    targets.map(async (account): Promise<ChannelSyncOutcome> => {
      const connector = map[account.channel]!;
      const state = await getSyncState(account.id);
      try {
        const result = await connector.sync(account, state?.cursor ?? null);
        if (!(await getConnectedAccountById(account.id))) {
          return { channel: account.channel, ok: false, count: 0, error: "Kết nối đã thay đổi." };
        }
        await upsertMessages(result.messages, {
          connectionId: account.id,
          preserveReadState: PRESERVE_LOCAL_READ_CHANNELS.has(account.channel),
          jiraPrivacy: result.jiraPrivacy,
        });
        await upsertSyncState(account.id, {
          cursor: result.nextCursor,
          lastSyncedAt: Date.now(),
          lastError: null,
        });
        return {
          channel: account.channel,
          ok: true,
          count: result.messages.length,
          error: null,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Không thể đồng bộ kênh này.";
        if (await getConnectedAccountById(account.id)) await upsertSyncState(account.id, { lastError: message });
        return {
          channel: account.channel,
          ok: false,
          count: 0,
          error: message,
        };
      }
    }),
  );

  return settled.map((item, idx) =>
    item.status === "fulfilled"
      ? item.value
      : {
          channel: targets[idx].channel,
          ok: false,
          count: 0,
          error: item.reason instanceof Error ? item.reason.message : "Lỗi đồng bộ không xác định.",
        },
  );
}

function formatViTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  return new Date(ts).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

export function unifiedToInboxMessage(m: UnifiedMessage): InboxMessage {
  const summary = m.bodyText.replace(/\s+/g, " ").trim().slice(0, 180);
  const metaLabel = CHANNEL_META[m.channel]?.name ?? m.channel;
  const context =
    m.layout === "work-item"
      ? [m.meta?.issueKey, m.meta?.status, m.meta?.spaceKey].filter(Boolean).join(" · ") || metaLabel
      : m.senderAddress || metaLabel;

  const meta = m.meta ? { ...m.meta } : undefined;
  if (meta && "bodyHtml" in meta) delete meta.bodyHtml;

  return {
    id: m.id,
    appId: m.channel,
    sender: m.senderName,
    context,
    time: formatViTime(m.sentAt),
    sentAt: m.sentAt,
    title: m.threadTitle,
    body: m.bodyText,
    summary: summary || m.threadTitle,
    unread: !m.isRead,
    layout: m.layout,
    sourceUrl: m.sourceUrl,
    meta: meta && Object.keys(meta).length ? meta : undefined,
  };
}

export interface LiveWorkspacePayload {
  inbox: InboxData;
  jiraSuggestions: JiraTaskSuggestion[];
  accounts: Array<{
    connectionId: string;
    channel: ChannelId;
    name: string;
    externalAccountId: string;
    needsReconnect: boolean;
    lastSyncedAt: number | null;
    lastError: string | null;
    messageCount: number;
  }>;
}

export async function buildLiveInboxData(userId: string, options?: { excludeChannels?: ChannelId[] }): Promise<LiveWorkspacePayload> {
  const excluded = new Set(options?.excludeChannels ?? []);
  const [accounts, syncMap] = await Promise.all([getOAuthAccounts(userId), listSyncStates(userId)]);
  const connected = accounts.filter(account => !excluded.has(account.channel));

  const channels = connected.map(account => account.channel);
  const allMessages = channels.length ? await listUserMessages(userId, { channels, limit: 300 }) : [];
  const apps: InboxApp[] = connected.map(acc => {
    const meta = CHANNEL_META[acc.channel];
    return {
      id: acc.channel,
      name: meta.name,
      logo: meta.logo,
      account: acc.externalAccountId || undefined,
    };
  });

  const failingChannels = Object.values(syncMap)
    .filter((state) => channels.includes(state.channel) && (state.lastError || state.needsReconnect))
    .map((s) => CHANNEL_META[s.channel]?.name ?? s.channel);

  const errorBanner = failingChannels.length
    ? `Một số kênh cần kiểm tra (${failingChannels.join(", ")}). Các kênh khác vẫn hoạt động bình thường.`
    : "";

  const counts = new Map<ChannelId, number>();
  for (const m of allMessages) {
    counts.set(m.channel, (counts.get(m.channel) ?? 0) + 1);
  }

  return {
    inbox: {
      apps,
      messages: allMessages.map(unifiedToInboxMessage),
      loading: false,
      error: errorBanner,
    },
    jiraSuggestions: extractJiraTaskSuggestions(allMessages),
    accounts: connected.map((acc) => {
      const sync = syncMap[acc.channel];
      return {
        connectionId: acc.id,
        channel: acc.channel,
        name: CHANNEL_META[acc.channel]?.name ?? acc.channel,
        externalAccountId: acc.externalAccountId,
        needsReconnect: acc.needsReconnect || Boolean(sync?.needsReconnect),
        lastSyncedAt: sync?.lastSyncedAt ?? null,
        lastError: sync?.lastError ?? null,
        messageCount: counts.get(acc.channel) ?? 0,
      };
    }),
  };
}
