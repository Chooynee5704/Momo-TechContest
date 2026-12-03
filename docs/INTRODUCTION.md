# Life inbox — Giới thiệu sản phẩm & Hướng dẫn sử dụng (Introduction & User Guide)

> **“Mọi tin nhắn. Một câu trả lời.”**  
> **Life inbox** là trợ lý không gian làm việc cá nhân hợp nhất tin nhắn, đầu việc và tài liệu từ các nền tảng giao tiếp chính thức vào **một hộp thư duy nhất**, kết hợp **Life AI (Gemini streaming / OpenAI)** trích dẫn nguồn gốc, **soạn lịch AI 14 ngày** và quản lý tác vụ theo nguyên tắc **Human-in-the-loop**.
>
> - **Trải nghiệm trực tiếp (Live HTTPS):** https://lifeinbox.gdev.id.vn
> - **Bản hướng dẫn nhanh 1 trang A4:** [PDF (1 trang A4)](./Life-inbox-Huong-dan-su-dung-A4.pdf) · [Word (.docx)](./Life-inbox-Huong-dan-su-dung-A4.docx)

---

## 1. Bối cảnh & Bài toán (Problem Statement)

Người đi làm và nhóm dự án hiện đại phải xử lý thông tin phân tán trên nhiều ứng dụng cùng lúc: **Gmail / Outlook** cho đối tác, **Slack / Microsoft Teams** cho công việc nội bộ, và **Jira Cloud / Confluence Cloud** cho đầu việc & tài liệu.

Sự phân mảnh này tạo ra 4 điểm nghẽn nghiêm trọng:
1. **Đứt mạch tập trung (Context Switching):** Liên tục chuyển qua lại giữa 5–6 ứng dụng chỉ để kiểm tra xem có việc gì gấp không.
2. **Bỏ sót thông tin & trùng lịch hẹn:** Deadline từ Jira, yêu cầu qua Email và lịch hẹn trên Slack/Teams nằm rời rạc, rất dễ quên xử lý hoặc nhận trùng khung giờ.
3. **Mất thời gian tra cứu ngữ cảnh:** Khi cần nhớ lại *“Linh hẹn mấy giờ?”*, *“Issue này đang kẹt ở đâu?”* hay *“Tài liệu quy trình bàn giao nằm ở trang Confluence nào?”*, người dùng phải tự tìm thủ công trên từng nền tảng.
4. **Rủi ro quyền riêng tư & bảo mật tài khoản:** Nhiều công cụ gom tin nhắn đẩy toàn bộ dữ liệu nhạy cảm lên AI mà không có cơ chế kiểm soát theo từng kênh, hoặc dùng thư viện giả lập web không chính thức dễ gây khóa tài khoản.

---

## 2. Giải pháp & Triết lý thiết kế (Solution)

**Life inbox** giải quyết bài toán trên bằng một **Unified Inbox + AI Workspace** xây dựng trên 3 trụ cột cốt lõi:

### 2.1. Chỉ kết nối qua OAuth 2.0 chính thức (Official API Only)
Life inbox kết nối trực tiếp các nền tảng qua OAuth 2.0 chuẩn, chia làm 2 nhóm rõ ràng ngay trên màn hình `/connect`:
- **Email:** **Gmail** (Google OAuth 2.0 + PKCE), **Outlook** (Microsoft Entra `Mail.Read` cho cả tài khoản cá nhân lẫn tổ chức), và **Microsoft Teams** (`Chat.Read`, tự động hiển thị khi dùng ứng dụng Microsoft tổ chức/trường học).
- **Công việc:** **Slack** (OAuth v2 user token / PKCE) và **Jira & Confluence Cloud** (Atlassian OAuth 2.0 3LO — một lần cấp quyền duy nhất kết nối cả Jira lẫn Confluence nếu site hỗ trợ, chỉ đọc nội dung người dùng có quyền xem).

![Màn hình kết nối kênh trên Life inbox](./images/01-connect-channels.png)

### 2.2. Lấy con người làm trung tâm (Human-in-the-loop & Read-only)
- Toàn bộ kết nối hoạt động ở chế độ **chỉ đọc (Read-only)**.
- Life inbox hỗ trợ **trích xuất tác vụ từ hộp thư bằng AI**, **gợi ý Deadline một chiều từ Jira**, **soạn bản nháp trả lời Email bằng AI** và **soạn lịch làm việc 14 ngày**, nhưng mọi hành động đều cần người dùng xem lại và bấm xác nhận — **không tự gửi tin nhắn** và **không ghi ngược trạng thái** về ứng dụng gốc.

### 2.3. AI trích dẫn nguồn & Quyền AI theo từng kênh (Source-grounded AI)
- Nút **Quyền AI** ngay trên hộp thư cho phép người dùng **bật/tắt quyền đọc của Gemini/OpenAI theo từng kênh** (mặc định tắt để bảo vệ quyền riêng tư; người dùng chủ động bật kênh muốn cho AI đọc).
- Mọi câu trả lời của **Life AI** (streaming Markdown mượt mà) đều đính kèm **thẻ trích dẫn tin nhắn gốc** (bấm vào tự cuộn & đánh dấu đúng dòng tin nhắn bên cạnh) và **thẻ trích dẫn tài liệu Confluence** (mở thẳng trang gốc).

---

## 3. Hướng dẫn sử dụng giao diện mới (User Guide)

### Bước 1: Đăng ký / Đăng nhập & Kết nối kênh
1. Mở https://lifeinbox.gdev.id.vn → vào `/register` nhập tên, email và mật khẩu (tối thiểu 8 ký tự) hoặc đăng nhập tại `/login`.
2. Tại `/connect`, chọn từng kênh để cấp quyền chỉ đọc:
   - **Gmail / Outlook / Slack:** Đăng nhập tài khoản của bạn và bấm cho phép quyền đọc.
   - **Jira & Confluence Cloud:** Bấm **Tiếp tục đến Atlassian**, chọn site `*.atlassian.net` và chấp nhận quyền đọc Jira + Confluence. Life inbox sẽ tự động kết nối cả Jira Cloud và Confluence Cloud (nếu site có bật) trong cùng một lần cấp quyền.
3. Bấm **Vào hộp thư** để mở không gian làm việc.

---

### Bước 2: Hộp thư hợp nhất & Trợ lý Life AI (Màn hình chính)

![Hộp thư hợp nhất và Trợ lý Life AI có chú thích](./images/02-inbox-life-ai.png)

- **① Điều hướng & Tìm kiếm (`Ctrl + K` / `Cmd + K`):** Thanh bên trái chuyển nhanh giữa *Hộp thư*, *Thống kê*, *Tác vụ*, *Kênh*, xem *Thông báo* chưa đọc và mở hộp thoại tìm nhanh mọi tin nhắn/tác vụ.
- **② Quyền AI theo kênh & Làm mới:**
  - Bấm **Làm mới** để đồng bộ ngay tin mới từ các kênh đã kết nối.
  - Bấm **Quyền AI** để bật/tắt quyền gửi nội dung sang Gemini hoặc OpenAI cho từng ứng dụng (Gmail, Slack, Jira Cloud, Confluence Cloud…).
- **③ Bộ lọc đa kênh & 3 bố cục gốc:** Lọc theo *Tất cả / Chưa đọc / Đã đọc*, tìm kiếm theo từ khóa và lọc theo từng ứng dụng. Khi mở chi tiết:
  - `email` (Gmail, Outlook): hiển thị đầy đủ nội dung thư kèm khung **Soạn bản nháp trả lời bằng AI** (có thể nhập ý chính để AI viết lại, chỉnh sửa và sao chép).
  - `chat` (Slack, Teams): hiển thị luồng hội thoại hai chiều, tự làm sạch cú pháp HTML/mrkdwn.
  - `work-item` (Jira Cloud, Confluence Cloud): hiển thị mã issue/space, trạng thái, độ ưu tiên, hạn hoàn thành (`duedate`), danh sách bình luận (giải mã ADF) và nút tạo tác vụ nhanh.
- **④ Trợ lý Life AI (Gemini streaming) & Tra cứu Confluence:**
  - Đặt câu hỏi tiếng Việt tự nhiên (ví dụ: *“Tóm tắt hộp thư hôm nay”*, *“Tìm tài liệu quy trình bàn giao Confluence và lịch hẹn với Linh?”*).
  - Khi người dùng hỏi về tài liệu/quy trình và đã bật quyền AI cho Confluence, Life AI tự động truy vấn **Confluence CQL** (top 3 trang phù hợp nhất) để tổng hợp câu trả lời Markdown kèm thẻ mở trực tiếp trang tài liệu.
  - Bấm vào thẻ trong mục **Tin nhắn liên quan** để hộp thư bên trái tự động cuộn và làm nổi bật đúng tin nhắn gốc.

---

### Bước 3: Trích xuất tác vụ AI, Soạn lịch 14 ngày & Phát hiện trùng lịch

![Quản lý Tác vụ, Gợi ý Jira và Phát hiện trùng lịch](./images/03-tasks-smart-schedule.png)

- **⑤ Cảnh báo Trùng lịch & Quá hạn (UTC+7):**
  - Tự động phát hiện **Trùng lịch** khi hai lịch hẹn (`appointment`) xuyên kênh cách nhau dưới 30 phút (ví dụ 16:30 và 16:45 cùng ngày).
  - Tự động gắn cảnh báo **Sắp đến hạn** (≤ 24 giờ) hoặc **Quá hạn** cho các `deadline`, đẩy lên đầu danh sách và hiển thị bộ đếm ngay trên tab **Tác vụ**.
- **⑥ Bộ công cụ AI mới trên thanh Tác vụ:**
  - **Tạo tác vụ từ hộp thư:** Life AI (Gemini) đọc các tin nhắn chưa quét từ những kênh đã bật *Quyền AI*, tự động trích xuất công việc cần làm & lịch hẹn kèm ước lượng thời lượng (`15–180 phút`) mà không bịa ngày/giờ.
  - **Soạn lịch:** Mở bộ lập lịch thông minh 14 ngày tới — chọn khung giờ làm việc hằng ngày (mặc định `08:00–18:00`, giờ Việt Nam), để Life AI phân tích độ ưu tiên & thời lượng rồi đề xuất khung giờ làm việc vào các khoảng trống quanh lịch hẹn cố định.
  - **+ Thêm tác vụ:** Tạo thủ công *Hạn hoàn thành* hoặc *Lịch hẹn* theo giờ Việt Nam (UTC+7).
- **⑦ Tin nhắn nguồn, Gợi ý Jira 1 chiều & Duyệt bản nháp:**
  - Khung **Gợi ý từ Jira** phía trên tự đề xuất tạo Deadline từ `duedate` của issue được giao hoặc đánh dấu hoàn thành khi issue chuyển `Done` (đồng bộ một chiều, không ghi ngược về Jira).
  - Chi tiết tác vụ đính kèm trực tiếp **Tin nhắn nguồn** và khung **Bản nháp phản hồi** để người dùng xem lại, chỉnh sửa và bấm **Duyệt và hoàn thành**.

![Hộp thoại Soạn lịch AI 14 ngày](./images/04-ai-schedule-planner.png)

---

### Bước 4: Thống kê, Quản lý Kênh & Trang minh bạch
- **Thống kê (`Nhịp tin nhắn`):** Xem tổng số tin nhắn đã đồng bộ, biểu đồ phân bổ theo ứng dụng, lọc tin chưa đọc và soạn bản nháp email trực tiếp.
- **Kênh (`/connect` & tab `Kênh`):** Xem trạng thái kết nối từng kênh, cảnh báo **Cần kết nối lại** nếu OAuth token hết hạn, hoặc ngắt kết nối (xóa sạch token và tin nhắn đồng bộ của kênh đó).
- **Minh bạch sản phẩm:** Truy cập `/about` (giới thiệu tính năng) và `/privacy` (chính sách dữ liệu, cơ chế chỉ đọc và báo cáo quyền riêng tư Atlassian).

---

## 4. Kiến trúc tổng quan (System Architecture)

```mermaid
flowchart LR
    subgraph Sources["Kênh OAuth 2.0 Chính Thức"]
        G["Gmail / Outlook / Teams\n(OAuth 2.0 + PKCE)"]
        S["Slack Workspace\n(OAuth v2 / PKCE)"]
        A["Atlassian Cloud\nJira + Confluence (OAuth 3LO)"]
    end

    subgraph Core["Life inbox Server (Next.js 16 + Node.js)"]
        C["Unified Connector Layer\n(syncUserChannels · Promise.allSettled)"]
        SEC["Security & Token Manager\n(AES-256-GCM · Auto-refresh & Rotation Sync)"]
        DB[("SQLite (node:sqlite) / Turso (libSQL)\nconnected_accounts · messages · sync_state")]
        AI["Life AI Engine (Gemini / OpenAI)\nStream Chat · Task Extract · 14-day Schedule · Email Draft"]
    end

    subgraph UI["Không gian làm việc (React 19)"]
        INBOX["Hộp thư hợp nhất\n(email · chat · work-item · Quyền AI)"]
        CHAT["Life AI Panel\n(Streaming Markdown · Citations · Confluence)"]
        TASK["Tác vụ & Soạn lịch AI\n(14-day Planner · Conflict · Jira 1 chiều)"]
        STAT["Thống kê & Quản lý Kênh"]
    end

    Sources --> C
    C <--> SEC
    C --> DB
    DB --> INBOX
    DB --> AI
    A -. "On-demand CQL" .-> AI
    AI --> CHAT
    AI --> TASK
    DB --> TASK
    DB --> STAT
```

### Công nghệ sử dụng (Tech Stack)

| Lớp hệ thống | Công nghệ |
|---|---|
| **Frontend & App Router** | Next.js 16 (Turbopack), React 19, TypeScript, Lucide Icons, `react-markdown`, `remark-gfm`, Be Vietnam Pro |
| **Lưu trữ & Xác thực** | Dual DB: `node:sqlite` (local / Railway Volume) & Turso `@libsql/client` (cloud); `scrypt`, AES-256-GCM + AAD, Cookie `HttpOnly` |
| **Tích hợp kênh** | Google Gmail API, Microsoft Graph (Outlook & Teams), Slack Web API, Atlassian OAuth 2.0 3LO (Jira Cloud & Confluence Cloud + Jira Privacy Reporting) |
| **Trợ lý AI** | Google Gemini API (NDJSON streaming, JSON Schema trích xuất tác vụ, soạn lịch 14 ngày, soạn bản nháp email) + OpenAI Responses API + bộ tra cứu cục bộ (fallback) |
| **Triển khai & CI/CD** | Docker (`node:22-slim`), Railway + Persistent Volume (`/app/.data`), Custom HTTPS Domain (`lifeinbox.gdev.id.vn`), GitHub Actions Auto-Redeploy |

---

## 5. Tài liệu kỹ thuật liên quan

- [Life-inbox-Huong-dan-su-dung-A4.pdf](./Life-inbox-Huong-dan-su-dung-A4.pdf) & [Life-inbox-Huong-dan-su-dung-A4.docx](./Life-inbox-Huong-dan-su-dung-A4.docx): Hướng dẫn sử dụng nhanh 1 trang A4 có mũi tên chú thích trực quan.
- [CHANNEL_INTEGRATION.md](./CHANNEL_INTEGRATION.md): Chi tiết kiến trúc connector, lược đồ cơ sở dữ liệu, API routes và bảo mật.
- [SETUP_GUIDELINE.md](./SETUP_GUIDELINE.md): Guideline cài đặt `.env.local` và kết nối từng kênh (an toàn, không chứa secret).
- [ENV_SETUP.md](./ENV_SETUP.md): Chi tiết từng bước đăng ký ứng dụng OAuth trên Google Cloud, Microsoft Entra, Atlassian (Jira & Confluence), Slack và checklist vận hành.
- [CHANGELOG.md](../CHANGELOG.md): Lịch sử thay đổi chi tiết theo từng đợt nâng cấp.
