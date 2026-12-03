import { sanitizeEmailHtml } from "@/lib/email-html";
import { parseSenderHeader, stripHtml } from "./crypto";
import { PLACEHOLDERS } from "./placeholders";
import { SyncError } from "./sync-error";
import { ensureFreshAccessToken } from "./token-manager";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

export interface GmailRawMessage {
  id: string;
  threadId: string;
  historyId?: string;
  internalDate?: string;
  labelIds?: string[];
  snippet?: string;
  payload?: GmailPart & {
    headers?: Array<{ name: string; value: string }>;
  };
}

function decodeBase64Url(data: string): string {
  return Buffer.from(data, "base64url").toString("utf8");
}

function collectMimePart(part: GmailPart | undefined, mimeType: string): string {
  if (!part) return "";
  if (part.mimeType?.toLowerCase() === mimeType && part.body?.data) {
    return decodeBase64Url(part.body.data);
  }
  if (!part.parts?.length) return "";
  return part.parts
    .map((child) => collectMimePart(child, mimeType))
    .filter(Boolean)
    .join("\n");
}

export function extractGmailBody(mail: GmailRawMessage): string {
  const plainPart = collectMimePart(mail.payload, "text/plain").trim();
  if (plainPart) return plainPart;
  const htmlPart = collectMimePart(mail.payload, "text/html").trim();
  if (htmlPart) return stripHtml(htmlPart);
  if (mail.payload?.body?.data) {
    const raw = decodeBase64Url(mail.payload.body.data);
    return mail.payload.mimeType?.toLowerCase() === "text/html" ? stripHtml(raw) : raw.trim();
  }
  return stripHtml(mail.snippet ?? "");
}

export function extractGmailHtml(mail: GmailRawMessage): string {
  const htmlPart = collectMimePart(mail.payload, "text/html").trim();
  if (htmlPart) return sanitizeEmailHtml(htmlPart);
  if (mail.payload?.body?.data && mail.payload.mimeType?.toLowerCase() === "text/html") {
    return sanitizeEmailHtml(decodeBase64Url(mail.payload.body.data));
  }
  return "";
}

export function mapGmailMessage(userId: string, mail: GmailRawMessage): UnifiedMessage {
  const header = (name: string) =>
    mail.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
  const sender = parseSenderHeader(header("From"));
  const sentMs = Number(mail.internalDate);
  const sentAt = Number.isFinite(sentMs) && sentMs > 0 ? new Date(sentMs).toISOString() : new Date().toISOString();
  const isRead = !(mail.labelIds ?? []).includes("UNREAD");
  const bodyHtml = extractGmailHtml(mail);

  return {
    id: `gmail:${mail.id}`,
    userId,
    channel: "gmail",
    externalId: mail.id,
    threadId: mail.threadId || mail.id,
    threadTitle: header("Subject") || PLACEHOLDERS.noSubject,
    layout: "email",
    senderName: sender.name,
    senderAddress: sender.address,
    bodyText: extractGmailBody(mail),
    sentAt,
    isRead,
    sourceUrl: `https://mail.google.com/mail/u/0/#inbox/${encodeURIComponent(mail.threadId || mail.id)}`,
    ...(bodyHtml ? { meta: { bodyHtml } } : {}),
  };
}

function maxNumericString(a: string | null, b: string | undefined): string | null {
  if (!b) return a;
  if (!a) return b;
  try {
    return BigInt(b) > BigInt(a) ? b : a;
  } catch {
    return b > a ? b : a;
  }
}

export const gmailConnector: Connector = {
  id: "gmail",
  mode: "oauth",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    const accessToken = await ensureFreshAccessToken(account);
    const headers = { Authorization: `Bearer ${accessToken}` };

    async function fetchJson(url: string): Promise<{ status: number; data: Record<string, unknown> | null }> {
      const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!res.ok) return { status: res.status, data: null };
      return { status: res.status, data: (await res.json()) as Record<string, unknown> };
    }

    let messageIds: string[] = [];
    let nextCursor: string | null = cursor;
    let needsFullSync = !cursor;

    if (cursor) {
      const historyUrl = `https://gmail.googleapis.com/gmail/v1/users/me/history?startHistoryId=${encodeURIComponent(cursor)}&historyTypes=messageAdded&maxResults=100`;
      const historyRes = await fetchJson(historyUrl);
      if (historyRes.status === 404) {
        // startHistoryId too old -> re-sync from scratch
        needsFullSync = true;
        nextCursor = null;
      } else if (!historyRes.data) {
        throw new SyncError("httpError", { api: "Gmail history.list", status: historyRes.status });
      } else {
        nextCursor = maxNumericString(nextCursor, typeof historyRes.data.historyId === "string" ? historyRes.data.historyId : undefined);
        const historyItems = Array.isArray(historyRes.data.history)
          ? (historyRes.data.history as Array<{ messagesAdded?: Array<{ message?: { id?: string } }> }>)
          : [];
        const idSet = new Set<string>();
        for (const entry of historyItems) {
          for (const added of entry.messagesAdded ?? []) {
            if (added.message?.id) idSet.add(added.message.id);
          }
        }
        messageIds = Array.from(idSet).slice(0, 100);
      }
    }

    if (needsFullSync) {
      const listUrl = "https://gmail.googleapis.com/gmail/v1/users/me/messages?q=newer_than:7d&maxResults=100";
      const listRes = await fetchJson(listUrl);
      if (!listRes.data) {
        throw new SyncError("httpError", { api: "Gmail messages.list", status: listRes.status });
      }
      const items = Array.isArray(listRes.data.messages) ? (listRes.data.messages as Array<{ id?: string }>) : [];
      messageIds = items.map((item) => item.id).filter((id): id is string => typeof id === "string").slice(0, 100);

      if (!messageIds.length) {
        const profileRes = await fetchJson("https://gmail.googleapis.com/gmail/v1/users/me/profile");
        if (profileRes.data && typeof profileRes.data.historyId === "string") {
          nextCursor = maxNumericString(nextCursor, profileRes.data.historyId);
        }
      }
    }

    const messages: UnifiedMessage[] = [];
    // Fetch in small parallel batches to respect Gmail API rate limits
    const batchSize = 10;
    for (let i = 0; i < messageIds.length; i += batchSize) {
      const batch = messageIds.slice(i, i + batchSize);
      const fetched = await Promise.all(
        batch.map(async (id) => {
          const detail = await fetchJson(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
          );
          if (!detail.data) return null;
          const raw = detail.data as unknown as GmailRawMessage;
          nextCursor = maxNumericString(nextCursor, raw.historyId);
          return mapGmailMessage(account.userId, raw);
        }),
      );
      for (const item of fetched) {
        if (item) messages.push(item);
      }
    }

    return { messages, nextCursor };
  },
};
