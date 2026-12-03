# Life inbox — Trợ lý AI cá nhân hợp nhất mọi cuộc trò chuyện

> **“Mọi tin nhắn. Một câu trả lời.”**  
> Không gian làm việc tập trung giúp hợp nhất hộp thư từ **Gmail, Outlook, Slack, Jira Cloud, Confluence Cloud** (và Microsoft Teams tổ chức), kết hợp **Life AI (Gemini streaming)** để tóm tắt, tra cứu tài liệu có trích dẫn nguồn, tự trích xuất tác vụ và **soạn lịch làm việc 14 ngày**.
>
> - **Link sản phẩm trực tiếp (HTTPS):** https://lifeinbox.gdev.id.vn
> - **Tài liệu hướng dẫn sử dụng đầy đủ (6 bước theo flow):** [docs/USER_GUIDE.md](./docs/USER_GUIDE.md) · [PDF](./docs/Life-inbox-Huong-dan-su-dung.pdf) · [Word (.docx)](./docs/Life-inbox-Huong-dan-su-dung.docx)
> - **Tài liệu giới thiệu chi tiết:** [docs/INTRODUCTION.md](./docs/INTRODUCTION.md)

---

## 1. Bài toán (Problem Statement)

Trong công việc hằng ngày, thông tin bị phân tán trên quá nhiều nền tảng: **Gmail / Outlook** cho đối tác, **Slack / Microsoft Teams** cho trao đổi nội bộ, và **Jira / Confluence** cho đầu việc & tài liệu dự án.

Sự phân mảnh này dẫn đến 4 vấn đề lớn:
1. **Đứt mạch tập trung (Context Switching):** Liên tục chuyển qua lại giữa nhiều ứng dụng chỉ để kiểm tra tin gấp.
2. **Bỏ sót công việc & trùng lịch hẹn:** Deadline từ Jira, yêu cầu qua Email và lịch hẹn từ chat nằm rời rạc, dễ quên hoặc nhận trùng giờ.
3. **Khó tra cứu lại ngữ cảnh & tài liệu:** Phải tìm thủ công từng kênh để biết *“Ai hẹn mấy giờ?”* hay *“Tài liệu quy trình nằm ở trang nào?”*.
4. **Thiếu kiểm soát quyền riêng tư khi dùng AI:** Không thể chọn kênh nào được phép gửi nội dung cho AI đọc, đồng thời sợ công cụ tự động gửi tin nhắn ngoài ý muốn.

---

## 2. Giải pháp & Tính năng nổi bật

### 2.1. Kết nối OAuth 2.0 chỉ đọc — Một lần cấp quyền cho cả Jira & Confluence
- Hỗ trợ OAuth 2.0 chính thức cho **Gmail**, **Outlook**, **Slack**, **Jira & Confluence Cloud** (dùng chung Atlassian OAuth 2.0 3LO, tự động xoay vòng refresh token đồng bộ giữa Jira ↔ Confluence) và **Microsoft Teams** (cho tài khoản tổ chức).
- Mọi token đều được mã hóa **AES-256-GCM** gắn AAD; kết nối hoàn toàn **chỉ đọc (Read-only)**.

![Màn hình kết nối kênh](./docs/images/01-connect-channels.png)

### 2.2. Hộp thư hợp nhất & Trợ lý Life AI (Gemini Streaming + Confluence CQL)
- **3 bố cục hiển thị tự nhiên:** `email` (có **Soạn bản nháp trả lời AI**), `chat`, và `work-item` (Jira/Confluence).
- **Quyền AI theo từng kênh:** Bật/tắt quyền đọc của Gemini/OpenAI cho từng ứng dụng ngay trên thanh hộp thư.
- **Trích dẫn nguồn trực quan:** Câu trả lời Markdown của Life AI đi kèm thẻ **Tin nhắn liên quan** (bấm để tự cuộn & highlight đúng tin gốc) và thẻ **Tài liệu Confluence liên quan** (truy vấn CQL theo yêu cầu khi hỏi về tài liệu).

![Hộp thư hợp nhất và Life AI](./docs/images/02-inbox-life-ai.png)

### 2.3. Tác vụ thông minh, Trích xuất từ hộp thư & Soạn lịch AI 14 ngày
- **Tạo tác vụ từ hộp thư:** Life AI tự quét các tin nhắn mới trong những kênh được cấp quyền AI để trích xuất công việc và lịch hẹn kèm thời lượng ước tính.
- **Soạn lịch AI 14 ngày (`UTC+7`):** Chọn khung giờ làm việc hằng ngày (ví dụ `08:00–18:00`), AI ưu tiên thứ tự và xếp lịch vào các khoảng trống quanh lịch hẹn cố định.
- **Phát hiện trùng lịch & Gợi ý Jira 1 chiều:** Tự cảnh báo **Trùng lịch** khi 2 lịch hẹn cách nhau `< 30 phút`, cảnh báo **Sắp đến hạn (≤ 24h) / Quá hạn**, gợi ý Deadline 1 chiều từ Jira và hỗ trợ duyệt **Bản nháp phản hồi** (Human-in-the-loop).

![Quản lý tác vụ và phát hiện trùng lịch](./docs/images/03-tasks-smart-schedule.png)

![Soạn lịch AI 14 ngày](./docs/images/04-ai-schedule-planner.png)

---

## 3. Công nghệ & Kiến trúc (Tech Stack)

| Thành phần | Công nghệ sử dụng |
|---|---|
| **Frontend & Framework** | Next.js 16 (App Router + Turbopack), React 19, TypeScript, Lucide Icons, `react-markdown`, `remark-gfm` |
| **Cơ sở dữ liệu & Bảo mật** | Dual DB: `node:sqlite` (local / Railway Volume) & Turso `@libsql/client`; `scrypt`, AES-256-GCM + AAD, session cookie `HttpOnly` |
| **Tích hợp OAuth 2.0** | Google Gmail API, Microsoft Graph (Outlook & Teams), Slack Web API, Atlassian OAuth 2.0 3LO (Jira Cloud & Confluence Cloud) |
| **AI Engine** | Google Gemini API (NDJSON streaming, trích xuất tác vụ, soạn lịch 14 ngày, soạn nháp email) + OpenAI Responses API + bộ tra cứu cục bộ |
| **Triển khai Production** | Docker (`node:22-slim`) trên Railway + Persistent Volume (`/app/.data`) + HTTPS custom domain `https://lifeinbox.gdev.id.vn` + GitHub Actions CI/CD |

---

## 4. Luồng sử dụng nhanh trong 4 bước

1. **Đăng ký / Đăng nhập:** Truy cập https://lifeinbox.gdev.id.vn (`/register` hoặc `/login`).
2. **Kết nối kênh (`/connect`):** Cấp quyền chỉ đọc cho Gmail, Outlook, Slack, Jira & Confluence Cloud.
3. **Bật Quyền AI & Hỏi Life AI (`/`):** Mở **Quyền AI** chọn kênh cho phép, lọc tin đa kênh, nhấn `Ctrl + K` tìm nhanh hoặc hỏi Life AI (có trích dẫn nguồn & tra Confluence).
4. **Quản lý Tác vụ & Soạn lịch (`Tác vụ`):** Bấm **Tạo tác vụ từ hộp thư**, xác nhận **Gợi ý từ Jira**, mở **Soạn lịch** xếp khung giờ làm việc 14 ngày tới và duyệt bản nháp phản hồi.
