import type { ChannelId } from "@/lib/connectors/types";
import type { Channel } from "../workspace-data";

export type ProviderGroup = "personal" | "work";

export interface ProviderDefinition {
  id: string;
  channel: Channel;
  channels: ChannelId[];
  label: string;
  logo?: string;
  service: string;
  group: ProviderGroup;
  groupLabel: string;
  details: string;
  account: string;
  setup: string;
  help: string;
  envHint: string[];
}

export const providers = {
  gmail: {
    id: "gmail",
    channel: "Email",
    channels: ["gmail"],
    label: "Gmail",
    logo: "/brands/gmail.svg",
    service: "Google",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    details: "Đồng bộ thư Gmail",
    account: "Mọi tài khoản Google có Gmail",
    setup: "Bật Gmail API, đăng ký OAuth client trong Google Cloud và đặt LIFE_INBOX_GOOGLE_CLIENT_ID, LIFE_INBOX_GOOGLE_CLIENT_SECRET. Ở chế độ Testing, refresh token hết hạn sau 7 ngày.",
    help: "https://developers.google.com/workspace/gmail/api/auth/web-server",
    envHint: ["LIFE_INBOX_GOOGLE_CLIENT_ID", "LIFE_INBOX_GOOGLE_CLIENT_SECRET"],
  },
  outlook: {
    id: "outlook",
    channel: "Outlook",
    channels: ["outlook"],
    label: "Outlook",
    logo: "/brands/outlook.svg",
    service: "Microsoft",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    details: "Đồng bộ thư Outlook",
    account: "Tài khoản Microsoft cá nhân hoặc công ty / trường học",
    setup: "Dùng chung ứng dụng Microsoft Entra với Teams (Mail.Read riêng biệt để hỗ trợ cả tài khoản cá nhân). Đặt LIFE_INBOX_MICROSOFT_CLIENT_ID và LIFE_INBOX_MICROSOFT_CLIENT_SECRET.",
    help: "https://learn.microsoft.com/entra/identity-platform/quickstart-register-app",
    envHint: ["LIFE_INBOX_MICROSOFT_CLIENT_ID", "LIFE_INBOX_MICROSOFT_CLIENT_SECRET"],
  },
  teams: {
    id: "teams",
    channel: "Teams",
    channels: ["teams"],
    label: "Microsoft Teams",
    logo: "/brands/teams.svg",
    service: "Microsoft",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    details: "Chat 1:1 và chat nhóm (tách quyền Chat.Read khỏi Outlook)",
    account: "Chỉ tài khoản Microsoft công ty hoặc trường học",
    setup: "Dùng chung ứng dụng Microsoft Entra với Outlook, chỉ xin scope Chat.Read. Tài khoản Microsoft cá nhân không hỗ trợ Teams API.",
    help: "https://learn.microsoft.com/graph/api/chat-list",
    envHint: ["LIFE_INBOX_MICROSOFT_CLIENT_ID", "LIFE_INBOX_MICROSOFT_CLIENT_SECRET"],
  },
  slack: {
    id: "slack",
    channel: "Slack",
    channels: ["slack"],
    label: "Slack",
    logo: "/brands/slack.svg",
    service: "Slack",
    group: "work",
    groupLabel: "Công cụ làm việc",
    details: "Đồng bộ kênh và tin nhắn Slack",
    account: "Tài khoản của bạn trong một workspace Slack",
    setup: "Tạo Slack App tại api.slack.com/apps, cấp quyền đọc (channels/groups/im/mpim:read & :history, users:read), sau đó đăng nhập để cấp quyền cho tài khoản của bạn.",
    help: "https://api.slack.com/authentication/oauth-v2",
    envHint: ["LIFE_INBOX_SLACK_CLIENT_ID", "LIFE_INBOX_SLACK_CLIENT_SECRET"],
  },
  atlassian: {
    id: "atlassian",
    channel: "Jira",
    channels: ["jira", "confluence"],
    label: "Jira & Confluence Cloud",
    logo: "/brands/jira.svg",
    service: "Atlassian",
    group: "work",
    groupLabel: "Công cụ làm việc",
    details: "Đồng bộ issue Jira, bình luận & trang Confluence (tra cứu cho Life AI)",
    account: "Tài khoản Atlassian Cloud (chỉ thấy nội dung bạn có quyền xem)",
    setup: "Tạo OAuth 2.0 (3LO) app tại developer.atlassian.com với quyền đọc Jira (read:jira-work, read:jira-user) và Confluence (read:confluence-content.all, search:confluence, read:confluence-user) rồi đặt LIFE_INBOX_ATLASSIAN_CLIENT_ID, LIFE_INBOX_ATLASSIAN_CLIENT_SECRET.",
    help: "https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/",
    envHint: ["LIFE_INBOX_ATLASSIAN_CLIENT_ID", "LIFE_INBOX_ATLASSIAN_CLIENT_SECRET"],
  },
} satisfies Record<string, ProviderDefinition>;

export type ProviderId = keyof typeof providers;
export const providerIds = Object.keys(providers) as ProviderId[];
export function isProvider(value: string): value is ProviderId {
  return Object.hasOwn(providers, value);
}

export const PROVIDER_GROUPS: Array<{ id: ProviderGroup; title: string; subtitle: string }> = [
  {
    id: "personal",
    title: "Email",
    subtitle: "Đăng nhập vào từng tài khoản để cấp quyền chỉ đọc.",
  },
  {
    id: "work",
    title: "Công việc",
    subtitle: "Chỉ đọc nội dung người dùng có quyền xem; đồng bộ một chiều.",
  },
];
