# Life inbox — Giới thiệu sản phẩm & Giải pháp (Introduction)

> **“Mọi tin nhắn. Một câu trả lời.”**  
> **Life inbox** là trợ lý không gian làm việc cá nhân hợp nhất tin nhắn, đầu việc và tài liệu từ các nền tảng giao tiếp chính thức (**Gmail, Outlook, Microsoft Teams, Slack, Jira Cloud, Confluence Cloud**) vào **một hộp thư duy nhất**, kết hợp **Life AI (Gemini streaming / OpenAI)** trích dẫn nguồn gốc, **trích xuất tác vụ tự động**, **soạn lịch AI 14 ngày** và **soạn nháp email** theo nguyên tắc **Human-in-the-loop**.
>
> - **Trải nghiệm trực tiếp (Live HTTPS):** https://lifeinbox.gdev.id.vn
> - **Tài liệu hướng dẫn sử dụng đầy đủ (6 bước theo flow):** [USER_GUIDE.md](./USER_GUIDE.md) · [PDF (6 trang)](./Life-inbox-Huong-dan-su-dung.pdf) · [Word (.docx)](./Life-inbox-Huong-dan-su-dung.docx)

---

## 1. Bối cảnh & Bài toán (Problem Statement)

Người đi làm và nhóm dự án hiện đại phải xử lý thông tin phân tán trên nhiều ứng dụng cùng lúc: **Gmail / Outlook** cho đối tác và khách hàng, **Slack / Microsoft Teams** cho công việc nội bộ, **Jira Cloud** cho đầu việc và **Confluence Cloud** cho tài liệu quy trình.

Sự phân mảnh này tạo ra 4 điểm nghẽn nghiêm trọng:
1. **Đứt mạch tập trung (Context Switching):** Liên tục chuyển qua lại giữa 5–6 ứng dụng chỉ để kiểm tra xem có việc gì gấp không.
2. **Bỏ sót công việc & trùng lịch hẹn:** Deadline từ Jira, yêu cầu qua Email và lịch hẹn trên Slack/Teams nằm rời rạc, rất dễ quên xử lý hoặc nhận trùng khung giờ.
3. **Mất thời gian tra cứu ngữ cảnh & tài liệu:** Khi cần nhớ lại *“Linh hẹn mấy giờ?”*, *“Issue này đang kẹt ở đâu?”* hay *“Tài liệu quy trình bàn giao nằm ở trang Confluence nào?”*, người dùng phải tự tìm thủ công trên từng nền tảng.
4. **Rủi ro quyền riêng tư & bảo mật tài khoản:** Nhiều công cụ gom tin nhắn đẩy toàn bộ dữ liệu nhạy cảm lên AI mà không cho kiểm soát theo từng kênh, hoặc dùng cách giả lập web trái phép dễ gây khóa tài khoản.

---

## 2. Giải pháp & Triết lý thiết kế (Solution)

**Life inbox** giải quyết bài toán trên bằng một **Unified Inbox + AI Workspace** xây dựng trên 3 trụ cột cốt lõi:

### 2.1. Chỉ kết nối qua OAuth 2.0 chính thức (Official API Only)
Life inbox kết nối trực tiếp qua OAuth 2.0 chuẩn cho từng tài khoản người dùng, chia làm 2 nhóm rõ ràng ngay trên màn hình `/connect`:
- **Email:**
  - **Gmail** (Google OAuth 2.0 + PKCE, scope `gmail.readonly`).
  - **Outlook** (Microsoft Entra `Mail.Read`, tách biệt khỏi Teams để hỗ trợ cả tài khoản cá nhân lẫn tổ chức).
  - **Microsoft Teams** (`Chat.Read` cho tài khoản công ty/trường học; tự động ẩn khi bật chế độ Microsoft cá nhân `LIFE_INBOX_MICROSOFT_PERSONAL_ONLY=1` để tránh lỗi cho người dùng cá nhân và tự hiện lại khi cấu hình cho tổ chức).
- **Công việc:**
  - **Slack** (Slack OAuth v2 user token / PKCE — đồng bộ kênh và tin nhắn người dùng có quyền xem).
  - **Jira & Confluence Cloud** (Atlassian OAuth 2.0 3LO — **một lần cấp quyền duy nhất** cho cả Jira Cloud và Confluence Cloud nếu site hỗ trợ; tự động đồng bộ xoay vòng refresh token giữa hai kênh và chỉ đọc nội dung người dùng có quyền xem).

![Màn hình kết nối kênh trên Life inbox](./images/01-connect-channels.png)

### 2.2. Lấy con người làm trung tâm (Human-in-the-loop & Read-only)
- Toàn bộ kết nối hoạt động ở chế độ **chỉ đọc (Read-only)**.
- Life inbox hỗ trợ **Tạo tác vụ từ hộp thư bằng AI**, **Gợi ý Deadline một chiều từ Jira**, **Soạn nháp với AI** cho Gmail/Outlook và **Soạn lịch AI 14 ngày**, nhưng mọi hành động đều cần người dùng xem lại và bấm xác nhận — **không tự ý gửi tin nhắn** và **không ghi ngược trạng thái** về ứng dụng gốc.

### 2.3. AI trích dẫn nguồn & Quyền AI theo từng kênh (Source-grounded AI)
- Nút **Quyền AI** ngay trên thanh Hộp thư cho phép người dùng **bật/tắt quyền gửi nội dung cho Gemini hoặc OpenAI theo từng kênh** (mặc định tắt để đảm bảo quyền riêng tư — chỉ những kênh được người dùng chủ động bật mới được gửi cho AI).
- Mọi câu trả lời Markdown streaming của **Life AI** đều đi kèm **thẻ trích dẫn tin nhắn gốc** (bấm vào tự động cuộn và đánh dấu đúng tin nhắn bên cạnh kể cả khi đang lọc) và **thẻ trích dẫn tài liệu Confluence** (mở thẳng trang gốc).

---

## 3. Tính năng nổi bật (Key Features)

### 3.1. Tóm tắt đầu ngày & Hộp thư hợp nhất (Unified Inbox)
- Màn hình mở đầu hiển thị số tin chưa đọc và hộp thoại **Tóm tắt hôm nay** giúp nắm nhanh các tin quan trọng từ mọi kênh đã kết nối.
- Hỗ trợ **3 bố cục hiển thị tự nhiên** theo đúng bản chất từng kênh:
  - `email` (Gmail, Outlook): tiêu đề, người gửi, nội dung đầy đủ, link mở gốc và khung **Soạn nháp với AI** (có thể nhập ý chính để Gemini viết câu trả lời, chỉnh sửa và sao chép ngay trong màn đọc thư).
  - `chat` (Slack, Microsoft Teams): luồng hội thoại hai chiều, tự làm sạch cú pháp HTML và `mrkdwn`.
  - `work-item` (Jira Cloud, Confluence Cloud): thẻ mã issue/space, trạng thái, độ ưu tiên, hạn hoàn thành (`duedate`), danh sách bình luận (giải mã từ định dạng ADF của Jira) và nút tạo tác vụ Deadline một chiều.
- Lọc nhanh theo trạng thái (*Tất cả / Chưa đọc / Đã đọc*), theo từng ứng dụng, nút **Làm mới** đồng bộ trực tiếp, và tìm kiếm toàn cục bằng `Ctrl + K` / `Cmd + K`.

![Hộp thư hợp nhất và Trợ lý Life AI](./images/02-inbox-life-ai.png)

### 3.2. Trợ lý Life AI (Gemini Streaming) & Tra cứu Confluence theo yêu cầu
- Bố cục 2 cột song song bằng nhau cạnh Hộp thư hợp nhất trên desktop.
- Phản hồi **streaming Markdown thời gian thực** qua Google Gemini API (`gemini-3.5-flash-lite` mặc định, tùy chỉnh bằng `LIFE_INBOX_GEMINI_MODEL`), tự động fallback sang **OpenAI Responses API** (`gpt-4.1-mini`) hoặc **bộ tra cứu từ khóa cục bộ** khi chưa cấu hình API key.
- Hỗ trợ **tra cứu tài liệu Confluence bằng CQL theo yêu cầu**: không đổ toàn bộ wiki vào cơ sở dữ liệu — chỉ đồng bộ các trang nhắc tới bạn (`mention`) trong 7 ngày gần nhất, và khi bạn hỏi về tài liệu/quy trình/spec/SOP (đã bật *Quyền AI* cho Confluence), Life AI tự động gọi tìm kiếm CQL lấy **top 3 trang phù hợp nhất** để tổng hợp câu trả lời kèm thẻ trích dẫn có link gốc.
- Lưu tối đa **30 phiên chat** trên trình duyệt theo từng tài khoản và gửi tối đa **12 lượt hội thoại gần nhất** để giữ ngữ cảnh mạch lạc.

### 3.3. Trích xuất tác vụ AI, Soạn lịch 14 ngày & Phát hiện trùng lịch
- **Tạo tác vụ từ hộp thư (AI Task Extraction):** Gemini đọc tối đa 24 tin nhắn chưa quét mỗi lần từ các kênh đã bật *Quyền AI* để trích xuất công việc cần làm (`deadline`) và lịch hẹn (`appointment`) kèm thời lượng ước tính (`15–180 phút`) theo JSON Schema chặt chẽ, tuyệt đối không bịa ngày/giờ.
- **Soạn lịch thông minh 14 ngày (`UTC+7`):** Người dùng chọn khung giờ làm việc hằng ngày (mặc định `08:00–18:00`), Life AI ưu tiên và ước lượng công việc (kể cả tác vụ chưa có giờ) rồi đề xuất khung giờ làm việc vào các khoảng trống trong 14 ngày tới quanh các lịch hẹn cố định. Xem trước và bấm **Áp dụng lịch** để lưu.
- **Phát hiện trùng lịch & cảnh báo hạn:**
  - Gắn nhãn **Trùng lịch** khi hai lịch hẹn xuyên kênh cách nhau dưới 30 phút.
  - Gắn cảnh báo **Sắp đến hạn (≤ 24h)** hoặc **Quá hạn** cho Deadline, tự đẩy lên đầu danh sách và hiển thị bộ đếm ngay trên tab **Tác vụ**.
- **Gợi ý một chiều từ Jira Cloud & Duyệt bản nháp:** Tự động đề xuất tạo tác vụ *Deadline* từ `duedate` của issue được giao (quy đổi sang `17:00 UTC+7`) và gợi ý hoàn thành khi issue chuyển `Done`. Chi tiết tác vụ đính kèm **Tin nhắn nguồn** và khung **Bản nháp phản hồi** để duyệt hoàn thành.

![Quản lý Tác vụ, Gợi ý Jira và Phát hiện trùng lịch](./images/03-tasks-smart-schedule.png)

![Hộp thoại Soạn lịch AI 14 ngày](./images/04-ai-schedule-planner.png)

### 3.4. Đồng bộ ổn định, Bảo mật & Tuân thủ quyền riêng tư
- **Kiến trúc Connector thống nhất & cô lập lỗi:** Mọi kênh ghi về chung bảng `messages` (chống trùng theo `user_id + channel + external_id`), lưu con trỏ đồng bộ tăng dần riêng (`sync_state`) và chạy độc lập qua `Promise.allSettled` — một kênh lỗi không ảnh hưởng các kênh khác.
- **Bảo mật cấp hệ thống:** Mật khẩu băm bằng `scrypt`, session cookie `HttpOnly` + chống brute-force đăng nhập; toàn bộ OAuth token được mã hóa **AES-256-GCM** gắn AAD riêng theo từng tài khoản và kênh; tự động refresh token khi còn `< 60 giây` (kèm đồng bộ xoay vòng refresh token cho cặp Jira ↔ Confluence) và hiện nhãn **Cần kết nối lại** khi token bị thu hồi.
- **Tuân thủ quyền riêng tư Atlassian & Minh bạch:** Tích hợp endpoint định kỳ `/api/cron/jira-privacy` báo cáo dữ liệu cá nhân với Atlassian (tự động xóa bản sao issue khi tài khoản bị đóng/cập nhật), cùng hai trang công khai `/about` và `/privacy`.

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
| **Frontend & App Router** | Next.js 16 (Turbopack), React 19, TypeScript, Tailwind CSS, Lucide Icons, `react-markdown`, `remark-gfm`, Be Vietnam Pro |
| **Lưu trữ & Xác thực** | Dual DB: `node:sqlite` (local / Railway Volume) & Turso `@libsql/client` (cloud); `scrypt`, AES-256-GCM + AAD, Cookie `HttpOnly` |
| **Tích hợp kênh** | Google Gmail API, Microsoft Graph (Outlook & Teams), Slack Web API, Atlassian OAuth 2.0 3LO (Jira Cloud & Confluence Cloud + Jira Privacy Reporting) |
| **Trợ lý AI** | Google Gemini API (NDJSON streaming, JSON Schema trích xuất tác vụ, soạn lịch 14 ngày, soạn nháp email) + OpenAI Responses API + bộ tra cứu cục bộ |
| **Triển khai & CI/CD** | Docker (`node:22-slim`), Railway + Persistent Volume (`/app/.data`), Custom HTTPS Domain (`lifeinbox.gdev.id.vn`), GitHub Actions Auto-Redeploy |

---

## 5. Luồng trải nghiệm người dùng (User Flow)

1. **Đăng ký / Đăng nhập (`/register`, `/login`):** Truy cập https://lifeinbox.gdev.id.vn để tạo tài khoản nhanh (mật khẩu ≥ 8 ký tự).
2. **Kết nối kênh (`/connect`):** Cấp quyền OAuth chỉ đọc cho **Gmail, Outlook, Slack, Jira & Confluence Cloud** (và Microsoft Teams khi dùng tài khoản tổ chức).
3. **Bật Quyền AI & Đọc hộp thư (`/`):** Mở **Tóm tắt hôm nay**, lọc tin đa kênh, mở **Quyền AI** chọn kênh cho phép AI đọc, hỏi **Life AI** (nhận câu trả lời Markdown kèm thẻ nhảy tới tin gốc & trang Confluence) hoặc mở thư Gmail/Outlook để **Soạn nháp với AI**.
4. **Trích xuất tác vụ & Soạn lịch (`Tác vụ`):** Bấm **Tạo tác vụ từ hộp thư**, xác nhận **Gợi ý từ Jira**, bấm **Soạn lịch** xếp khung giờ làm việc 14 ngày tới, xử lý cảnh báo **Trùng lịch / Quá hạn** và duyệt bản nháp phản hồi.
5. **Giám sát (`Thống kê` & `Kênh`):** Theo dõi phân bổ tin nhắn theo ứng dụng, kiểm tra trạng thái đồng bộ, kết nối lại khi token hết hạn hoặc ngắt kết nối bất cứ lúc nào.

---

## 6. Định hướng phát triển (Roadmap)

- **Gửi phản hồi có xác nhận (Actionable Human-in-the-loop):** Cho phép gửi trực tiếp bản nháp Email/Slack/Teams đã được người dùng duyệt ngay từ Life inbox.
- **Đồng bộ lịch hai chiều:** Kết nối Google Calendar và Outlook Calendar để đọc lịch bận thực tế và đẩy thẳng lịch đề xuất 14 ngày sang lịch cá nhân.
- **Mở rộng đa site & kênh thời gian thực:** Hỗ trợ chọn nhiều Atlassian site, đồng bộ tác vụ/lịch sử chat tập trung trên server theo đa thiết bị, và mở rộng webhook cho kênh doanh nghiệp (Zalo OA / Messenger Page).
- **Thông báo đẩy thông minh:** Nhắc việc chủ động trên desktop & mobile cho tin nhắn ưu tiên cao, deadline sắp tới hạn và lịch hẹn bị trùng.

---

## 7. Tài liệu liên quan

- [USER_GUIDE.md](./USER_GUIDE.md), [Life-inbox-Huong-dan-su-dung.pdf](./Life-inbox-Huong-dan-su-dung.pdf) & [Life-inbox-Huong-dan-su-dung.docx](./Life-inbox-Huong-dan-su-dung.docx): Tài liệu hướng dẫn sử dụng chi tiết 6 bước theo flow (Đăng nhập, Kết nối kênh, Đọc Email HTML, Chat Life AI, Tác vụ & Soạn lịch 14 ngày, Setup/Config) kèm ảnh chụp có mũi tên chỉ dẫn.
- [CHANNEL_INTEGRATION.md](./CHANNEL_INTEGRATION.md): Chi tiết kiến trúc connector, lược đồ cơ sở dữ liệu, danh sách API routes và bảo mật.
- [SETUP_GUIDELINE.md](./SETUP_GUIDELINE.md): Guideline cài đặt `.env.local` và kết nối từng kênh (bản chia sẻ an toàn, không chứa secret).
- [ENV_SETUP.md](./ENV_SETUP.md): Chi tiết từng bước đăng ký ứng dụng OAuth trên Google Cloud, Microsoft Entra, Atlassian (Jira & Confluence), Slack và checklist vận hành.
- [CHANGELOG.md](../CHANGELOG.md): Lịch sử thay đổi chi tiết theo từng đợt nâng cấp.
