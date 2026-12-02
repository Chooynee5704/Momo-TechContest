# Life inbox — Giới thiệu sản phẩm & Giải pháp (Introduction)

> **“Mọi tin nhắn. Một câu trả lời.”**  
> **Life inbox** là trợ lý không gian làm việc cá nhân hợp nhất tin nhắn, công việc và tài liệu từ các nền tảng giao tiếp chính thức vào **một hộp thư duy nhất**, kết hợp **Life AI** trích dẫn nguồn gốc và quản lý tác vụ theo nguyên tắc **Human-in-the-loop**.

---

## 1. Bối cảnh & Bài toán (Problem Statement)

Người đi làm và nhóm dự án hiện đại phải xử lý thông tin phân tán trên quá nhiều ứng dụng cùng lúc: **Gmail / Outlook** cho đối tác, **Slack / Microsoft Teams** cho công việc nội bộ, **Jira / Confluence** cho đầu việc và tài liệu, **Telegram** cho trao đổi nhanh, và **Zalo Bot / Messenger Page** cho khách hàng.

Sự phân mảnh này tạo ra 4 điểm nghẽn nghiêm trọng:
1. **Đứt mạch tập trung (Context Switching):** Liên tục chuyển qua lại giữa 5–7 ứng dụng chỉ để kiểm tra xem có việc gì gấp không.
2. **Bỏ sót thông tin & trùng lịch hẹn:** Deadline từ Jira, lịch hẹn từ Messenger/Telegram và yêu cầu trong Email nằm rời rạc, rất dễ quên xử lý hoặc nhận trùng khung giờ.
3. **Mất thời gian tra cứu ngữ cảnh:** Khi cần nhớ lại *“Ai hẹn mấy giờ?”*, *“Issue này đang kẹt ở đâu?”* hay *“Tài liệu quy trình nằm ở trang nào?”*, người dùng phải tìm thủ công trên từng nền tảng.
4. **Rủi ro quyền riêng tư & bảo mật tài khoản:** Nhiều công cụ gom tin nhắn hiện nay dùng giải pháp giả lập web trái phép (dễ bị khóa tài khoản) hoặc đẩy toàn bộ dữ liệu nhạy cảm lên AI mà không cho người dùng kiểm soát.

---

## 2. Giải pháp & Triết lý thiết kế (Solution)

**Life inbox** giải quyết bài toán trên bằng một **Unified Inbox + AI Workspace** xây dựng trên 3 trụ cột cốt lõi:

### 2.1. Chỉ kết nối qua API chính thức (Official API Only)
Life inbox kết nối **9+ nguồn dữ liệu thật** chia làm 3 nhóm minh bạch ngay trên giao diện:
- **Hộp thư cá nhân thật:** Gmail, Outlook (cá nhân & công ty), Microsoft Teams (tài khoản công ty/trường học), Telegram (MTProto).
- **Công cụ làm việc:** Slack Workspace, Jira Cloud, Confluence Cloud *(chỉ thấy những gì người dùng có quyền xem)*.
- **Kênh doanh nghiệp:** Zalo Bot / Zalo OA và Messenger (Facebook Page cho người bán hàng online).  
*(Không sử dụng thư viện giả lập Zalo cá nhân, Messenger cá nhân hay WhatsApp Web — không đánh đổi an toàn tài khoản người dùng lấy tính năng.)*

### 2.2. Lấy con người làm trung tâm (Human-in-the-loop & Read-only)
- Toàn bộ kết nối hoạt động ở chế độ **chỉ đọc (Read-only)**.
- Life inbox hỗ trợ **gợi ý tác vụ Deadline từ Jira** và **soạn bản nháp phản hồi**, nhưng mọi hành động đều cần người dùng xác nhận — không tự ý gửi tin nhắn và không ghi ngược trạng thái ra hệ thống gốc.

### 2.3. AI trích dẫn nguồn & kiểm soát quyền riêng tư (Source-grounded AI)
- Mọi câu trả lời của **Life AI** đều đi kèm **thẻ trích dẫn tin nhắn gốc** (bấm vào tự động cuộn và đánh dấu đúng dòng tin nhắn bên cạnh) và **thẻ trích dẫn tài liệu Confluence** (kèm link mở trực tiếp).
- Nút **Quyền AI** ngay trên hộp thư cho phép người dùng **bật/tắt quyền đọc của Life AI theo từng kênh**, bảo vệ dữ liệu nhạy cảm của doanh nghiệp.

---

## 3. Tính năng nổi bật (Key Features)

### 3.1. Tóm tắt đầu ngày & Hộp thư hợp nhất (Unified Inbox)
- Màn hình mở đầu hiển thị số tin chưa đọc và hộp thoại **Tóm tắt hôm nay** giúp nắm nhanh các tin quan trọng từ mọi kênh.
- Hỗ trợ **3 bố cục hiển thị tự nhiên** theo từng loại dữ liệu:
  - `email` (Gmail, Outlook): tiêu đề, người gửi, nội dung thư đầy đủ và link mở gốc.
  - `chat` (Slack, Teams, Telegram, Zalo Bot, Messenger Page): luồng hội thoại hai chiều, tự làm sạch cú pháp HTML/mrkdwn.
  - `work-item` (Jira Cloud, Confluence Cloud): thẻ trạng thái, độ ưu tiên, hạn hoàn thành (`duedate`), danh sách bình luận (giải mã từ định dạng ADF) và nút tạo tác vụ nhanh.
- Lọc nhanh theo trạng thái (*Tất cả / Chưa đọc / Đã đọc*), theo từng ứng dụng, tìm kiếm tức thì bằng `Ctrl + K` / `Cmd + K`, và chuyển đổi linh hoạt giữa **Tin nhắn thật ↔ Dữ liệu mẫu** (không bao giờ trộn hai nguồn).

### 3.2. Trợ lý Life AI tích hợp tra cứu Confluence
- Đặt song song theo bố cục 2 cột bằng nhau cạnh Hộp thư hợp nhất trên desktop.
- Hiểu câu hỏi tiếng Việt tự nhiên (tóm tắt ngày mới, hỏi giờ hẹn, lọc tin chưa đọc, tra cứu tài liệu quy trình).
- Tự động gọi tìm kiếm **Confluence CQL** (top 3 trang phù hợp nhất) khi người dùng hỏi về tài liệu, trả về thẻ trích dẫn có link gốc.
- Lưu lịch sử tối đa 30 phiên chat trên trình duyệt theo từng tài khoản; hỗ trợ **OpenAI Responses API** (`gpt-4.1-mini` mặc định) và tự động chạy chế độ tra cứu cục bộ khi chưa cấu hình API key.

### 3.3. Tính năng Lên lịch & Không gian Tác vụ thông minh (Smart Scheduling & Task Workspace)
- **Phân loại lịch trình chuẩn giờ Việt Nam (UTC+7):**
  - **Lịch hẹn (`appointment`):** Tự động **phát hiện trùng lịch xuyên kênh** khi hai lịch hẹn mở nằm trong khoảng cách dưới 30 phút (ví dụ hẹn ăn trên Messenger lúc `17:00` và trên Zalo lúc `16:45` cùng ngày), gắn nhãn cảnh báo **Trùng lịch** nổi bật.
  - **Hạn hoàn thành (`deadline`):** Tự động theo dõi đếm ngược, cảnh báo **Sắp đến hạn** (trong vòng 24 giờ) hoặc **Quá hạn**, đồng thời hiển thị số lượng deadline ngay trên thanh điều hướng **Tác vụ**.
- **Nguyên tắc thời gian an toàn:** Chỉ kích hoạt cảnh báo khi có đầy đủ ngày, giờ và múi giờ chuẩn ISO (không tự suy đoán ngày từ chuỗi giờ mơ hồ như *"17:00"* hay *"Hôm nay"*).
- **Lên lịch linh hoạt từ 3 nguồn:**
  1. **Tạo từ tin nhắn:** Bấm *Tạo tác vụ* ngay khi đọc tin nhắn, tự động đính kèm **Tin nhắn nguồn (Evidence)** để xem lại ngữ cảnh bất cứ lúc nào.
  2. **Gợi ý một chiều từ Jira Cloud:** Tự động đề xuất tạo tác vụ *Deadline* từ trường `duedate` của issue được giao (quy đổi sang `17:00 UTC+7`) và gợi ý hoàn thành khi issue chuyển `Done` — người dùng bấm xác nhận từng mục, không ghi ngược về Jira.
  3. **Thêm lịch thủ công:** Form *Thêm tác vụ* cho phép chọn loại thời gian (*Hạn hoàn thành* / *Lịch hẹn*) và chọn ngày giờ bằng bộ chọn `datetime-local` theo giờ Việt Nam.
- **Tự động xếp ưu tiên & Duyệt bản nháp:** Danh sách tự động đẩy việc theo thứ tự **Trùng lịch → Quá hạn / Sắp đến hạn → Thời gian gần nhất**, tích hợp khung **Bản nháp phản hồi** cho phép sửa và bấm *Duyệt và hoàn thành*.

### 3.4. Kiến trúc đồng bộ ổn định & Thống kê nhịp tin nhắn
- **Kiến trúc Connector thống nhất:** Mọi kênh ghi về chung một bảng `messages` (khóa duy nhất chống trùng khi đồng bộ lại hoặc webhook gửi lặp).
- **Đồng bộ tăng dần & cô lập lỗi:** Mỗi kênh lưu con trỏ riêng (`historyId`, `deltaLink`, `ts`...) và chạy độc lập qua `Promise.allSettled` — một kênh lỗi không bao giờ làm gián đoạn các kênh khác.
- **Bảo mật cấp hệ thống:** Mật khẩu băm bằng `scrypt`, session cookie `HttpOnly`, toàn bộ OAuth token & phiên được mã hóa **AES-256-GCM** gắn AAD; webhook xác minh chữ ký bằng `timingSafeEqual` / HMAC SHA-256; tự động refresh token khi còn `< 60 giây` và hiển thị nhãn **Cần kết nối lại** khi token hết hạn.

---

## 4. Kiến trúc tổng quan (System Architecture)

```mermaid
flowchart LR
    subgraph Sources["9+ Nguồn Kênh Chính Thức"]
        G["Gmail / Outlook / Teams\n(OAuth 2.0 + PKCE)"]
        W["Slack / Jira / Confluence\n(OAuth 2.0 / User Token)"]
        T["Telegram\n(MTProto GramJS)"]
        B["Zalo Bot / Messenger Page\n(Signed Webhooks)"]
    end

    subgraph Core["Life inbox Server (Next.js 16 + Node.js)"]
        C["Unified Connector Layer\n(syncUserChannels · Promise.allSettled)"]
        SEC["Security & Token Manager\n(AES-256-GCM · Auto-refresh <60s)"]
        DB[("SQLite (node:sqlite)\nconnected_accounts · messages · sync_state")]
        AI["Life AI Engine\n(/api/inbox-assistant + Confluence CQL)"]
    end

    subgraph UI["Không gian làm việc (React 19)"]
        INBOX["Hộp thư hợp nhất\n(email · chat · work-item)"]
        CHAT["Life AI Panel\n(Trích dẫn nguồn & Quyền AI)"]
        TASK["Tác vụ & Trùng lịch\n(Deadline · Gợi ý Jira · Bản nháp)"]
        STAT["Thống kê & Quản lý Kênh"]
    end

    Sources --> C
    C <--> SEC
    C --> DB
    DB --> INBOX
    DB --> AI
    W -. "On-demand CQL" .-> AI
    AI --> CHAT
    DB --> TASK
    DB --> STAT
```

### Công nghệ sử dụng (Tech Stack)

| Lớp hệ thống | Công nghệ |
|---|---|
| **Frontend & App Router** | Next.js 16, React 19, TypeScript, Tailwind CSS, Lucide Icons, Be Vietnam Pro |
| **Lưu trữ & Xác thực** | Node.js Built-in SQLite (`node:sqlite`), `scrypt`, AES-256-GCM, Cookie `HttpOnly` |
| **Tích hợp kênh** | Google Gmail API, Microsoft Graph (Outlook & Teams), Slack Web/Events API, Atlassian OAuth 2.0 3LO (Jira & Confluence), GramJS (Telegram MTProto), Zalo Bot API, Meta Messenger Platform |
| **Trợ lý AI** | OpenAI Responses API (`gpt-4.1-mini`) + bộ tra cứu từ khóa cục bộ (fallback) |

---

## 5. Luồng trải nghiệm người dùng (User Flow)

1. **Đăng ký / Đăng nhập (`/register`, `/login`):** Tạo tài khoản nhanh không cần xác minh phức tạp trên bản demo local.
2. **Kết nối kênh (`/connect`):** Chọn từng kênh trong 3 nhóm để cấp quyền chỉ đọc, hoặc vào thẳng hộp thư bằng dữ liệu mẫu.
3. **Đọc & Hỏi đáp (`/`):** Mở **Tóm tắt hôm nay**, đọc tin theo 3 bố cục gốc trong **Hộp thư hợp nhất**, lọc theo ứng dụng hoặc hỏi **Life AI** và nhảy thẳng tới tin nhắn nguồn / trang Confluence.
4. **Quản lý công việc (`Tác vụ`):** Xác nhận gợi ý Deadline từ Jira, tạo tác vụ từ tin nhắn, xử lý cảnh báo trùng lịch / sắp đến hạn và duyệt bản nháp phản hồi.
5. **Giám sát (`Thống kê` & `Kênh`):** Theo dõi phân bổ tin nhắn theo kênh, kiểm tra trạng thái đồng bộ và kết nối lại ngay nếu token hết hạn.

---

## 6. Định hướng phát triển (Roadmap)

- **Gửi phản hồi có xác nhận (Actionable Human-in-the-loop):** Cho phép gửi trực tiếp bản nháp đã được người dùng duyệt ra Email, Slack hoặc Teams.
- **Đồng bộ lịch hai chiều:** Kết nối Google Calendar và Outlook Calendar để tự động kiểm tra khung giờ trống và đặt lịch từ cuộc hội thoại.
- **Mở rộng đa người dùng & Cloud Deployment:** Hỗ trợ xác minh email, khôi phục mật khẩu, chọn nhiều Atlassian site, và mỗi người dùng quản lý Bot/Fanpage riêng.
- **Thông báo đẩy thông minh:** Ưu tiên nhắc việc cho các tin khẩn cấp và lịch hẹn sắp trùng trên mobile & desktop.

---

## 7. Tài liệu kỹ thuật liên quan

- [CHANNEL_INTEGRATION.md](./CHANNEL_INTEGRATION.md): Chi tiết kiến trúc connector, lược đồ SQLite, danh sách API routes và bảng phân tích rủi ro.
- [SETUP_GUIDELINE.md](./SETUP_GUIDELINE.md): Guideline cài đặt `.env.local` và kết nối từng kênh (bản chia sẻ an toàn, không chứa secret).
- [ENV_SETUP.md](./ENV_SETUP.md): Chi tiết từng bước đăng ký ứng dụng trên Google Cloud, Microsoft Entra, Atlassian, Slack, Telegram, Zalo, Meta và checklist trước buổi thi.
