export const CHANNEL_IDS = [
  "gmail",
  "outlook",
  "teams",
  "slack",
  "telegram",
  "zalo",
  "messenger",
  "jira",
  "confluence",
] as const;

export type ChannelId = (typeof CHANNEL_IDS)[number];

export function isChannelId(value: unknown): value is ChannelId {
  return typeof value === "string" && (CHANNEL_IDS as readonly string[]).includes(value);
}

export const OAUTH_CHANNELS = ["gmail", "outlook", "teams", "slack", "jira", "confluence"] as const;
export type OAuthChannel = (typeof OAUTH_CHANNELS)[number];

export function isOAuthChannel(value: unknown): value is OAuthChannel {
  return typeof value === "string" && (OAUTH_CHANNELS as readonly string[]).includes(value);
}

export type MessageLayout = "email" | "chat" | "work-item";

export interface WorkItemComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface WorkItemMeta {
  issueKey?: string;
  status?: string;
  statusCategory?: string;
  priority?: string;
  dueDate?: string;
  assignee?: string;
  reporter?: string;
  isAssignedToMe?: boolean;
  comments?: WorkItemComment[];
  spaceKey?: string;
  bodyHtml?: string;
}

export interface UnifiedMessage {
  id: string; // `${channel}:${externalId}`
  userId: string; // chủ tài khoản Life inbox
  channel: ChannelId;
  externalId: string; // id gốc trên nền tảng
  threadId: string; // thread email, chat id, issue key
  threadTitle: string; // tiêu đề thư, tên chat, tóm tắt issue
  layout: MessageLayout;
  senderName: string;
  senderAddress?: string;
  bodyText: string; // văn bản thuần, đã bỏ HTML
  sentAt: string; // ISO 8601, UTC
  isRead: boolean;
  sourceUrl?: string; // link mở tin gốc
  meta?: WorkItemMeta;
}

export interface ConnectedAccount {
  id: string;
  userId: string;
  channel: ChannelId;
  externalAccountId: string;
  accessTokenEnc: string | null;
  refreshTokenEnc: string | null;
  expiresAt: number | null;
  metaJson: string | null;
  needsReconnect: boolean;
  updatedAt: number;
}

export interface SyncState {
  accountId: string;
  cursor: string | null;
  lastSyncedAt: number | null;
  lastError: string | null;
}

export interface SyncResult {
  messages: UnifiedMessage[];
  nextCursor: string | null;
  jiraPrivacy?: { retrievedAt: number; subjectsByThread: Map<string, string[]> };
}

export interface Connector {
  id: ChannelId;
  mode: "oauth" | "session" | "webhook";
  sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult>;
  handleWebhook?(req: Request): Promise<UnifiedMessage[]>;
}

export interface JiraTaskSuggestion {
  issueKey: string;
  messageId: string;
  title: string;
  dueDate: string; // ISO 8601 with +07:00 timezone
  status: string;
  statusCategory: string;
  priority?: string;
  sourceUrl?: string;
  action: "create" | "complete";
}

export interface ConfluenceCitation {
  id: string;
  title: string;
  excerpt: string;
  url: string;
  space?: string;
  lastModified?: string;
}

export const CHANNEL_META: Record<
  ChannelId,
  {
    name: string;
    logo?: string;
    group: "personal" | "work" | "business";
    groupLabel: string;
    mode: "oauth" | "session" | "webhook";
    layout: MessageLayout;
    color: string;
  }
> = {
  gmail: {
    name: "Gmail",
    logo: "/brands/gmail.svg",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    mode: "oauth",
    layout: "email",
    color: "#dc5246",
  },
  outlook: {
    name: "Outlook",
    logo: "/brands/outlook.svg",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    mode: "oauth",
    layout: "email",
    color: "#0078d4",
  },
  teams: {
    name: "Microsoft Teams",
    logo: "/brands/teams.svg",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    mode: "oauth",
    layout: "chat",
    color: "#6264a7",
  },
  slack: {
    name: "Slack",
    logo: "/brands/slack.svg",
    group: "work",
    groupLabel: "Công cụ làm việc",
    mode: "oauth",
    layout: "chat",
    color: "#4a154b",
  },
  telegram: {
    name: "Telegram",
    logo: "/brands/telegram.svg",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    mode: "session",
    layout: "chat",
    color: "#229ed9",
  },
  jira: {
    name: "Jira Cloud",
    logo: "/brands/jira.svg",
    group: "work",
    groupLabel: "Công cụ làm việc",
    mode: "oauth",
    layout: "work-item",
    color: "#0052cc",
  },
  confluence: {
    name: "Confluence Cloud",
    logo: "/brands/confluence.svg",
    group: "work",
    groupLabel: "Công cụ làm việc",
    mode: "oauth",
    layout: "work-item",
    color: "#2684ff",
  },
  zalo: {
    name: "Zalo Bot",
    logo: "/brands/zalo.png",
    group: "business",
    groupLabel: "Kênh doanh nghiệp",
    mode: "webhook",
    layout: "chat",
    color: "#0879ee",
  },
  messenger: {
    name: "Messenger Page",
    logo: "/brands/messenger.png",
    group: "business",
    groupLabel: "Kênh doanh nghiệp",
    mode: "webhook",
    layout: "chat",
    color: "#ba48b1",
  },
};
