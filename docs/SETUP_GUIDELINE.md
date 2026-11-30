# Life inbox — Guideline cài đặt & kết nối đa kênh (Bản chia sẻ an toàn, không chứa secret)

> Tài liệu hướng dẫn thành viên trong đội tự cấu hình `.env.local` và kết nối đầy đủ các kênh trên máy cá nhân hoặc server demo **mà không bao giờ chia sẻ hay commit key thật vào Git**.

---

## 1. Quy tắc bảo mật khóa (Bắt buộc)

1. **Tuyệt đối không commit `.env.local`** hoặc `.data/life-inbox.sqlite` lên Git (`.gitignore` đã chặn sẵn `.env*` và `/.data/`, chỉ giữ lại `.env.example` làm mẫu rỗng).
2. **Không dán key/token thật** vào tài liệu Markdown, slide thuyết trình, ảnh chụp màn hình hoặc nhóm chat công khai.
3. Nếu lỡ để lộ secret trong quá trình demo/chụp ảnh, hãy **xoay lại (Rotate / Regenerate)** ngay trong trang quản trị của nền tảng tương ứng (Google Cloud, Atlassian, Slack, Zalo, Meta).
4. Mỗi máy chạy local nên tự tạo `LIFE_INBOX_OAUTH_KEY` riêng:
   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

---

## 2. Khởi chạy nhanh trên máy mới

```powershell
# 1. Cài dependencies (yêu cầu Node.js >= 22.13)
npm.cmd ci

# 2. Tạo file cấu hình cục bộ từ file mẫu
Copy-Item .env.example .env.local

# 3. Điền LIFE_INBOX_OAUTH_KEY (32-byte base64) và key của các kênh cần dùng vào .env.local

# 4. Chạy dev server
npm.cmd run dev
```

Mở đúng địa chỉ `http://localhost:3000` *(trùng với `LIFE_INBOX_PUBLIC_ORIGIN`, không dùng `127.0.0.1:3000`)* → tạo tài khoản tại `/register` → kết nối kênh tại `/connect`.

---

## 3. Bảng tổng hợp biến môi trường (`.env.local`)

| Nhóm | Tên biến môi trường | Định dạng mẫu (Placeholder) | Bắt buộc? |
|---|---|---|---|
| **Lõi** | `LIFE_INBOX_PUBLIC_ORIGIN` | `http://localhost:3000` hoặc `https://<domain>` | Có |
| **Lõi** | `LIFE_INBOX_OAUTH_KEY` | `<base64-32-bytes>` | Có |
| **Lõi** | `LIFE_INBOX_DB` | `.data/life-inbox.sqlite` | Không |
| **Gmail** | `LIFE_INBOX_GOOGLE_CLIENT_ID` | `<id>.apps.googleusercontent.com` | Khi bật Gmail |
| **Gmail** | `LIFE_INBOX_GOOGLE_CLIENT_SECRET` | `GOCSPX-<secret>` | Khi bật Gmail |
| **Microsoft** | `LIFE_INBOX_MICROSOFT_CLIENT_ID` | `<azure-app-client-id>` | Khi bật Outlook/Teams |
| **Microsoft** | `LIFE_INBOX_MICROSOFT_CLIENT_SECRET` | `<azure-client-secret>` | Khi bật Outlook/Teams |
| **Atlassian** | `LIFE_INBOX_ATLASSIAN_CLIENT_ID` | `<atlassian-client-id>` | Khi bật Jira/Confluence |
| **Atlassian** | `LIFE_INBOX_ATLASSIAN_CLIENT_SECRET` | `<atlassian-secret>` | Khi bật Jira/Confluence |
| **Slack** | `LIFE_INBOX_SLACK_TOKEN` | `xoxp-<user-oauth-token>` *(hoặc `xoxb-...`)* | Khi bật Slack (local) |
| **Slack** | `LIFE_INBOX_SLACK_CLIENT_ID` | `<slack-client-id>` | Khi bật Slack OAuth (HTTPS) |
| **Slack** | `LIFE_INBOX_SLACK_CLIENT_SECRET` | `<slack-client-secret>` | Khi bật Slack OAuth (HTTPS) |
| **Slack** | `LIFE_INBOX_SLACK_SIGNING_SECRET` | `<slack-signing-secret>` | Khi bật Slack Webhook |
| **Telegram** | `LIFE_INBOX_TELEGRAM_API_ID` | `<integer-api-id>` | Khi bật Telegram |
| **Telegram** | `LIFE_INBOX_TELEGRAM_API_HASH` | `<hex-api-hash>` | Khi bật Telegram |
| **Zalo Bot** | `LIFE_INBOX_ZALO_BOT_TOKEN` | `<bot-id>:<bot-secret>` | Khi bật Zalo Bot |
| **Zalo Bot** | `ZALO_WEBHOOK_SECRET` | `<random-secret-token>` | Khi bật Zalo Webhook |
| **Messenger** | `META_APP_SECRET` | `<meta-app-secret>` | Khi bật Messenger |
| **Messenger** | `META_VERIFY_TOKEN` | `<custom-verify-token>` | Khi bật Messenger Webhook |
| **Messenger** | `LIFE_INBOX_META_PAGE_TOKEN` | `EAA<page-access-token>` | Tùy chọn (hoặc nhập trên UI) |
| **Life AI** | `OPENAI_API_KEY` | `sk-<openai-key>` | Không (trống → chế độ demo) |
| **Life AI** | `LIFE_INBOX_AI_MODEL` | `gpt-4.1-mini` | Không |

---

## 4. Hướng dẫn kết nối từng kênh & Lỗi hay gặp

### 4.1. Gmail (Google Cloud)
1. Bật **Gmail API** tại Google Cloud Console.
2. Tạo **OAuth 2.0 Client ID (Web application)** và thêm Authorized redirect URI:
   ```text
   http://localhost:3000/api/oauth/gmail/callback
   ```
3. Vào **Google Auth Platform → Audience → Test users** → thêm email Gmail dùng để đăng nhập.
4. Khi đăng nhập xuất hiện cảnh báo *"Google chưa xác minh ứng dụng này"* → bấm **Tiếp tục** → tích chọn quyền đọc Gmail → **Tiếp tục**.
- *Lưu ý:* Ở chế độ Testing, refresh token hết hạn sau **7 ngày** — nhớ kết nối lại trong vòng 24h trước buổi thi.

### 4.2. Outlook & Microsoft Teams (Microsoft Entra)
1. Đăng ký 1 ứng dụng Microsoft Entra chọn loại **Organizational + Personal Microsoft accounts**.
2. Thêm **cả hai** Redirect URI:
   ```text
   http://localhost:3000/api/oauth/outlook/callback
   http://localhost:3000/api/oauth/teams/callback
   ```
3. Cấp quyền Delegated: `User.Read`, `offline_access`, `Mail.Read`, `Chat.Read`.
4. **Outlook** hỗ trợ cả tài khoản cá nhân và công ty; **Teams** chỉ hỗ trợ tài khoản công ty/trường học (tài khoản cá nhân bấm Teams sẽ được báo lỗi rõ).

### 4.3. Jira Cloud & Confluence Cloud (Atlassian OAuth 2.0 3LO)
1. Tạo OAuth 2.0 app tại `developer.atlassian.com/console/myapps`.
2. Thêm Callback URL:
   ```text
   http://localhost:3000/api/oauth/atlassian/callback
   ```
3. Bật đủ quyền đọc:
   - Jira: `read:jira-work`, `read:jira-user`
   - Confluence: `read:confluence-content.all`, `search:confluence`, `read:confluence-user`
   - Offline: `offline_access`
4. *Lưu ý:* Nếu Atlassian site chưa kích hoạt sản phẩm Confluence Cloud, Jira vẫn đồng bộ bình thường (Confluence ghi lỗi 404 độc lập, không ảnh hưởng các kênh khác).

### 4.4. Slack Workspace
- **Cách 1 — Nhanh nhất cho `localhost` (khuyên dùng khi demo local):**
  1. Vào `api.slack.com/apps` → **OAuth & Permissions** → mục **User Token Scopes** (lưu ý chọn *User Token Scopes*, không phải Verification Token ở *Basic Information*).
  2. Thêm đủ 9 quyền đọc: `channels:read`, `channels:history`, `groups:read`, `groups:history`, `im:read`, `im:history`, `mpim:read`, `mpim:history`, `users:read`.
  3. Bấm **Install to Workspace** → copy **User OAuth Token (`xoxp-...`)**.
  4. Dán vào `LIFE_INBOX_SLACK_TOKEN` trong `.env.local` hoặc dán trực tiếp tại `/connect/slack` → bấm **Lưu & kiểm tra kết nối Slack**.
- **Cách 2 — OAuth 2.0 (khi chạy domain/tunnel HTTPS):**
  - Slack **bắt buộc HTTPS** cho Redirect URL (`https://<domain>/api/oauth/slack/callback`). Đặt `LIFE_INBOX_PUBLIC_ORIGIN=https://<domain>` cùng `LIFE_INBOX_SLACK_CLIENT_ID` và `LIFE_INBOX_SLACK_CLIENT_SECRET`.
- *Lỗi hay gặp:* Nếu thấy `missing_scope`, hãy mở lại **OAuth & Permissions**, kiểm tra đã thêm đủ `channels:read` + `channels:history` trong **User Token Scopes**, rồi bấm **Reinstall to Workspace** và cập nhật lại token `xoxp-...`.

### 4.5. Telegram (MTProto / GramJS)
1. Cài gói GramJS: `npm.cmd install telegram`.
2. Lấy `api_id` & `api_hash` tại `my.telegram.org/apps`, điền vào `.env.local`.
3. Mở `/connect/telegram` và hoàn tất 3 bước (Số điện thoại → OTP → Mật khẩu 2FA nếu có).
- *Bảo mật:* Dùng tài khoản phụ khi demo; khi xong bấm **Ngắt kết nối & đăng xuất phiên** để hủy `StringSession`.

### 4.6. Zalo Bot & Messenger Facebook Page (Kênh doanh nghiệp Webhook)
- Hai nền tảng này **không mở API đọc chat cá nhân**; chỉ nhận tin qua **Zalo Bot** và **Facebook Page**.
- Để nhận tin realtime qua webhook, cần chạy đường hầm HTTPS công khai (`cloudflared tunnel --url http://localhost:3000` hoặc `ngrok http 3000`) và cập nhật `LIFE_INBOX_PUBLIC_ORIGIN=https://<tunnel-domain>`.
- **Zalo Bot:** Endpoint `POST <origin>/api/webhooks/zalo`, xác minh header `X-Bot-Api-Secret-Token` khớp `ZALO_WEBHOOK_SECRET`. Vào `/connect/zalo` để kiểm tra `getMe` / `getWebhookInfo` và đăng ký webhook.
- **Messenger Page:** Endpoint `GET/POST <origin>/api/webhooks/messenger`, xác minh `hub.verify_token` (`META_VERIFY_TOKEN`) và chữ ký HMAC `X-Hub-Signature-256` (`META_APP_SECRET`). Vào `/connect/messenger` nhập Page ID & Page Access Token rồi bấm **Đồng bộ lịch sử**.

---

## 5. Kiểm tra an toàn trước khi push Git

Chạy nhanh 2 lệnh sau để chắc chắn không có secret nào lọt vào commit:

```powershell
# 1. Xác nhận .env.local và SQLite đang bị git ignore
git check-ignore -v .env.local .data/life-inbox.sqlite

# 2. Kiểm tra danh sách file sắp commit
git status --short
```
