# Hướng dẫn cấu hình môi trường & Triển khai từng kênh

Tài liệu này hướng dẫn thiết lập biến môi trường (`.env.local`), đăng ký ứng dụng trên từng nền tảng và kiểm tra trước buổi thuyết trình / demo.

---

## 1. Cấu hình lõi bắt buộc

Copy file mẫu `.env.example` thành `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Tạo khóa mã hóa 32-byte (`LIFE_INBOX_OAUTH_KEY`) dùng cho AES-256-GCM:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Đặt `LIFE_INBOX_PUBLIC_ORIGIN`:
- Chạy local: `http://localhost:3000`
- Chạy có webhook Zalo / Messenger (tunnel hoặc production): `https://your-domain.example.com`

---

## 2. Cấu hình từng nền tảng

### 2.1. Gmail (Google Cloud)
1. Vào [Google Cloud Console](https://console.cloud.google.com/), bật **Gmail API**.
2. Cấu hình OAuth Consent Screen (chế độ Testing: thêm email của bạn vào danh sách Test users), thêm scope `https://www.googleapis.com/auth/gmail.readonly`.
3. Tạo OAuth 2.0 Client ID (Web application) với Redirect URI:
   ```text
   <LIFE_INBOX_PUBLIC_ORIGIN>/api/oauth/gmail/callback
   ```
4. Điền `LIFE_INBOX_GOOGLE_CLIENT_ID` và `LIFE_INBOX_GOOGLE_CLIENT_SECRET`.

### 2.2. Outlook & Microsoft Teams (Microsoft Entra)
1. Vào [Microsoft Entra Admin Center](https://entra.microsoft.com/) → **App registrations** → **New registration**.
2. Chọn loại tài khoản **Accounts in any organizational directory and personal Microsoft accounts** (để Outlook cá nhân hoạt động được).
3. Thêm **cả hai** Redirect URI (Web):
   ```text
   <LIFE_INBOX_PUBLIC_ORIGIN>/api/oauth/outlook/callback
   <LIFE_INBOX_PUBLIC_ORIGIN>/api/oauth/teams/callback
   ```
4. Cấp Delegated permissions trên Microsoft Graph: `User.Read`, `offline_access`, `Mail.Read`, `Chat.Read`.
5. Điền `LIFE_INBOX_MICROSOFT_CLIENT_ID` và `LIFE_INBOX_MICROSOFT_CLIENT_SECRET`.
   - *Lưu ý:* Nếu tenant công ty yêu cầu admin duyệt `Chat.Read`, hãy dùng tenant Microsoft 365 Developer / thử nghiệm mà bạn là admin.

### 2.3. Jira Cloud & Confluence Cloud (Atlassian OAuth 2.0 3LO)
1. Vào [Atlassian Developer Console](https://developer.atlassian.com/console/myapps/) → tạo **OAuth 2.0 integration**.
2. Thêm Callback URL:
   ```text
   <LIFE_INBOX_PUBLIC_ORIGIN>/api/oauth/atlassian/callback
   ```
3. Bật các quyền:
   - **Jira API (Classic/Granular):** `read:jira-work`, `read:jira-user`
   - **Confluence API:** `read:confluence-content.all`, `search:confluence`, `read:confluence-user`
   - **Offline access:** `offline_access`
4. Điền `LIFE_INBOX_ATLASSIAN_CLIENT_ID` và `LIFE_INBOX_ATLASSIAN_CLIENT_SECRET`.

### 2.3b. Slack (Workspace — OAuth 2.0 hoặc User/Bot Token)
1. Vào [Slack API Apps](https://api.slack.com/apps) → **Create New App** → **From scratch**, chọn workspace của bạn.
2. Vào **OAuth & Permissions** → thêm **User Token Scopes** (khuyên dùng để đọc cả DM & kênh cá nhân) hoặc **Bot Token Scopes**:
   - `channels:read`, `channels:history`
   - `groups:read`, `groups:history`
   - `im:read`, `im:history`
   - `mpim:read`, `mpim:history`
   - `users:read`
3. **Cách nhanh cho local/demo (không cần HTTPS):** bấm **Install to Workspace**, copy **User OAuth Token (`xoxp-...`)** (hoặc Bot Token `xoxb-...`), dán vào `LIFE_INBOX_SLACK_TOKEN` trong `.env.local` (hoặc dán thẳng ở `/connect/slack`) rồi bấm **Lưu & kiểm tra kết nối Slack**.
4. **Cách OAuth 2.0 (cần HTTPS — Slack không nhận `http://localhost`):** thêm Redirect URL `<LIFE_INBOX_PUBLIC_ORIGIN>/api/oauth/slack/callback` và điền `LIFE_INBOX_SLACK_CLIENT_ID`, `LIFE_INBOX_SLACK_CLIENT_SECRET`.
5. *(Tùy chọn realtime webhook)* Bật **Event Subscriptions** trỏ về `<origin>/api/webhooks/slack`, điền `LIFE_INBOX_SLACK_SIGNING_SECRET` (chữ ký `X-Slack-Signature` được xác minh tự động).

### 2.4. Telegram (MTProto / GramJS)
1. Cài thêm gói `telegram` trên máy chủ Node thường trực:
   ```powershell
   npm.cmd install telegram
   ```
2. Đăng nhập [my.telegram.org/apps](https://my.telegram.org/apps) để lấy `api_id` và `api_hash`.
3. Điền `LIFE_INBOX_TELEGRAM_API_ID` và `LIFE_INBOX_TELEGRAM_API_HASH`.
4. Mở `/connect/telegram` trong ứng dụng và hoàn tất 3 bước (Số điện thoại → Mã OTP → Mật khẩu 2FA nếu có).

### 2.5. Zalo Bot (Webhook)
1. Tạo bot trên Zalo Bot Platform để lấy **Bot Token**.
2. Đặt `ZALO_WEBHOOK_SECRET` (chuỗi ngẫu nhiên bí mật) và đảm bảo `LIFE_INBOX_PUBLIC_ORIGIN` là HTTPS công khai.
3. Mở `/connect/zalo`, nhập Bot Token, bấm **Lưu & kiểm tra Bot** rồi bấm **Đăng ký Webhook HTTPS** (gọi `setWebhook` trỏ về `<origin>/api/webhooks/zalo`).
4. (Tùy chọn debug payload thật) Đặt `LIFE_INBOX_ZALO_DEBUG=1` để ghi log cấu trúc sự kiện nhận được.

### 2.6. Messenger (Facebook Page Webhook)
1. Vào [Meta for Developers](https://developers.facebook.com/), tạo ứng dụng có sản phẩm **Messenger**, cấp quyền `pages_messaging` và `pages_manage_metadata`.
2. Điền `META_APP_SECRET` và `META_VERIFY_TOKEN` vào `.env.local`.
3. Trong phần Webhook của Meta App, đăng ký:
   - Callback URL: `<LIFE_INBOX_PUBLIC_ORIGIN>/api/webhooks/messenger`
   - Verify Token: giá trị `META_VERIFY_TOKEN`
   - Đăng ký trường sự kiện: `messages`
4. Mở `/connect/messenger`, nhập **Page ID** và **Page Access Token**, lưu lại và bấm **Đồng bộ lịch sử** để tải lịch sử hội thoại & lưu tên khách theo PSID.

### 2.7. Life AI (OpenAI Responses API)
- Không đặt `OPENAI_API_KEY`: chạy chế độ tra cứu từ khóa cục bộ (kèm trích dẫn Confluence nếu đã kết nối).
- Có `OPENAI_API_KEY`: dùng OpenAI Responses API (`LIFE_INBOX_AI_MODEL`, mặc định `gpt-4.1-mini`).

---

## 3. Yêu cầu vận hành (Serverless vs Node thường trực)

- `node:sqlite` và kết nối TCP của GramJS yêu cầu chạy Next.js dưới dạng **tiến trình Node thường trực** (`npm run build && npm run start`) trên VPS hoặc Docker container có ổ đĩa lưu file `.data/life-inbox.sqlite`. Không deploy lên serverless stateless (như Vercel Functions).
- Khi phát triển webhook trên máy cá nhân, dùng đường hầm HTTPS (ví dụ Cloudflare Tunnel / ngrok) và đặt URL HTTPS đó vào `LIFE_INBOX_PUBLIC_ORIGIN`.

---

## 4. Checklist trước buổi thi / Demo

- [ ] Kết nối lại **Gmail** trong vòng 24 giờ trước buổi thi (refresh token Google Cloud chế độ Testing hết hạn sau 7 ngày).
- [ ] Kiểm tra hạn của **Facebook Page Access Token** và địa chỉ HTTPS webhook (`getWebhookInfo` cho Zalo, test ping cho Messenger).
- [ ] Chuẩn bị dữ liệu mẫu trên từng kênh thật:
  - Một cặp **lịch hẹn trùng giờ** ở hai kênh khác nhau để demo phát hiện trùng lịch.
  - Một **issue Jira sắp đến hạn** (`duedate`) để demo gợi ý tạo tác vụ Deadline và bố cục `work-item`.
  - Một **trang tài liệu Confluence** để demo Life AI trích dẫn có link trực tiếp.
- [ ] Kiểm tra nút **"Xem dữ liệu mẫu"** hoạt động ngay lập tức để làm phương án dự phòng nếu mạng hoặc API bên thứ ba lỗi lúc trình bày.
