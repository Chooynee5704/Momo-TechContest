# Changelog — Life inbox

Tài liệu tổng hợp toàn bộ lịch sử thay đổi theo từng commit trong kho mã nguồn, nổi bật phần **commit mới vừa pull về (`ca7b08e`)** kèm các lưu ý quan trọng về **Breaking Changes**, **biến môi trường mới** và **dependencies mới**.

---

## [Mới pull] `ca7b08e` — 2026-12-03 10:50 · `Vkev`
**Commit:** `Ship Life Inbox integrations and Gemini task planning`  
**Phạm vi:** 74 files changed (`+3,909 / -1,691`)

### Tính năng mới (Added)
- **Tích hợp Google Gemini (`gemini-3.5-flash-lite`) & Streaming SSE:**
  - Thêm [gemini.ts](src/lib/gemini.ts), [gemini-inbox-stream.ts](src/lib/gemini-inbox-stream.ts), [stream-lines.ts](src/lib/stream-lines.ts).
  - **Life AI** chuyển sang stream câu trả lời thời gian thực bằng Markdown (`react-markdown`, `remark-gfm`) kèm marker trích dẫn nguồn `[[LIFE_AI_SOURCES]]`.
- **Tự động tạo Tác vụ từ Hộp thư bằng Gemini (`POST /api/tasks/from-inbox`):**
  - Quét tối đa 24 tin nhắn mới từ các kênh đã bật *Quyền AI*, trích xuất đầu việc (`deadline`) / lịch hẹn (`appointment`), thời lượng dự kiến (`15–180 phút`) và gắn nguồn `messageId`.
- **Soạn lịch làm việc tự động 14 ngày (`POST /api/tasks/schedule` & `planTasks`):**
  - Gemini sắp xếp thứ tự ưu tiên & ước lượng thời lượng công việc; thuật toán [task-schedule.ts](src/lib/task-schedule.ts) tự xếp khung giờ làm việc (`WorkSlot`, bước 15 phút theo giờ Việt Nam UTC+7), tự né lịch hẹn cố định, đánh dấu trễ hạn (`late`) và trùng lịch (`conflict`).
- **Soạn bản nháp Email bằng Gemini (`POST /api/messages/draft` & `src/app/email-draft.tsx`):**
  - Tự soạn nội dung email phản hồi theo ngôn ngữ và yêu cầu của thư gốc (Gmail / Outlook đã bật *Quyền AI*), giữ nguyên nguyên tắc chỉ soạn nháp — không tự gửi.
- **Hỗ trợ Vercel + Cloud Database Turso (`@libsql/client`):**
  - Bổ sung lớp bất đồng bộ `appDb` trong [db.ts](src/lib/db.ts): tự động kết nối **Turso** (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`) khi deploy trên Vercel, vẫn dùng `node:sqlite` cục bộ khi chạy local hoặc Railway.
  - Thêm `vercel.json` (Vercel Cron) và `.vercelignore`.
- **Tuân thủ quyền riêng tư Atlassian (Jira Privacy Reporting) & Xác minh Google:**
  - Thêm [jira-privacy.ts](src/lib/connectors/jira-privacy.ts) và cron endpoint `GET /api/cron/jira-privacy` (chạy hằng ngày lúc `03:27 UTC`), thêm 3 bảng DB (`jira_issue_subjects`, `jira_privacy_reports`, `jira_privacy_job`) để báo cáo dữ liệu cá nhân định kỳ về Atlassian `/app/report-accounts/` và tự xóa bản sao issue/comment khi có yêu cầu.
  - Thêm trang công khai `/about`, `/privacy` và file xác minh Google `public/googlebf72dcafbe512c5f.html`.

### Thay đổi & Cải tiến (Changed)
- **Tập trung giao diện `/connect` vào 5 kênh OAuth chuẩn:**
  - Nhóm **Email:** `Gmail`, `Outlook`, `Microsoft Teams`.
  - Nhóm **Công việc:** `Slack`, `Jira Cloud`.
  - Bổ sung biến `LIFE_INBOX_MICROSOFT_PERSONAL_ONLY=1` để chỉ cho chọn tài khoản Microsoft cá nhân cho Outlook và ẩn Teams.
- **Slack OAuth hỗ trợ PKCE trên localhost HTTP** (không cần dán token thủ công); production HTTPS dùng client secret.
- **Tách `oauth-accounts.ts` và chuẩn hóa `store.ts` / `accounts.ts` sang async** để chạy thống nhất trên cả `node:sqlite` và Turso (`@libsql/client`).
- Cập nhật [README.md](README.md), [.env.example](.env.example), và mở rộng unit tests trong `tests/connectors.test.mjs`, `tests/task-schedule.test.mjs`.

### ⚠️ Gỡ bỏ / Breaking Changes (Removed & Migration Notes)
- **Các API route kết nối thủ công & webhook sau đã bị xóa khỏi App Router:**
  - `src/app/api/connect/slack/route.ts`
  - `src/app/api/connect/zalo/route.ts`
  - `src/app/api/connect/messenger/route.ts`
  - `src/app/api/connect/telegram/{start,verify,password,disconnect}/route.ts`
  - `src/app/api/webhooks/[channel]/route.ts`
- **Confluence Cloud** tạm gỡ khỏi danh sách provider trên `/connect` (Atlassian OAuth hiện đăng ký `channels: ["jira"]`).
- **Cần chạy `npm.cmd ci`** trên máy local để cài 3 package mới: `@libsql/client`, `react-markdown`, `remark-gfm`.
- **Biến môi trường mới cần bổ sung (trên `.env.local` và Railway/Vercel nếu dùng):**
  - `GEMINI_API_KEY` *(bắt buộc cho Life AI streaming, tạo tác vụ từ hộp thư, soạn lịch AI và soạn nháp email)*
  - `LIFE_INBOX_GEMINI_MODEL` *(mặc định `gemini-3.5-flash-lite`)*
  - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` *(chỉ bắt buộc nếu deploy lên Vercel; Railway vẫn dùng được SQLite Volume)*
  - `CRON_SECRET`, `LIFE_INBOX_JIRA_REPORTER_USER_ID` *(cho cron Jira Privacy trên Vercel)*
  - `LIFE_INBOX_MICROSOFT_PERSONAL_ONLY` *(tùy chọn)*

---

## `faecdb0` — 2026-12-03 00:32 · `Cao Đình Giáp`
**Commit:** `Switch public origin and A4 user guides to https://lifeinbox.gdev.id.vn`  
**Phạm vi:** 3 files changed
- Cập nhật URL healthcheck trong `.github/workflows/deploy-railway.yml` sang `https://lifeinbox.gdev.id.vn/api/health`.
- Xuất lại bộ tài liệu hướng dẫn 1 trang A4 (`docs/Life-inbox-Huong-dan-su-dung-A4.pdf` và `.docx`) gắn domain chính thức `https://lifeinbox.gdev.id.vn`.

---

## `9850995` — 2026-12-02 17:41 · `Cao Đình Giáp`
**Commit:** `Add GitHub Actions CI/CD auto-redeploy to Railway and 1-page A4 guides`  
**Phạm vi:** 5 files changed (`+99 / -10`)
- Thêm workflow `.github/workflows/deploy-railway.yml` (tự động chạy `lint` → `typecheck` → unit tests → `railway up` → kiểm tra `/api/health` khi push `main`).
- Bổ sung chi tiết **Tính năng Lên lịch thông minh** vào `docs/INTRODUCTION.md` và `INTRO.md`.
- Xuất bộ hướng dẫn sử dụng nhanh 1 trang A4 có ảnh màn hình thực tế + 7 mũi tên chú thích (`docs/Life-inbox-Huong-dan-su-dung-A4.pdf` & `.docx`).

---

## `591a230` — 2026-12-02 14:05 · `Cao Đình Giáp`
**Commit:** `Add Railway Dockerfile deployment config and product introduction doc`  
**Phạm vi:** 5 files changed (`+199 / -2`)
- Thêm `Dockerfile` (multi-stage Node 22-slim), `.dockerignore`, và `railway.toml` (healthcheck `/api/health`, gắn Volume SQLite `/app/.data`).
- Xuất tài liệu giới thiệu sản phẩm đầy đủ `docs/INTRODUCTION.md` kèm sơ đồ kiến trúc Mermaid và cập nhật link trong `README.md`.

---

## `82fdf44` — 2026-11-30 23:07 · `Cao Đình Giáp`
**Commit:** `Implement multi-channel connectors, Slack integration, logos, and setup docs`  
**Phạm vi:** 60 files changed (`+7,228 / -272`)
- Xây dựng kiến trúc `Connector` thống nhất (`src/lib/connectors/`), lược đồ SQLite (`connected_accounts`, `messages`, `sync_state`), mã hóa AES-256-GCM và cơ chế tự refresh token `< 60s`.
- Triển khai các connector cho Gmail, Outlook, Microsoft Teams, Slack, Jira Cloud, Confluence Cloud, Telegram, Zalo Bot, Messenger Page.
- Thêm bố cục `work-item`, thanh **Quyền AI** theo từng kênh, gợi ý Deadline 1 chiều từ Jira, logo SVG cho Jira & Confluence (`public/brands/jira.svg`, `confluence.svg`).
- Xuất bộ docs (`INTRO.md`, `docs/CHANNEL_INTEGRATION.md`, `docs/ENV_SETUP.md`, `docs/SETUP_GUIDELINE.md`, `.env.example`) và suite unit tests `tests/connectors.test.mjs`.

---

## `c78b8e4` — 2026-11-29 18:17 · `Chooynee5704`
**Commit:** `Add Life inbox hackathon project`  
**Phạm vi:** 64 files changed (`+9,368`)
- Khởi tạo dự án **Life inbox · Hackathon MoMo** trên Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS và `node:sqlite`.
- Xây dựng hệ thống đăng ký/đăng nhập (`scrypt` + session cookie `HttpOnly`), giao diện Hộp thư hợp nhất + Life AI, Không gian Tác vụ phát hiện trùng lịch, Thống kê nhịp tin nhắn và dữ liệu mẫu demo.
