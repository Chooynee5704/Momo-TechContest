import type { Channel } from "../workspace-data";

export const providers = {
  teams: {
    channel: "Teams",
    service: "Microsoft",
    details: "Trò chuyện và trao đổi công việc",
    account: "Tài khoản Microsoft cơ quan hoặc trường học",
    setup: "Cần đăng ký ứng dụng Microsoft Entra để cấp quyền đọc cuộc trò chuyện Teams.",
    help: "https://learn.microsoft.com/entra/identity-platform/quickstart-register-app",
  },
  zalo: {
    channel: "Zalo",
    service: "Zalo",
    details: "Hội thoại của Zalo Official Account",
    account: "Zalo Official Account",
    setup: "Tích hợp chính thức cần ứng dụng Zalo và quyền của Official Account. Tin nhắn Zalo cá nhân không có trong luồng OA.",
    help: "https://developers.zalo.me/docs/official-account/bat-dau/xac-thuc-va-uy-quyen-cho-ung-dung-new",
  },
  gmail: {
    channel: "Email",
    service: "Google",
    details: "Thư đến và các luồng trao đổi",
    account: "Tài khoản Google có hộp thư Gmail",
    setup: "Cần bật Gmail API và đăng ký ứng dụng OAuth trong Google Cloud để cấp quyền đọc thư.",
    help: "https://developers.google.com/workspace/gmail/api/auth/web-server",
  },
  messenger: {
    channel: "Messenger",
    service: "Facebook",
    details: "Hội thoại Messenger của Trang Facebook",
    account: "Trang Facebook có quyền quản lý tin nhắn",
    setup: "Messenger Platform cần ứng dụng Meta và quyền nhắn tin của Trang Facebook. Luồng này không truy cập hộp thư Messenger cá nhân.",
    help: "https://developers.facebook.com/docs/messenger-platform/getting-started/quick-start",
  },
} satisfies Record<string, { channel: Channel; service: string; details: string; account: string; setup: string; help: string }>;

export type ProviderId = keyof typeof providers;
export const providerIds = Object.keys(providers) as ProviderId[];
export function isProvider(value: string): value is ProviderId {
  return Object.hasOwn(providers, value);
}
