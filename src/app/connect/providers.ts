import type { ChannelId } from "@/lib/connectors/types";
import type { Channel } from "../workspace-data";

export type ProviderGroup = "personal" | "work" | "business";
export type ProviderMode = "oauth" | "session" | "webhook";

export interface ProviderDefinition {
  id: string;
  channel: Channel;
  channels: ChannelId[];
  label: string;
  logo?: string;
  service: string;
  group: ProviderGroup;
  groupLabel: string;
  mode: ProviderMode;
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
    mode: "oauth",
    details: "Đọc toàn bộ thư qua OAuth 2.0 + đồng bộ tăng dần theo historyId",
    account: "Mọi tài khoản Google có Gmail",
    setup: "Bật Gmail API, đăng ký OAuth client trong Google Cloud và đặt LIFE_INBOX_GOOGLE_CLIENT_ID, LIFE_INBOX_GOOGLE_CLIENT_SECRET. Ở chế độ Testing, refresh token hết hạn sau 7 ngày.",
    help: "https://developers.google.com/workspace/gmail/api/auth/web-server",
    envHint: ["LIFE_INBOX_GOOGLE_CLIENT_ID", "LIFE_INBOX_GOOGLE_CLIENT_SECRET"],
  },
  outlook: {
    id: "outlook",
    channel: "Email",
    channels: ["outlook"],
    label: "Outlook",
    logo: "/brands/outlook.svg",
    service: "Microsoft",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    mode: "oauth",
    details: "Đọc thư Outlook cá nhân & công ty, đồng bộ tăng dần theo delta link",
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
    mode: "oauth",
    details: "Chat 1:1 và chat nhóm (tách quyền Chat.Read khỏi Outlook)",
    account: "Chỉ tài khoản Microsoft công ty hoặc trường học",
    setup: "Dùng chung ứng dụng Microsoft Entra với Outlook, chỉ xin scope Chat.Read. Tài khoản Microsoft cá nhân không hỗ trợ Teams API.",
    help: "https://learn.microsoft.com/graph/api/chat-list",
    envHint: ["LIFE_INBOX_MICROSOFT_CLIENT_ID", "LIFE_INBOX_MICROSOFT_CLIENT_SECRET"],
  },
  telegram: {
    id: "telegram",
    channel: "Teams",
    channels: ["telegram"],
    label: "Telegram",
    logo: "/brands/telegram.svg",
    service: "Telegram",
    group: "personal",
    groupLabel: "Hộp thư cá nhân thật",
    mode: "session",
    details: "Toàn bộ chat cá nhân và nhóm qua MTProto (GramJS) — bù chat cá nhân",
    account: "Tài khoản Telegram (đăng nhập 3 bước bằng số điện thoại)",
    setup: "Tạo ứng dụng tại my.telegram.org và đặt LIFE_INBOX_TELEGRAM_API_ID, LIFE_INBOX_TELEGRAM_API_HASH. Lưu ý: phiên MTProto có toàn quyền tài khoản dù Life inbox chỉ đọc.",
    help: "https://my.telegram.org/apps",
    envHint: ["LIFE_INBOX_TELEGRAM_API_ID", "LIFE_INBOX_TELEGRAM_API_HASH"],
  },
  slack: {
    id: "slack",
    channel: "Teams",
    channels: ["slack"],
    label: "Slack",
    logo: "/brands/slack.svg",
    service: "Slack",
    group: "work",
    groupLabel: "Công cụ làm việc",
    mode: "oauth",
    details: "Kênh công khai, kênh riêng và tin nhắn trực tiếp (DM) qua Slack API",
    account: "Tài khoản Workspace Slack (OAuth 2.0 hoặc User/Bot Token)",
    setup: "Tạo Slack App tại api.slack.com/apps, cấp quyền đọc (channels/groups/im/mpim:read & :history, users:read), sau đó dùng OAuth hoặc dán trực tiếp User/Bot Token (xoxp-/xoxb-).",
    help: "https://api.slack.com/authentication/oauth-v2",
    envHint: ["LIFE_INBOX_SLACK_CLIENT_ID", "LIFE_INBOX_SLACK_CLIENT_SECRET", "LIFE_INBOX_SLACK_TOKEN"],
  },
  atlassian: {
    id: "atlassian",
    channel: "Teams",
    channels: ["jira", "confluence"] as ChannelId[],
    label: "Jira & Confluence Cloud",
    logo: "/brands/jira.svg",
    service: "Atlassian",
    group: "work",
    groupLabel: "Công cụ làm việc",
    mode: "oauth",
    details: "Jira issues, comments & gợi ý Deadline + tra cứu tài liệu Confluence cho Life AI",
    account: "Tài khoản Atlassian Cloud (chỉ thấy nội dung bạn có quyền xem)",
    setup: "Tạo OAuth 2.0 (3LO) app tại developer.atlassian.com với quyền đọc Jira & Confluence và đặt LIFE_INBOX_ATLASSIAN_CLIENT_ID, LIFE_INBOX_ATLASSIAN_CLIENT_SECRET.",
    help: "https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/",
    envHint: ["LIFE_INBOX_ATLASSIAN_CLIENT_ID", "LIFE_INBOX_ATLASSIAN_CLIENT_SECRET"],
  },
  zalo: {
    id: "zalo",
    channel: "Zalo",
    channels: ["zalo"],
    label: "Zalo Bot",
    logo: "/brands/zalo.png",
    service: "Zalo",
    group: "business",
    groupLabel: "Kênh doanh nghiệp",
    mode: "webhook",
    details: "Kênh doanh nghiệp: nhận tin gửi tới Zalo Bot / nhóm có bot qua Webhook",
    account: "Zalo Bot (hoặc Zalo OA gói có OpenAPI). Không hỗ trợ chat Zalo cá nhân.",
    setup: "Cấu hình Zalo Bot token và ZALO_WEBHOOK_SECRET, sau đó trỏ webhook HTTPS về /api/webhooks/zalo. Zalo không có API chính thức cho chat cá nhân.",
    help: "https://developers.zalo.me/docs/official-account/bat-dau/xac-thuc-va-uy-quyen-cho-ung-dung-new",
    envHint: ["LIFE_INBOX_ZALO_BOT_TOKEN", "ZALO_WEBHOOK_SECRET"],
  },
  messenger: {
    id: "messenger",
    channel: "Messenger",
    channels: ["messenger"],
    label: "Messenger (Facebook Page)",
    logo: "/brands/messenger.png",
    service: "Meta",
    group: "business",
    groupLabel: "Kênh doanh nghiệp",
    mode: "webhook",
    details: "Kênh doanh nghiệp cho người bán hàng online: tin khách gửi tới Facebook Page",
    account: "Facebook Page (Page Access Token & Webhook). Không hỗ trợ Messenger cá nhân.",
    setup: "Cấu hình ứng dụng Meta với quyền pages_messaging, pages_manage_metadata, đặt META_APP_SECRET và META_VERIFY_TOKEN, rồi nhập Page ID & Page Access Token.",
    help: "https://developers.facebook.com/docs/messenger-platform/overview",
    envHint: ["META_APP_SECRET", "META_VERIFY_TOKEN"],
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
    title: "Hộp thư cá nhân thật",
    subtitle: "Kết nối chính thức qua OAuth 2.0 hoặc phiên MTProto chỉ đọc.",
  },
  {
    id: "work",
    title: "Công cụ làm việc",
    subtitle: "Chỉ đọc nội dung người dùng có quyền xem; đồng bộ một chiều.",
  },
  {
    id: "business",
    title: "Kênh doanh nghiệp",
    subtitle: "Zalo và Messenger không mở API đọc chat cá nhân — chỉ hỗ trợ Bot/OA và Facebook Page.",
  },
];
