import { stripHtml } from "./crypto";
import { PLACEHOLDERS } from "./placeholders";
import { SyncError } from "./sync-error";
import { ensureFreshAccessToken } from "./token-manager";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

export interface TeamsRawChat {
  id: string;
  topic?: string | null;
  chatType?: string;
  webUrl?: string;
  viewpoint?: {
    lastMessageReadDateTime?: string;
  };
  members?: Array<{
    userId?: string;
    displayName?: string;
    email?: string;
  }>;
}

export interface TeamsRawMessage {
  id: string;
  messageType?: string;
  deletedDateTime?: string | null;
  createdDateTime: string;
  from?: {
    user?: {
      id?: string;
      displayName?: string;
    };
  };
  body?: {
    contentType?: string;
    content?: string;
  };
}

export function resolveTeamsChatTitle(chat: TeamsRawChat, currentUserId?: string): string {
  if (chat.topic && chat.topic.trim()) return chat.topic.trim();
  const other = (chat.members ?? []).find(
    (member) => member.displayName && (!currentUserId || member.userId !== currentUserId),
  );
  if (other?.displayName) return other.displayName;
  return PLACEHOLDERS.teamsChat;
}

export function mapTeamsMessage(
  userId: string,
  chat: TeamsRawChat,
  msg: TeamsRawMessage,
  currentUserId?: string,
): UnifiedMessage | null {
  if (msg.deletedDateTime) return null;
  if (msg.messageType && msg.messageType !== "message") return null;
  if (!msg.from?.user) return null;

  const bodyText = stripHtml(msg.body?.content ?? "");
  if (!bodyText) return null;

  const sentAt = new Date(msg.createdDateTime).toISOString();
  const lastRead = chat.viewpoint?.lastMessageReadDateTime;
  const isOwnMessage = Boolean(currentUserId && msg.from.user.id === currentUserId);
  const isRead = isOwnMessage
    ? true
    : lastRead
      ? Date.parse(sentAt) <= Date.parse(lastRead)
      : false;

  return {
    id: `teams:${chat.id}:${msg.id}`,
    userId,
    channel: "teams",
    externalId: `${chat.id}:${msg.id}`,
    threadId: chat.id,
    threadTitle: resolveTeamsChatTitle(chat, currentUserId),
    layout: "chat",
    senderName: msg.from.user.displayName?.trim() || "Microsoft Teams",
    bodyText,
    sentAt,
    isRead,
    sourceUrl: chat.webUrl,
  };
}

export const teamsConnector: Connector = {
  id: "teams",
  mode: "oauth",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    const accessToken = await ensureFreshAccessToken(account);
    const headers = { Authorization: `Bearer ${accessToken}` };

    async function getJson<T>(url: string): Promise<T> {
      const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!res.ok) {
        if (res.status === 403 || res.status === 401) {
          throw new SyncError("teamsNoChatRead");
        }
        throw new SyncError("httpError", { api: "Teams Graph API", status: res.status });
      }
      return (await res.json()) as T;
    }

    let currentUserId: string | undefined;
    try {
      const me = await getJson<{ id?: string }>("https://graph.microsoft.com/v1.0/me?$select=id");
      currentUserId = me.id;
    } catch {
      currentUserId = undefined;
    }

    let prevCursors: Record<string, string> = {};
    if (cursor) {
      try {
        prevCursors = JSON.parse(cursor) as Record<string, string>;
      } catch {
        prevCursors = {};
      }
    }
    const nextCursors: Record<string, string> = { ...prevCursors };

    const chatsPayload = await getJson<{ value?: TeamsRawChat[] }>(
      "https://graph.microsoft.com/v1.0/me/chats?$top=20&$expand=members",
    );
    const chats = chatsPayload.value ?? [];
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const messages: UnifiedMessage[] = [];

    for (const chat of chats) {
      const msgPayload = await getJson<{ value?: TeamsRawMessage[] }>(
        `https://graph.microsoft.com/v1.0/chats/${encodeURIComponent(chat.id)}/messages?$top=50`,
      );
      const lastSeenIso = prevCursors[chat.id];
      const lastSeenMs = lastSeenIso ? Date.parse(lastSeenIso) : sevenDaysAgoMs;
      let newestIso = lastSeenIso ?? "";

      for (const raw of msgPayload.value ?? []) {
        const ts = Date.parse(raw.createdDateTime);
        if (Number.isFinite(ts) && ts <= lastSeenMs && lastSeenIso) continue;
        if (!lastSeenIso && Number.isFinite(ts) && ts < sevenDaysAgoMs) continue;

        const mapped = mapTeamsMessage(account.userId, chat, raw, currentUserId);
        if (!mapped) continue;
        messages.push(mapped);
        if (!newestIso || Date.parse(mapped.sentAt) > Date.parse(newestIso)) {
          newestIso = mapped.sentAt;
        }
        if (messages.length >= 100) break;
      }

      if (newestIso) nextCursors[chat.id] = newestIso;
      if (messages.length >= 100) break;
    }

    return {
      messages,
      nextCursor: JSON.stringify(nextCursors),
    };
  },
};
