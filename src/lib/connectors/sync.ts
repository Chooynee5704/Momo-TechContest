import type { InboxApp, InboxData, InboxMessage } from "@/app/inbox-data";
import { extractJiraTaskSuggestions } from "./jira";
import { connectors } from "./registry";
import {
  getConnectedAccounts,
  getSyncState,
  listSyncStates,
  listUserMessages,
  upsertMessages,
  upsertSyncState,
} from "./store";
import { migrateLegacyGrantIfNeeded } from "./token-manager";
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
  // Seamlessly migrate legacy provider_connections rows if present
  let accounts = getConnectedAccounts(userId);
  for (const legacyChannel of ["gmail", "teams"] as const) {
    if (!accounts.some((a) => a.channel === legacyChannel)) {
      const migrated = migrateLegacyGrantIfNeeded(userId, legacyChannel);
      if (migrated) accounts.push(migrated);
    }
  }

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
      const state = getSyncState(account.id);
      try {
        const result = await connector.sync(account, state?.cursor ?? null);
        upsertMessages(result.messages, {
          preserveReadState: PRESERVE_LOCAL_READ_CHANNELS.has(account.channel),
        });
        upsertSyncState(account.id, {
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
        upsertSyncState(account.id, {
          lastError: message,
        });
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
    meta: m.meta,
  };
}

export interface LiveWorkspacePayload {
  inbox: InboxData;
  jiraSuggestions: JiraTaskSuggestion[];
  accounts: Array<{
    channel: ChannelId;
    name: string;
    externalAccountId: string;
    needsReconnect: boolean;
    lastSyncedAt: number | null;
    lastError: string | null;
    messageCount: number;
  }>;
}

export function buildLiveInboxData(userId: string, options?: { excludeChannels?: ChannelId[] }): LiveWorkspacePayload {
  const connected = getConnectedAccounts(userId);
  const syncMap = listSyncStates(userId);
  const excluded = new Set(options?.excludeChannels ?? []);

  const allMessages = listUserMessages(userId, { limit: 300 });
  const filteredMessages = excluded.size
    ? allMessages.filter((m) => !excluded.has(m.channel))
    : allMessages;

  const appsMap = new Map<ChannelId, InboxApp>();
  for (const acc of connected) {
    if (excluded.has(acc.channel)) continue;
    const meta = CHANNEL_META[acc.channel];
    appsMap.set(acc.channel, {
      id: acc.channel,
      name: meta.name,
      logo: meta.logo,
      account: acc.externalAccountId || undefined,
    });
  }
  for (const m of filteredMessages) {
    if (!appsMap.has(m.channel)) {
      const meta = CHANNEL_META[m.channel];
      appsMap.set(m.channel, { id: m.channel, name: meta.name, logo: meta.logo });
    }
  }

  const failingChannels = Object.values(syncMap)
    .filter((s) => s.lastError || s.needsReconnect)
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
      apps: Array.from(appsMap.values()),
      messages: filteredMessages.map(unifiedToInboxMessage),
      loading: false,
      error: errorBanner,
    },
    jiraSuggestions: extractJiraTaskSuggestions(allMessages),
    accounts: connected.map((acc) => {
      const sync = syncMap[acc.channel];
      return {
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
