import { PLACEHOLDERS } from "./placeholders";
import { SyncError } from "./sync-error";
import { ensureFreshAccessToken } from "./token-manager";
import type {
  ConnectedAccount,
  Connector,
  JiraTaskSuggestion,
  SyncResult,
  UnifiedMessage,
  WorkItemComment,
} from "./types";

export interface AdfNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: AdfNode[];
}

export function adfToPlainText(input: unknown): string {
  if (typeof input === "string") return input.trim();
  if (!input || typeof input !== "object") return "";
  const node = input as AdfNode;

  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  if (node.type === "mention") {
    const label = typeof node.attrs?.text === "string" ? node.attrs.text : "";
    return label.startsWith("@") ? label : label ? `@${label}` : "";
  }
  if (node.type === "inlineCard" && typeof node.attrs?.url === "string") {
    return node.attrs.url;
  }

  const children = Array.isArray(node.content) ? node.content.map(adfToPlainText) : [];
  const blockTypes = new Set(["doc", "paragraph", "heading", "blockquote", "bulletList", "orderedList", "listItem", "codeBlock"]);
  if (node.type && blockTypes.has(node.type)) {
    const joined = children.join(node.type === "paragraph" || node.type === "heading" ? "" : "\n").trim();
    return node.type === "listItem" ? `• ${joined}` : joined;
  }
  return children.join("").trim();
}

export interface JiraRawComment {
  id: string;
  author?: { displayName?: string; emailAddress?: string; accountId?: string };
  body?: unknown;
  created: string;
  updated?: string;
}

export interface JiraRawIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    description?: unknown;
    status?: { name?: string; statusCategory?: { key?: string; name?: string } };
    duedate?: string | null;
    priority?: { name?: string } | null;
    updated?: string;
    created?: string;
    assignee?: { accountId?: string; displayName?: string; emailAddress?: string } | null;
    reporter?: { accountId?: string; displayName?: string; emailAddress?: string } | null;
    comment?: { comments?: JiraRawComment[] };
  };
}

export function jiraIssueSubjects(issue: JiraRawIssue, currentAccountId: string): string[] {
  const subjects = new Set<string>();
  function add(accountId: unknown) {
    if (typeof accountId === "string" && accountId !== "unknown" && /^[a-z0-9:-]{1,128}$/i.test(accountId)) {
      subjects.add(accountId);
    }
  }
  function visit(input: unknown) {
    if (!input || typeof input !== "object") return;
    const node = input as AdfNode;
    if (node.type === "mention") add(node.attrs?.id);
    if (Array.isArray(node.content)) node.content.forEach(visit);
  }
  add(currentAccountId);
  add(issue.fields.assignee?.accountId);
  add(issue.fields.reporter?.accountId);
  visit(issue.fields.description);
  for (const comment of issue.fields.comment?.comments?.slice(-15) ?? []) {
    add(comment.author?.accountId);
    visit(comment.body);
  }
  return [...subjects];
}

export function mapJiraIssueToMessages(
  userId: string,
  siteUrl: string,
  currentAccountId: string | null,
  issue: JiraRawIssue,
): UnifiedMessage[] {
  const f = issue.fields;
  const baseUrl = siteUrl.replace(/\/$/, "");
  const sourceUrl = `${baseUrl}/browse/${encodeURIComponent(issue.key)}`;
  const summary = f.summary?.trim() || issue.key;
  const threadTitle = `[${issue.key}] ${summary}`;
  const status = f.status?.name ?? PLACEHOLDERS.jiraInProgress;
  const statusCategory = (f.status?.statusCategory?.key ?? "").toLowerCase();
  const priority = f.priority?.name ?? undefined;
  const dueDate = f.duedate ?? undefined;
  const assignee = f.assignee?.displayName ?? undefined;
  const reporter = f.reporter?.displayName ?? undefined;
  const isAssignedToMe = Boolean(currentAccountId && f.assignee?.accountId === currentAccountId);

  const rawComments = f.comment?.comments ?? [];
  const comments: WorkItemComment[] = rawComments.slice(-15).map((c) => ({
    id: c.id,
    author: c.author?.displayName ?? PLACEHOLDERS.jiraMember,
    body: adfToPlainText(c.body),
    createdAt: new Date(c.created).toISOString(),
  }));

  const meta = {
    issueKey: issue.key,
    status,
    statusCategory,
    priority,
    dueDate,
    assignee,
    reporter,
    isAssignedToMe,
    comments,
  };

  const results: UnifiedMessage[] = [];
  const description = adfToPlainText(f.description) || `Trạng thái: ${status}${dueDate ? ` · Hạn: ${dueDate}` : ""}`;
  const updatedAt = f.updated ? new Date(f.updated).toISOString() : new Date().toISOString();

  // Primary issue entry
  results.push({
    id: `jira:${issue.key}`,
    userId,
    channel: "jira",
    externalId: issue.key,
    threadId: issue.key,
    threadTitle,
    layout: "work-item",
    senderName: reporter || assignee || "Jira Cloud",
    senderAddress: f.reporter?.emailAddress ?? f.assignee?.emailAddress,
    bodyText: description,
    sentAt: updatedAt,
    isRead: false, // Tracked locally by Life inbox via preserveReadState
    sourceUrl,
    meta,
  });

  // Recent comments as UnifiedMessage entries (each new comment is an item)
  for (const comment of rawComments.slice(-5)) {
    const commentText = adfToPlainText(comment.body);
    if (!commentText) continue;
    results.push({
      id: `jira:${issue.key}:comment:${comment.id}`,
      userId,
      channel: "jira",
      externalId: `${issue.key}:comment:${comment.id}`,
      threadId: issue.key,
      threadTitle,
      layout: "work-item",
      senderName: comment.author?.displayName ?? PLACEHOLDERS.jiraMember,
      senderAddress: comment.author?.emailAddress,
      bodyText: commentText,
      sentAt: new Date(comment.created).toISOString(),
      isRead: Boolean(currentAccountId && comment.author?.accountId === currentAccountId),
      sourceUrl: `${sourceUrl}?focusedCommentId=${encodeURIComponent(comment.id)}`,
      meta,
    });
  }

  return results;
}

export function extractJiraTaskSuggestions(messages: UnifiedMessage[]): JiraTaskSuggestion[] {
  const seen = new Set<string>();
  const suggestions: JiraTaskSuggestion[] = [];

  for (const msg of messages) {
    if (msg.channel !== "jira" || !msg.meta?.issueKey) continue;
    const key = msg.meta.issueKey;
    if (seen.has(key)) continue;
    if (!msg.meta.dueDate) continue;
    if (msg.meta.isAssignedToMe === false) continue;
    seen.add(key);

    const statusCategory = (msg.meta.statusCategory ?? "").toLowerCase();
    const isDone = statusCategory === "done";
    // Convert YYYY-MM-DD Jira dueDate to end-of-day Vietnam timezone (+07:00)
    const dueIso = /^\d{4}-\d{2}-\d{2}$/.test(msg.meta.dueDate)
      ? `${msg.meta.dueDate}T17:00:00+07:00`
      : msg.meta.dueDate;

    suggestions.push({
      issueKey: key,
      messageId: msg.id,
      title: msg.threadTitle,
      dueDate: dueIso,
      status: msg.meta.status ?? (isDone ? "Done" : "In Progress"),
      statusCategory: statusCategory || "indeterminate",
      priority: msg.meta.priority,
      sourceUrl: msg.sourceUrl,
      action: isDone ? "complete" : "create",
    });
  }
  return suggestions;
}

export interface AtlassianAccountMeta {
  cloudId: string;
  siteUrl: string;
  siteName?: string;
  accountId?: string;
}

export function parseAtlassianMeta(metaJson: string | null): AtlassianAccountMeta | null {
  if (!metaJson) return null;
  try {
    const parsed = JSON.parse(metaJson) as Partial<AtlassianAccountMeta>;
    if (typeof parsed.cloudId === "string" && typeof parsed.siteUrl === "string") {
      return {
        cloudId: parsed.cloudId,
        siteUrl: parsed.siteUrl,
        siteName: parsed.siteName,
        accountId: parsed.accountId,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export const jiraConnector: Connector = {
  id: "jira",
  mode: "oauth",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    const meta = parseAtlassianMeta(account.metaJson);
    if (!meta) {
      throw new SyncError("atlassianMissingCloudId");
    }

    const accessToken = await ensureFreshAccessToken(account);
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    };

    let currentAccountId = meta.accountId ?? null;
    if (!currentAccountId) {
      try {
        const meRes = await fetch(`https://api.atlassian.com/ex/jira/${encodeURIComponent(meta.cloudId)}/rest/api/3/myself`, {
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
        if (meRes.ok) {
          const me = (await meRes.json()) as { accountId?: string };
          currentAccountId = me.accountId ?? null;
        }
      } catch {
        currentAccountId = null;
      }
    }

    if (!currentAccountId || currentAccountId === "unknown" || !/^[a-z0-9:-]{1,128}$/i.test(currentAccountId)) {
      throw new SyncError("jiraUnknownAccount");
    }
    const retrievedAt = Date.now();
    const jql = "(assignee = currentUser() OR watcher = currentUser()) AND updated >= -7d ORDER BY updated DESC";
    const searchUrl = `https://api.atlassian.com/ex/jira/${encodeURIComponent(meta.cloudId)}/rest/api/3/search/jql`;
    const res = await fetch(searchUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jql,
        maxResults: 50,
        fields: ["summary", "description", "status", "duedate", "priority", "updated", "created", "assignee", "reporter", "comment"],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new SyncError("httpError", { api: "Jira search API", status: res.status });
    }

    const data = (await res.json()) as { issues?: JiraRawIssue[] };
    const messages: UnifiedMessage[] = [];
    const subjectsByThread = new Map<string, string[]>();
    let newestUpdated = cursor;

    for (const issue of data.issues ?? []) {
      const mapped = mapJiraIssueToMessages(account.userId, meta.siteUrl, currentAccountId, issue);
      messages.push(...mapped);
      subjectsByThread.set(issue.key, jiraIssueSubjects(issue, currentAccountId));
      if (issue.fields.updated && (!newestUpdated || issue.fields.updated > newestUpdated)) {
        newestUpdated = issue.fields.updated;
      }
    }

    return {
      messages: messages.slice(0, 100),
      nextCursor: newestUpdated ?? new Date().toISOString(),
      jiraPrivacy: { retrievedAt, subjectsByThread },
    };
  },
};
