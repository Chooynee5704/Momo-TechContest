import { stripHtml } from "./crypto";
import { parseAtlassianMeta } from "./jira";
import { PLACEHOLDERS } from "./placeholders";
import { getConnectedAccount } from "./store";
import { SyncError } from "./sync-error";
import { ensureFreshAccessToken } from "./token-manager";
import type { ConfluenceCitation, ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

export interface ConfluenceSearchItem {
  content?: {
    id?: string;
    type?: string;
    title?: string;
    space?: { key?: string; name?: string };
    _links?: { webui?: string };
  };
  title?: string;
  excerpt?: string;
  url?: string;
  lastModified?: string;
  resultGlobalContainer?: { title?: string };
}

export function buildConfluenceUrl(siteUrl: string, relativePath: string | undefined): string {
  const base = siteUrl.replace(/\/$/, "");
  if (!relativePath) return `${base}/wiki`;
  if (relativePath.startsWith("http://") || relativePath.startsWith("https://")) return relativePath;
  const path = relativePath.startsWith("/wiki") ? relativePath : `/wiki${relativePath.startsWith("/") ? "" : "/"}${relativePath}`;
  return `${base}${path}`;
}

export function mapConfluenceMention(userId: string, siteUrl: string, item: ConfluenceSearchItem): UnifiedMessage | null {
  const id = item.content?.id;
  if (!id) return null;
  const title = stripHtml(item.content?.title ?? item.title ?? PLACEHOLDERS.confluencePage);
  const excerpt = stripHtml(item.excerpt ?? "");
  const sourceUrl = buildConfluenceUrl(siteUrl, item.content?._links?.webui ?? item.url);
  const sentAt = item.lastModified ? new Date(item.lastModified).toISOString() : new Date().toISOString();
  const spaceKey = item.content?.space?.key ?? item.resultGlobalContainer?.title;

  return {
    id: `confluence:${id}`,
    userId,
    channel: "confluence",
    externalId: id,
    threadId: id,
    threadTitle: title,
    layout: "work-item",
    senderName: spaceKey ? `Confluence · ${spaceKey}` : "Confluence Cloud",
    bodyText: excerpt || `Bạn được nhắc tới trong trang "${title}".`,
    sentAt,
    isRead: false,
    sourceUrl,
    meta: {
      spaceKey,
      status: PLACEHOLDERS.confluenceMentioned,
    },
  };
}

export function mapConfluenceCitations(siteUrl: string, items: ConfluenceSearchItem[]): ConfluenceCitation[] {
  return items
    .slice(0, 3)
    .map((item, idx) => ({
      id: item.content?.id ?? `conf-${idx}`,
      title: stripHtml(item.content?.title ?? item.title ?? PLACEHOLDERS.confluencePage),
      excerpt: stripHtml(item.excerpt ?? "").slice(0, 260),
      url: buildConfluenceUrl(siteUrl, item.content?._links?.webui ?? item.url),
      space: item.content?.space?.name ?? item.resultGlobalContainer?.title,
      lastModified: item.lastModified,
    }));
}

export function shouldSearchConfluence(question: string): boolean {
  const normalized = question
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase();
  return /tai lieu|document|doc\b|docs\b|wiki|confluence|quy trinh|huong dan|spec|prd|rfc|api|ban giao|ke hoach|sop|guide|process|procedure|policy|runbook|handover/.test(
    normalized,
  );
}

export function extractConfluenceKeywords(question: string): string {
  const stop = new Set([
    "toi", "minh", "ban", "cho", "hoi", "ve", "tim", "xem", "co", "nao", "la", "gi", "cua",
    "trong", "tai", "lieu", "confluence", "wiki", "o", "dau", "khong", "hay", "nhung", "cac",
    "the", "is", "are", "of", "to", "in", "on", "for", "about", "what", "where", "find", "show", "me", "my",
    "please", "document", "documents", "doc", "docs", "page", "pages",
  ]);
  const words = question
    .replace(/["'\\]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !stop.has(w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase()));
  return (words.slice(0, 5).join(" ") || question.replace(/["'\\]/g, " ").trim()).slice(0, 80);
}

export async function searchConfluencePages(
  userId: string,
  question: string,
  options?: { fetchImpl?: typeof fetch },
): Promise<ConfluenceCitation[]> {
  const account = await getConnectedAccount(userId, "confluence");
  if (!account || account.needsReconnect) return [];
  const meta = parseAtlassianMeta(account.metaJson);
  if (!meta) return [];

  const keyword = extractConfluenceKeywords(question);
  if (!keyword) return [];

  try {
    const accessToken = await ensureFreshAccessToken(account, { fetchImpl: options?.fetchImpl });
    const escaped = keyword.replace(/"/g, '\\"');
    const cql = `type=page AND text ~ "${escaped}"`;
    const url = `https://api.atlassian.com/ex/confluence/${encodeURIComponent(meta.cloudId)}/wiki/rest/api/search?cql=${encodeURIComponent(cql)}&limit=3`;
    const fetchFn = options?.fetchImpl ?? fetch;
    const res = await fetchFn(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: ConfluenceSearchItem[] };
    return mapConfluenceCitations(meta.siteUrl, data.results ?? []);
  } catch {
    return [];
  }
}

export const confluenceConnector: Connector = {
  id: "confluence",
  mode: "oauth",

  async sync(account: ConnectedAccount): Promise<SyncResult> {
    const meta = parseAtlassianMeta(account.metaJson);
    if (!meta) {
      throw new SyncError("atlassianMissingCloudId");
    }

    const accessToken = await ensureFreshAccessToken(account);
    // Do NOT sync entire Confluence to SQLite — only pages mentioning currentUser in last 7 days
    const cql = 'mention = currentUser() AND lastmodified >= now("-7d")';
    const url = `https://api.atlassian.com/ex/confluence/${encodeURIComponent(meta.cloudId)}/wiki/rest/api/search?cql=${encodeURIComponent(cql)}&limit=30`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      throw new SyncError("httpError", { api: "Confluence search API", status: res.status });
    }

    const data = (await res.json()) as { results?: ConfluenceSearchItem[] };
    const messages = (data.results ?? [])
      .map((item) => mapConfluenceMention(account.userId, meta.siteUrl, item))
      .filter((m): m is UnifiedMessage => m !== null);

    return {
      messages,
      nextCursor: new Date().toISOString(),
    };
  },
};
