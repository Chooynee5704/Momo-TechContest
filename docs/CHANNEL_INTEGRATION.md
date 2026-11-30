# Life inbox — Tài liệu kỹ thuật tích hợp kênh (Channel Integration Docs)

> Tài liệu mô tả kiến trúc thực tế đã triển khai trong mã nguồn cho **9 nguồn kênh chính thức** của Life inbox, tuân thủ nguyên tắc **chỉ đọc (Read-only)** và **Human-in-the-loop**.

---

## 1. Phạm vi & Ma trận 9 nguồn kênh

Life inbox kết nối 9 nguồn qua API chính thức, chia thành 3 nhóm rõ ràng trên giao diện `/connect` và trang **Kênh**:

| Nhóm | Kênh (`ChannelId`) | Đọc được gì | Tài khoản hỗ trợ | Xác thực | Cơ chế nhận tin | Bố cục (`layout`) |
|---|---|---|---|---|---|---|
| **Hộp thư cá nhân thật** | **Gmail** (`gmail`) | Toàn bộ thư đến | Mọi tài khoản Google | OAuth 2.0 + PKCE | Polling tăng dần theo `historyId` | `email` |
| **Hộp thư cá nhân thật** | **Outlook** (`outlook`) | Toàn bộ thư đến | Microsoft cá nhân & công ty | OAuth 2.0 + PKCE (Microsoft Entra `/common`) | Polling tăng dần theo `@odata.deltaLink` | `email` |
| **Hộp thư cá nhân thật** | **Microsoft Teams** (`teams`) | Chat 1:1 và chat nhóm | Chỉ công ty / trường học | Chung app Entra với Outlook, tách riêng scope `Chat.Read` | Polling theo `createdDateTime` từng chat | `chat` |
| **Hộp thư cá nhân thật** | **Telegram** (`telegram`) | Toàn bộ chat cá nhân & nhóm | Tài khoản Telegram | MTProto 3 bước qua GramJS (`StringSession`) | Polling theo `minId` từng dialog | `chat` |
| **Công cụ làm việc** | **Slack** (`slack`) | Kênh công khai, kênh riêng và DM trong Workspace | Tài khoản Slack Workspace | OAuth 2.0 (`user_scope`) hoặc User/Bot Token (`xoxp-`/`xoxb-`) | Polling `conversations.history` theo `ts` (+ Events API webhook tùy chọn) | `chat` |
| **Công cụ làm việc** | **Jira Cloud** (`jira`) | Issue được giao/theo dõi, comment | Tài khoản Atlassian Cloud | OAuth 2.0 (3LO) chung app Atlassian | Polling JQL + gợi ý tác vụ Deadline một chiều | `work-item` |
| **Công cụ làm việc** | **Confluence Cloud** (`confluence`) | Trang nhắc tới bạn + tìm tài liệu cho Life AI | Tài khoản Atlassian Cloud | Chung app OAuth với Jira | Polling mention 7 ngày + tìm CQL trực tiếp cho Life AI | `work-item` |
| **Kênh doanh nghiệp** | **Zalo Bot / OA** (`zalo`) | Tin nhắn gửi tới Bot, tin trong nhóm có Bot | Zalo Bot (hoặc OA gói có OpenAPI) | Bot Token + header `X-Bot-Api-Secret-Token` | Webhook `POST /api/webhooks/zalo` | `chat` |
| **Kênh doanh nghiệp** | **Messenger Page** (`messenger`) | Tin khách gửi tới Facebook Page | Facebook Page (người bán hàng online) | Page Access Token + HMAC `X-Hub-Signature-256` | Webhook `GET/POST /api/webhooks/messenger` + nút *Đồng bộ lịch sử* | `chat` |

### Ngoài phạm vi (Không thực hiện)
- **Không** dùng thư viện giả lập Zalo Web, Messenger cá nhân, WhatsApp Web (vi phạm điều khoản nền tảng và có nguy cơ khóa tài khoản người dùng).
- **Không** hỗ trợ Teams cá nhân và Jira Data Center.
- **Không** gửi tin nhắn hay ghi ngược trạng thái ra ứng dụng gốc.

---

## 2. Kiến trúc Connector chung

Mọi kênh đều triển khai chung một interface `Connector` và ghi dữ liệu chuẩn hóa về cùng một bảng `messages` trong SQLite. Giao diện **Hộp thư hợp nhất**, **Life AI** và **Tác vụ** chỉ đọc từ contract này nên thêm kênh mới không cần sửa UI.

### 2.1. Cấu trúc thư mục mã nguồn

```text
src/lib/connectors/
├── types.ts          # ChannelId, UnifiedMessage, ConnectedAccount, SyncResult, Connector, JiraTaskSuggestion, ConfluenceCitation
├── crypto.ts         # AES-256-GCM encryptSecret/decryptSecret, timingSafeEqualText, verifyHmacSha256Signature, stripHtml
├── store.ts          # CRUD SQLite cho connected_accounts, messages, sync_state, messenger_contacts, telegram_pending_auth
├── token-manager.ts  # ensureFreshAccessToken (<60s tự refresh, hỗ trợ rotating refresh token, đánh dấu needs_reconnect)
├── gmail.ts          # Connector Gmail (historyId incremental sync + 404 fallback + base64url text/plain & HTML strip)
├── outlook.ts        # Connector Outlook (Graph delta query + Prefer: outlook.body-content-type="text")
├── teams.ts          # Connector Teams (tách quyền Chat.Read, bỏ messageType hệ thống, đọc viewpoint.lastMessageReadDateTime)
├── jira.ts           # Connector Jira Cloud (JQL 7 ngày, hàm adfToPlainText, extractJiraTaskSuggestions một chiều)
├── confluence.ts     # Connector Confluence (mention 7 ngày + công cụ searchConfluencePages CQL top 3 cho Life AI)
├── telegram.ts       # Connector Telegram MTProto (GramJS, 3 bước start/verify/password, disconnect + auth.LogOut)
├── zalo.ts           # Connector Zalo Bot (getMe/setWebhook/getWebhookInfo + webhook X-Bot-Api-Secret-Token)
├── messenger.ts      # Connector Messenger Page (GET hub.challenge, POST HMAC SHA-256, bỏ is_echo, Conversations API + PSID)
├── registry.ts       # Bản đồ đăng ký 8 connector
└── sync.ts           # Bộ điều phối syncUserChannels độc lập (Promise.allSettled) & buildLiveInboxData
```

### 2.2. Interface chuẩn (`src/lib/connectors/types.ts`)

```ts
export type ChannelId =
  | "gmail" | "outlook" | "teams" | "telegram"
  | "zalo" | "messenger" | "jira" | "confluence";

export interface UnifiedMessage {
  id: string;                 // `${channel}:${externalId}`
  userId: string;
  channel: ChannelId;
  externalId: string;
  threadId: string;
  threadTitle: string;
  layout: "email" | "chat" | "work-item";
  senderName: string;
  senderAddress?: string;
  bodyText: string;           // văn bản thuần, đã bỏ HTML / ADF
  sentAt: string;             // ISO 8601, UTC
  isRead: boolean;
  sourceUrl?: string;
  meta?: WorkItemMeta;
}

export interface Connector {
  id: ChannelId;
  mode: "oauth" | "session" | "webhook";
  sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult>;
  handleWebhook?(req: Request): Promise<UnifiedMessage[]>;
}
```

---

## 3. Lược đồ cơ sở dữ liệu SQLite (`src/lib/accounts.ts`)

Sử dụng `node:sqlite` (Node.js 22.13+), file mặc định `.data/life-inbox.sqlite` (tùy chỉnh qua `LIFE_INBOX_DB`):

| Bảng | Cột chính | Mục đích & Ràng buộc |
|---|---|---|
| `connected_accounts` | `id`, `user_id`, `channel`, `external_account_id`, `access_token_enc`, `refresh_token_enc`, `expires_at`, `meta_json`, `needs_reconnect`, `updated_at` | `UNIQUE(user_id, channel)`. Token mã hóa AES-256-GCM với AAD gắn theo `userId:channel:kind`. `meta_json` lưu `cloudId`/`siteUrl` (Atlassian), `stringSessionEnc` (Telegram), `pageId` (Messenger). |
| `messages` | `id`, `user_id`, `channel`, `external_id`, `thread_id`, `thread_title`, `layout`, `sender_name`, `sender_address`, `body_text`, `sent_at`, `is_read`, `source_url`, `meta_json` | `UNIQUE(user_id, channel, external_id)` đảm bảo đồng bộ lại hoặc webhook gửi trùng **không bao giờ tạo bản trùng**. |
| `sync_state` | `account_id`, `cursor`, `last_synced_at`, `last_error` | 1 dòng cho mỗi `connected_accounts`. Lưu `historyId` (Gmail), `@odata.deltaLink` (Outlook), map thời gian/ID theo từng chat (Teams, Telegram). |
| `messenger_contacts` | `user_id`, `psid`, `name`, `updated_at` | Lưu ánh xạ PSID → tên khách hàng từ Messenger Conversations API để hiển thị tên thật khi nhận webhook. |
| `telegram_pending_auth` | `user_id`, `phone`, `phone_code_hash`, `session_enc`, `stage`, `expires_at` | Lưu trạng thái tạm thời (15 phút, đã mã hóa) giữa 3 bước đăng nhập MTProto của Telegram. |

---

## 4. Danh sách API Routes

| Route | Method | Chức năng |
|---|---|---|
| `/api/oauth/[provider]/callback` | `GET` | Callback OAuth 2.0 cho `gmail`, `outlook`, `teams`, `atlassian`. Tự phát hiện tài khoản Microsoft cá nhân bấm Teams và báo lỗi rõ; tự gọi `accessible-resources` lấy `cloudId` cho Atlassian. |
| `/api/messages` | `GET` | Đồng bộ các kênh (`?sync=1`) độc lập và trả về `{ feeds, inbox, accounts, jiraSuggestions }` từ SQLite. |
| `/api/messages/read` | `POST` | Đánh dấu đã đọc trong SQLite (dùng cho Jira, Confluence, Zalo, Messenger — các kênh không đồng bộ trạng thái đọc hai chiều). |
| `/api/webhooks/[channel]` | `GET`, `POST` | `GET /api/webhooks/messenger` xác minh `hub.challenge`; `POST /api/webhooks/zalo` kiểm tra `X-Bot-Api-Secret-Token`; `POST /api/webhooks/messenger` kiểm tra HMAC `X-Hub-Signature-256` trên raw body (`req.text()`). Ghi `INSERT OR IGNORE` và trả `200` ngay, không gọi Life AI trong webhook. |
| `/api/connect/telegram/start` | `POST` | Bước 1 Telegram: nhận số điện thoại, gửi mã OTP qua GramJS, trả `phoneCodeHash`. |
| `/api/connect/telegram/verify` | `POST` | Bước 2 Telegram: xác minh mã OTP; nếu bật 2FA trả `{ status: "needs_password" }`. |
| `/api/connect/telegram/password` | `POST` | Bước 3 Telegram: xác minh cloud password 2FA và lưu mã hóa `StringSession`. |
| `/api/connect/telegram/disconnect` | `POST` | Đăng xuất phiên (`auth.LogOut`) và xóa `StringSession` khỏi SQLite. |
| `/api/connect/zalo` | `GET`, `POST` | Kiểm tra `getMe` / `getWebhookInfo`, lưu mã hóa Bot Token và tùy chọn gọi `setWebhook`. |
| `/api/connect/messenger` | `POST` | Lưu Page ID + Page Access Token; với `{ action: "sync" }` gọi Conversations API để đồng bộ lịch sử & cache tên theo PSID. |
| `/api/connect/disconnect` | `POST` | Ngắt kết nối bất kỳ kênh nào (xóa cả `jira` + `confluence` khi ngắt `atlassian`). |
| `/api/inbox-assistant` | `POST` | Hỏi đáp Life AI trên dữ liệu server (hỗ trợ `sourceMode: "live" | "demo"`, tắt AI theo từng kênh qua `excludedChannels`, và tự động gọi tìm kiếm Confluence CQL top 3 khi câu hỏi nhắc tới tài liệu). |

---

## 5. Quy tắc đồng bộ & Bảo mật

1. **Làm mới token chủ động (< 60 giây):** `ensureFreshAccessToken()` kiểm tra `expiresAt - Date.now() < 60_000` trước mỗi lần gọi API. Nếu refresh token xoay vòng (Atlassian), token mới được ghi đè ngay cho cả `jira` và `confluence`. Nếu refresh token bị từ chối, tài khoản được đánh dấu `needs_reconnect = 1` và giao diện hiển thị badge **"Cần kết nối lại"**.
2. **Cô lập lỗi theo kênh:** `syncUserChannels()` chạy từng kênh qua `Promise.allSettled()`. Một kênh lỗi sẽ ghi thông báo vào `sync_state.last_error` và **không chặn** các kênh còn lại.
3. **Giới hạn tải lần đầu:** Kênh polling lần đầu chỉ lấy tối đa **7 ngày gần nhất hoặc 100 tin nhắn** mỗi kênh; Telegram giới hạn tối đa **30 cuộc trò chuyện** mỗi lần đồng bộ để tránh `FLOOD_WAIT`.
4. **Quyền riêng tư Life AI:** Người dùng có nút **Quyền AI** ngay trên Hộp thư hợp nhất để bật/tắt từng kênh trước khi gửi ngữ cảnh tới OpenAI. API không bao giờ chấp nhận nội dung tin nhắn do client gửi lên.
5. **Chế độ dự phòng Demo:** Người dùng luôn có thể chuyển đổi tức thì giữa **Tin nhắn thật** và **Dữ liệu mẫu** (không bao giờ trộn hai nguồn) để đảm bảo demo mượt mà ngay cả khi mạng hoặc API bên thứ ba gặp sự cố.

---

## 6. Rủi ro, giới hạn & Câu trả lời khi pitch

| Rủi ro / Giới hạn | Cách xử lý đã tích hợp trong sản phẩm |
|---|---|
| Zalo và Messenger không mở API đọc chat cá nhân | Hiển thị rõ nhãn **"Kênh doanh nghiệp"** (Zalo Bot & Messenger cho người bán hàng online); **Telegram** bù phần chat cá nhân thật. |
| Gmail ở chế độ Google Cloud Testing | Refresh token hết hạn sau 7 ngày, tối đa 100 test user → kết nối lại trong vòng 24h trước buổi thi; UI báo rõ **"Cần kết nối lại"** khi hết hạn. |
| Tài khoản Microsoft cá nhân bấm kết nối Teams | Tách hẳn 2 nút **Outlook** (`Mail.Read`) và **Teams** (`Chat.Read`); phát hiện consumer tenant (`9188040d-6c67-4c5b-b112-36a304b66dad`) và báo lỗi rõ ràng. |
| Phiên Telegram MTProto có toàn quyền tài khoản | Hiển thị cảnh báo bảo mật nổi bật tại `/connect/telegram`, mã hóa `StringSession` bằng AES-256-GCM, cung cấp nút đăng xuất & xóa phiên. |
| Webhook cần HTTPS công khai & SQLite/GramJS cần tiến trình Node thường trực | Deploy trên VPS/container có ổ đĩa lưu SQLite (không dùng serverless) hoặc chạy HTTPS tunnel khi dev local. |

> **Câu trả lời đề xuất khi giám khảo hỏi về Zalo cá nhân:**  
> *“Zalo và Messenger không mở API cho chat cá nhân, nên Life inbox chỉ dùng kênh chính thức: Zalo Bot, Zalo OA và Facebook Page. Chúng tôi không đánh đổi tài khoản của người dùng lấy tính năng.”*
