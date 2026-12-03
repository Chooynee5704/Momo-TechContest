import { sanitizeEmailHtml } from "@/lib/email-html";
import { stripHtml } from "./crypto";
import { PLACEHOLDERS } from "./placeholders";
import { SyncError } from "./sync-error";
import { ensureFreshAccessToken } from "./token-manager";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

export interface OutlookRawMessage {
  id: string;
  conversationId?: string;
  subject?: string;
  from?: {
    emailAddress?: {
      name?: string;
      address?: string;
    };
  };
  receivedDateTime?: string;
  isRead?: boolean;
  webLink?: string;
  body?: {
    contentType?: string;
    content?: string;
  };
  bodyPreview?: string;
  "@removed"?: { reason?: string };
}

export function mapOutlookMessage(userId: string, item: OutlookRawMessage): UnifiedMessage {
  const rawBody = item.body?.content ?? item.bodyPreview ?? "";
  const isHtml = item.body?.contentType?.toLowerCase() === "html";
  const bodyText = isHtml ? stripHtml(rawBody) : rawBody.trim();
  const bodyHtml = isHtml ? sanitizeEmailHtml(rawBody) : "";
  const senderName =
    item.from?.emailAddress?.name?.trim() ||
    item.from?.emailAddress?.address?.trim() ||
    PLACEHOLDERS.unknownSender;
  const sentAt = item.receivedDateTime
    ? new Date(item.receivedDateTime).toISOString()
    : new Date().toISOString();

  return {
    id: `outlook:${item.id}`,
    userId,
    channel: "outlook",
    externalId: item.id,
    threadId: item.conversationId || item.id,
    threadTitle: item.subject?.trim() || PLACEHOLDERS.noSubject,
    layout: "email",
    senderName,
    senderAddress: item.from?.emailAddress?.address?.trim(),
    bodyText,
    sentAt,
    isRead: Boolean(item.isRead),
    sourceUrl: item.webLink,
    ...(bodyHtml ? { meta: { bodyHtml } } : {}),
  };
}

export const outlookConnector: Connector = {
  id: "outlook",
  mode: "oauth",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    const accessToken = await ensureFreshAccessToken(account);
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'outlook.body-content-type="html"',
    };

    const initialUrl =
      "https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta?$top=100&$select=id,conversationId,subject,from,receivedDateTime,isRead,webLink,body,bodyPreview";

    let url: string | null = cursor || initialUrl;
    const isInitial = !cursor;
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const messages: UnifiedMessage[] = [];
    let nextCursor: string | null = cursor;
    let pages = 0;

    while (url && pages < 4) {
      pages++;
      let res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if ((res.status === 410 || res.status === 404) && !isInitial && pages === 1) {
        // Delta token expired -> restart from initial delta query
        url = initialUrl;
        res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
      }
      if (!res.ok) {
        throw new SyncError("httpError", { api: "Outlook delta query", status: res.status });
      }

      const payload = (await res.json()) as {
        value?: OutlookRawMessage[];
        "@odata.nextLink"?: string;
        "@odata.deltaLink"?: string;
      };

      for (const item of payload.value ?? []) {
        if (item["@removed"] || !item.id) continue;
        if (isInitial && item.receivedDateTime) {
          const ts = Date.parse(item.receivedDateTime);
          if (Number.isFinite(ts) && ts < sevenDaysAgoMs) continue;
        }
        messages.push(mapOutlookMessage(account.userId, item));
        if (messages.length >= 100) break;
      }

      if (payload["@odata.deltaLink"]) {
        nextCursor = payload["@odata.deltaLink"];
        break;
      }
      if (messages.length >= 100) {
        break;
      }
      url = payload["@odata.nextLink"] ?? null;
    }

    return { messages, nextCursor };
  },
};
