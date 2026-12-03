# Life inbox · Hackathon MoMo

> **“Mọi tin nhắn. Một câu trả lời.”**  
> **Life inbox** là trợ lý không gian làm việc cá nhân hợp nhất tin nhắn, đầu việc và tài liệu từ **Gmail, Outlook, Microsoft Teams, Slack, Jira Cloud và Confluence Cloud** vào một hộp thư duy nhất, kết hợp **Life AI (Gemini streaming / OpenAI)** trích dẫn nguồn gốc, **trích xuất tác vụ tự động**, **soạn lịch AI 14 ngày** và **soạn nháp email** theo nguyên tắc **chỉ đọc (Read-only) & Human-in-the-loop**.

- **Bản chạy trực tiếp (Live HTTPS):** https://lifeinbox.gdev.id.vn
- **Video Demo (Full HD · Lồng tiếng Tiếng Việt + Phụ đề):** [docs/Life-inbox-Demo.mp4](./docs/Life-inbox-Demo.mp4) · [Phụ đề (.srt)](./docs/Life-inbox-Demo.srt)
- **Hướng dẫn sử dụng (1 trang A4 · 8 bước):** [docs/USER_GUIDE.md](./docs/USER_GUIDE.md) · [PDF](./docs/Life-inbox-Huong-dan-su-dung.pdf) · [Word (.docx)](./docs/Life-inbox-Huong-dan-su-dung.docx)
- **Giới thiệu sản phẩm chi tiết:** [docs/INTRODUCTION.md](./docs/INTRODUCTION.md) · [INTRO.md](./INTRO.md)

---

## 1. Cách cài đặt & chạy dự án (How to Run)

### 1.1. Yêu cầu môi trường
- **Node.js `22.13` trở lên** (bắt buộc để sử dụng `node:sqlite` tích hợp sẵn).
- **npm** (đi kèm Node.js) hoặc **Docker** (nếu chạy bằng container).

### 1.2. Chạy ở môi trường Local
1. **Cài đặt thư viện:**
   ```powershell
   # Windows PowerShell
   npm.cmd ci

   # macOS / Linux
   npm ci
   ```
2. **Tạo file biến môi trường `.env.local`:**
   Sao chép từ mẫu [`.env.example`](./.env.example) sang `.env.local` và điền các khóa cần thiết:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   - Sinh khóa mã hóa token OAuth `LIFE_INBOX_OAUTH_KEY` (32-byte base64 cho AES-256-GCM):
     ```powershell
     node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
     ```
   - Cấu hình tối thiểu để chạy đầy đủ:
     - `LIFE_INBOX_PUBLIC_ORIGIN=http://localhost:3000`
     - `LIFE_INBOX_OAUTH_KEY=<chuỗi-base64-vừa-sinh>`
     - `GEMINI_API_KEY=<Google-Gemini-API-Key>` *(hoặc `OPENAI_API_KEY` dự phòng)*
     - Các cặp `CLIENT_ID` / `CLIENT_SECRET` cho từng kênh muốn kết nối (xem bảng OAuth bên dưới và hướng dẫn chi tiết tại [docs/ENV_SETUP.md](./docs/ENV_SETUP.md) & [docs/SETUP_GUIDELINE.md](./docs/SETUP_GUIDELINE.md)).
3. **Khởi chạy máy chủ phát triển:**
   ```powershell
   # Windows PowerShell
   npm.cmd run dev

   # macOS / Linux
   npm run dev
   ```
4. Mở trình duyệt tại **http://localhost:3000**.

> Token OAuth mã hóa và tin nhắn đồng bộ mặc định lưu tại `.data/life-inbox.sqlite` (có thể tùy chỉnh đường dẫn qua `LIFE_INBOX_DB`, hoặc chuyển sang Turso cloud bằng `TURSO_DATABASE_URL` và `TURSO_AUTH_TOKEN`).

### 1.3. Chạy Production bằng Docker
```bash
docker build -t life-inbox .
docker run --rm -p 3000:3000 --env-file .env.local -v life_inbox_data:/app/.data life-inbox
```
- Endpoint kiểm tra tình trạng tiến trình: `GET /api/health`.

### 1.4. Kiểm tra mã nguồn & Chạy kiểm thử (Lint, Typecheck, Build, Tests)
```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
node --test tests/*.test.mjs
```
Bộ kiểm thử tự động trong thư mục `tests/` gồm:
- `tests/connectors.test.mjs` — kiểm thử lớp connector, làm sạch HTML email & chuẩn hóa dữ liệu kênh.
- `tests/inbox-assistant.test.mjs` — kiểm thử trợ lý Life AI & đóng gói ngữ cảnh hộp thư.
- `tests/task-schedule.test.mjs` — kiểm thử thuật toán phát hiện trùng lịch & xếp lịch 14 ngày (UTC+7).

### 1.5. Cấu hình kết nối OAuth 2.0 (Chỉ đọc)

| Kênh (Provider) | Phạm vi quyền đọc (Scopes) | Callback URI tại `LIFE_INBOX_PUBLIC_ORIGIN` |
|---|---|---|
| **Gmail** | `gmail.readonly` *(App ở chế độ Testing cần thêm email vào Test users)* | `/api/oauth/gmail/callback` |
| **Outlook** | `Mail.Read`, `User.Read`, `offline_access` *(hỗ trợ tài khoản cá nhân & tổ chức)* | `/api/oauth/outlook/callback` |
| **Microsoft Teams** | `Chat.Read`, `User.Read`, `offline_access` *(tài khoản công ty/trường học; tự ẩn nếu đặt `LIFE_INBOX_MICROSOFT_PERSONAL_ONLY=1`)* | `/api/oauth/teams/callback` |
| **Slack** | User Token Scopes (`channels/groups/im/mpim:read` & `:history`, `users:read`; HTTP localhost bật PKCE) | `/api/oauth/slack/callback` |
| **Jira & Confluence Cloud** | `offline_access`, `read:jira-work`, `read:jira-user`, `read:confluence-content.all`, `search:confluence`, `read:confluence-user` *(1 lần cấp quyền cho cả 2 kênh)* | `/api/oauth/atlassian/callback` |

*(Ghi chú Production: có thể đặt `CRON_SECRET` và tùy chọn `LIFE_INBOX_JIRA_REPORTER_USER_ID` để chạy cron `/api/cron/jira-privacy` báo cáo tuân thủ quyền riêng tư Atlassian hằng ngày.)*

### 1.6. Luồng trải nghiệm nhanh trên ứng dụng
1. Truy cập `/register` tạo tài khoản mới (mật khẩu ≥ 8 ký tự), sau đó chọn các kênh muốn kết nối ở `/connect`.
2. Vào **Hộp thư (`/`)**, xem **Tóm tắt hôm nay**, lọc theo ứng dụng hoặc nhấn `Ctrl + K` / `Cmd + K` để tìm nhanh.
3. Bấm **Quyền AI** để chọn kênh cho phép Life AI đọc; đặt câu hỏi ở khung **Life AI** bên phải (nhận câu trả lời Markdown streaming kèm thẻ trích dẫn nhảy tới tin gốc & tài liệu Confluence).
4. Mở thư Gmail/Outlook và bấm **Soạn nháp với AI** để Gemini gợi ý câu trả lời *(người dùng tự chỉnh sửa & sao chép, không tự gửi)*.
5. Chuyển sang **Tác vụ**, bấm **Tạo tác vụ từ hộp thư**, xác nhận **Gợi ý từ Jira** (1 chiều), bấm **Soạn lịch** xếp khung giờ làm việc 14 ngày (UTC+7) rồi bấm **Áp dụng lịch**.
6. Theo dõi phân bổ tin nhắn đa kênh trong **Thống kê** và quản lý/ngắt kết nối tại **Kênh**.

---

## 2. Công nghệ sử dụng (Tech Stack)

| Lớp hệ thống | Công nghệ & Chi tiết |
|---|---|
| **Frontend & App Framework** | **Next.js 16** (App Router, Server Actions, Turbopack), **React 19**, **TypeScript 5**, **Tailwind CSS 3**, **Lucide Icons**, `react-markdown`, `remark-gfm`, song ngữ Việt / Anh (i18n) |
| **Backend & Đồng bộ kênh** | Next.js Route Handlers (Node.js 22), kiến trúc Unified Connector cô lập lỗi qua `Promise.allSettled`, đồng bộ tăng dần theo `sync_state`, hiển thị Email HTML an toàn qua `iframe` sandbox chống XSS |
| **Cơ sở dữ liệu** | Dual Database: **`node:sqlite`** tích hợp sẵn của Node.js (local / Docker / Railway Volume) & **Turso (`@libsql/client`)** cho môi trường serverless |
| **Xác thực & Bảo mật** | Băm mật khẩu `scrypt` (`node:crypto`), phiên làm việc cookie `HttpOnly` + chống brute-force đăng nhập; mã hóa toàn bộ OAuth access/refresh token bằng **AES-256-GCM** gắn AAD riêng theo tài khoản & kênh; tự động xoay vòng refresh token đồng bộ giữa Jira ↔ Confluence |
| **Tích hợp API chính thức** | Google Gmail API, Microsoft Graph API (Outlook & Teams), Slack Web API, Atlassian OAuth 2.0 3LO (Jira Cloud REST API, Confluence Cloud CQL Search & Jira Privacy Reporting) |
| **Trợ lý AI (Life AI)** | **Google Gemini API** (NDJSON streaming Markdown, trích xuất tác vụ theo JSON Schema, soạn lịch 14 ngày, soạn nháp email) + **OpenAI Responses API** (dự phòng) + bộ tra cứu từ khóa cục bộ khi không có API key |
| **Triển khai & CI/CD** | **Docker** (`node:22-slim` multi-stage), **Railway** + Persistent Volume (`/app/.data`), Custom HTTPS Domain (`lifeinbox.gdev.id.vn`), **GitHub Actions** Auto-Redeploy (hỗ trợ cả Vercel) |

---

## 3. Danh sách Tài sản có sẵn (Pre-existing Assets)

| Nhóm tài sản | Vị trí / Tên tài sản | Nguồn gốc & Mục đích sử dụng |
|---|---|---|
| **Biểu tượng thương hiệu nền tảng tích hợp** | `public/brands/gmail.svg`, `outlook.svg`, `teams.svg`, `slack.svg`, `jira.svg`, `confluence.svg` *(và các icon dự phòng: `discord.svg`, `messenger.png`, `telegram.svg`, `whatsapp.svg`, `zalo.png`)* | Biểu tượng nhận diện thương hiệu thuộc bản quyền của Google, Microsoft, Slack, Atlassian, Discord, Meta, Telegram, Zalo — chỉ sử dụng để nhận diện kênh OAuth trong giao diện người dùng. |
| **Đồ họa nền & nhận diện sản phẩm** | `public/life-inbox-liquid-keyframes.webp`, `public/life-inbox-login-ribbon.webp`, `public/life-inbox-ribbon-mask.svg`, `public/life-inbox-signal.webp`, `public/mach-signal.webp` | Tài sản đồ họa trang trí dùng cho màn hình Đăng nhập/Đăng ký, trang Kết nối kênh và banner đầu ngày. |
| **Bộ chữ (Typography)** | `@fontsource/be-vietnam-pro` (Be Vietnam Pro) | Google Fonts / Fontsource (giấy phép **OFL-1.1**), đảm bảo hiển thị sắc nét đầy đủ dấu tiếng Việt và tiếng Anh. |
| **Bộ biểu tượng giao diện (UI Icons)** | `lucide-react` | Bộ icon vector mã nguồn mở **Lucide** (giấy phép **ISC**), dùng xuyên suốt thanh điều hướng, nút thao tác và cảnh báo. |
| **Ảnh minh họa & Video hướng dẫn** | `docs/images/*`, `docs/images/guide/*`, `docs/Life-inbox-Demo.mp4` | Ảnh chụp và video quay trực tiếp từ giao diện chạy thật của sản phẩm để phục vụ tài liệu giới thiệu và hướng dẫn sử dụng. |
| **Dịch vụ & API nền tảng bên ngoài** | Google Cloud (Gmail API), Microsoft Entra / Graph API, Slack API, Atlassian Developer Cloud (Jira & Confluence), Google Gemini API, OpenAI API | Các nền tảng OAuth 2.0 và AI chính thức được kết nối qua API chuẩn ở chế độ chỉ đọc. |

---

## 4. Danh sách Thư viện mã nguồn mở đã sử dụng (Open-Source Libraries)

### 4.1. Thư viện chạy sản phẩm (Production Dependencies)

| Thư viện | Phiên bản | Giấy phép (License) | Mục đích sử dụng trong dự án |
|---|---:|---|---|
| [`next`](https://nextjs.org/) | `16.4.6` | MIT | Framework full-stack React (App Router, Route Handlers, Server Actions, SSR/Turbopack). |
| [`react`](https://react.dev/) | `19.3.0` | MIT | Thư viện xây dựng giao diện người dùng tương tác. |
| [`react-dom`](https://react.dev/) | `19.3.0` | MIT | Render ứng dụng React trên trình duyệt và server. |
| [`@libsql/client`](https://github.com/tursodatabase/libsql-client-ts) | `0.18.0` | MIT | Trình kết nối cơ sở dữ liệu Turso / libSQL cho môi trường triển khai cloud. |
| [`lucide-react`](https://lucide.dev/) | `1.84.0` | ISC | Bộ biểu tượng SVG nhẹ, đồng nhất cho toàn bộ giao diện ứng dụng. |
| [`react-markdown`](https://github.com/remarkjs/react-markdown) | `10.1.0` | MIT | Hiển thị câu trả lời Markdown thời gian thực của trợ lý Life AI an toàn (chống HTML độc hại). |
| [`remark-gfm`](https://github.com/remarkjs/remark-gfm) | `4.0.1` | MIT | Hỗ trợ cú pháp GitHub Flavored Markdown (bảng, danh sách công việc, gạch ngang) cho phản hồi AI. |
| [`@fontsource/be-vietnam-pro`](https://fontsource.org/fonts/be-vietnam-pro) | `5.3.0` | OFL-1.1 | Đóng gói cục bộ phông chữ Be Vietnam Pro hỗ trợ tiếng Việt đầy đủ, không phụ thuộc CDN ngoài. |

> **Module chuẩn tích hợp sẵn của Node.js 22 (MIT):** Dự án tận dụng trực tiếp `node:sqlite` (lưu trữ SQLite nội bộ không cần native build) và `node:crypto` (băm `scrypt`, mã hóa `AES-256-GCM`, sinh `PKCE` / `state`).

### 4.2. Thư viện phát triển & kiểm tra chất lượng (DevDependencies)

| Thư viện | Phiên bản | Giấy phép (License) | Mục đích sử dụng |
|---|---:|---|---|
| [`typescript`](https://www.typescriptlang.org/) | `5.9.3` | Apache-2.0 | Kiểm tra kiểu tĩnh toàn bộ mã nguồn frontend & backend. |
| [`tailwindcss`](https://tailwindcss.com/) | `3.4.19` | MIT | Utility-first CSS framework cho hệ thống giao diện responsive. |
| [`postcss`](https://postcss.org/) | `8.5.23` | MIT | Trình xử lý biên dịch CSS đi kèm Tailwind CSS. |
| [`eslint`](https://eslint.org/) | `9.39.5` | MIT | Phân tích tĩnh, phát hiện lỗi và giữ chuẩn mã nguồn. |
| [`eslint-config-next`](https://nextjs.org/docs/app/api-reference/config/eslint) | `16.4.6` | MIT | Bộ quy tắc ESLint chính thức dành cho Next.js & React. |
| `@types/node`, `@types/react`, `@types/react-dom` | `22.20.7` / `19.3.3` / `19.3.0` | MIT | Định nghĩa kiểu TypeScript cho Node.js và React 19. |

---

## 5. Danh sách Công cụ AI đã sử dụng (AI Tools & Models Disclosure)

Để đảm bảo minh bạch tuyệt đối theo quy chế dự thi, dự án phân tách rõ 2 nhóm công cụ AI:

### 5.1. Mô hình AI tích hợp trực tiếp trong sản phẩm (Runtime AI)
- **Google Gemini API** *(mô hình mặc định `gemini-3.5-flash-lite`, tùy chỉnh qua `LIFE_INBOX_GEMINI_MODEL`)*:
  - Phản hồi hỏi đáp hộp thư **Life AI** dạng streaming Markdown thời gian thực, có trích dẫn nguồn tin nhắn và tài liệu Confluence (CQL).
  - Trích xuất tác vụ & lịch hẹn tự động từ hộp thư theo **JSON Schema** chặt chẽ (`POST /api/tasks/from-inbox`).
  - Phân tích độ ưu tiên, ước lượng thời lượng và **soạn lịch làm việc 14 ngày** quanh các cuộc hẹn cố định (`POST /api/tasks/schedule`).
  - **Soạn nháp phản hồi email** cho Gmail/Outlook theo nguyên tắc Human-in-the-loop (`POST /api/messages/draft`).
- **OpenAI Responses API** *(mô hình mặc định `gpt-4.1-mini`, tùy chỉnh qua `LIFE_INBOX_AI_MODEL`)*:
  - Dùng làm nhà cung cấp AI dự phòng cho **Life AI** khi môi trường chưa cấu hình `GEMINI_API_KEY`.
- *(Khi không cấu hình cả hai API key, hệ thống vẫn hoạt động an toàn bằng bộ tra cứu từ khóa cục bộ không gọi dịch vụ AI ngoài.)*

### 5.2. Công cụ AI hỗ trợ phát triển, tài liệu & dựng video demo (Development & Media AI)
- **Trợ lý lập trình AI (Google Antigravity / Gemini, Claude Code, Codex):** Hỗ trợ thiết kế kiến trúc connector đa kênh, viết & tối ưu mã nguồn TypeScript/Next.js, viết unit tests, rà soát bảo mật OAuth/XSS, thiết kế giao diện và biên soạn tài liệu kỹ thuật / hướng dẫn sử dụng.
- **Microsoft Edge Neural TTS (`edge-tts` — giọng `vi-VN-HoaiMyNeural`):** Dùng để tạo giọng lồng tiếng thuyết minh tiếng Việt cho video demo sản phẩm (`docs/Life-inbox-Demo.mp4`).
- *(Công cụ mã nguồn mở hỗ trợ quay & đóng gói video/tài liệu ngoài runtime: **Playwright**, **FFmpeg**, **Pillow**).*

---

## 6. Tài liệu liên quan

- [docs/INTRODUCTION.md](./docs/INTRODUCTION.md) & [INTRO.md](./INTRO.md) — Bài toán, giải pháp, kiến trúc tổng quan & roadmap.
- [docs/USER_GUIDE.md](./docs/USER_GUIDE.md) ([PDF 1 trang A4](./docs/Life-inbox-Huong-dan-su-dung.pdf) · [Word](./docs/Life-inbox-Huong-dan-su-dung.docx)) — Hướng dẫn sử dụng nhanh 8 bước cho người dùng.
- [docs/Life-inbox-Demo.mp4](./docs/Life-inbox-Demo.mp4) & [docs/Life-inbox-Demo.srt](./docs/Life-inbox-Demo.srt) — Video demo Full HD lồng tiếng Tiếng Việt kèm phụ đề.
- [docs/CHANNEL_INTEGRATION.md](./docs/CHANNEL_INTEGRATION.md) — Chi tiết kiến trúc connector, lược đồ SQLite/Turso và API routes.
- [docs/SETUP_GUIDELINE.md](./docs/SETUP_GUIDELINE.md) & [docs/ENV_SETUP.md](./docs/ENV_SETUP.md) — Hướng dẫn đăng ký OAuth trên từng nền tảng và thiết lập `.env.local`.
- [CHANGELOG.md](./CHANGELOG.md) — Lịch sử thay đổi theo từng đợt nâng cấp.
