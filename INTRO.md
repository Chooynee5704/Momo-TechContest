# Life inbox — Trợ lý AI cá nhân hợp nhất mọi cuộc trò chuyện

> **“Mọi tin nhắn. Một câu trả lời.”**  
> Không gian làm việc tập trung giúp hợp nhất tin nhắn từ **Microsoft Teams, Zalo, Email (Gmail) và Messenger**, kết hợp **Life AI** để tóm tắt, tra cứu có trích dẫn nguồn và chuyển hóa hội thoại thành tác vụ có lịch trình rõ ràng.

---

## 1. Bài toán (Problem Statement)

Trong công việc và đời sống hằng ngày, mỗi người dùng phải xử lý thông tin phân tán trên nhiều nền tảng khác nhau: **Microsoft Teams** cho công việc nội bộ, **Gmail** cho đối tác và thông báo quan trọng, **Zalo** cho đồng nghiệp/khách hàng, và **Messenger** cho trao đổi cá nhân.

Sự phân mảnh này dẫn đến 4 vấn đề lớn:
1. **Quá tải và mất tập trung (Context Switching):** Liên tục chuyển qua lại giữa 4–5 ứng dụng để kiểm tra tin nhắn mới làm đứt mạch làm việc.
2. **Bỏ sót thông tin & lịch hẹn quan trọng:** Deadline, lịch họp hay yêu cầu gấp bị chôn vùi trong hàng chục cuộc hội thoại ở các kênh khác nhau.
3. **Khó tra cứu lại ngữ cảnh:** Khi cần nhớ lại *“Ai đã hẹn mấy giờ?”* hay *“Tài liệu gửi ở đâu?”*, người dùng phải tự tìm thủ công trên từng ứng dụng.
4. **Khoảng cách từ tin nhắn đến hành động:** Đọc tin nhắn xong dễ quên xử lý nếu không kịp ghi chú thành đầu việc, hoặc dễ bị **trùng lịch** giữa các hẹn đến từ những kênh khác nhau.

---

## 2. Giải pháp (Solution)

**Life inbox** giải quyết bài toán trên bằng cách xây dựng một **trợ lý hộp thư cá nhân hợp nhất (Unified Inbox + AI Workspace)** theo nguyên tắc **lấy con người làm trung tâm (Human-in-the-loop)**:

- **Tập trung đa kênh vào một màn hình duy nhất:** Gom tin nhắn từ Teams, Gmail, Zalo, Messenger về một giao diện thống nhất, hỗ trợ lọc theo ứng dụng, trạng thái đọc/chưa đọc và tìm kiếm nhanh bằng phím tắt `Ctrl + K` / `Cmd + K`.
- **Trợ lý Life AI đặt ngay cạnh hộp thư:** Hỏi đáp bằng tiếng Việt tự nhiên về toàn bộ hộp thư (tóm tắt ngày mới, hỏi giờ hẹn, tìm tin chưa đọc). Mọi câu trả lời đều **gắn thẻ trích dẫn nguồn** — bấm vào là tự động cuộn và làm nổi bật đúng tin nhắn gốc bên cạnh.
- **Biến tin nhắn thành Tác vụ thông minh:** Tạo tác vụ trực tiếp từ tin nhắn kèm bằng chứng hội thoại gốc, phân loại *Hạn hoàn thành (Deadline)* hoặc *Lịch hẹn (Appointment)*, tự động phát hiện **trùng lịch** và cảnh báo **sắp đến hạn / quá hạn**.
- **Bản nháp phản hồi có kiểm soát:** Gợi ý bản nháp trả lời ngay trong chi tiết tác vụ để người dùng xem lại, chỉnh sửa và duyệt trước khi hoàn thành — không tự ý gửi tin nhắn ngoài ý muốn.

---

## 3. Tính năng nổi bật (Key Features)

### 3.1. Tóm tắt đầu ngày & Hộp thư hợp nhất (Unified Inbox)
- Màn hình mở đầu hiển thị số lượng tin nhắn chưa đọc và nút **Mở tóm tắt** giúp nắm nhanh các tin ưu tiên từ tất cả các kênh.
- Bộ lọc linh hoạt theo trạng thái (*Tất cả / Chưa đọc / Đã đọc*), theo từng ứng dụng, và thanh tìm kiếm tức thì.
- Hiển thị chi tiết hội thoại phù hợp theo từng loại kênh (bố cục thư cho Email, bố cục hội thoại hai chiều cho Chat).

### 3.2. Life AI — Trợ lý hỏi đáp có trích dẫn nguồn
- Bố cục 2 cột song song trên desktop: bên trái là Hộp thư, bên phải là Life AI.
- Hỗ trợ gợi ý câu hỏi nhanh (*“Tóm tắt hộp thư hôm nay”*, *“Linh hẹn mình lúc mấy giờ?”*, *“Có những tin nhắn nào chưa đọc?”*).
- Lưu lịch sử tối đa 30 phiên trò chuyện theo từng tài khoản, dễ dàng tạo chat mới hoặc xem lại phiên cũ.
- Khi có `OPENAI_API_KEY`, sử dụng OpenAI Responses API (`gpt-4.1-mini` mặc định) có ngữ cảnh 12 lượt hội thoại gần nhất; khi chạy demo không cần API key, tự động fallback sang bộ tra cứu từ khóa cục bộ.

### 3.3. Lên lịch thông minh, Phát hiện trùng lịch & Không gian Tác vụ (Smart Scheduling)
- **Hai chế độ thời gian theo múi giờ Việt Nam (UTC+7):** *Lịch hẹn (Appointment)* và *Hạn hoàn thành (Deadline)*, chỉ tính cảnh báo khi đủ ngày-giờ-múi giờ (không tự bịa ngày từ giờ mơ hồ).
- **Phát hiện trùng lịch xuyên kênh:** Tự động gắn nhãn **Trùng lịch** khi 2 lịch hẹn từ các ứng dụng khác nhau (ví dụ Messenger & Zalo) cách nhau dưới 30 phút, và cảnh báo **Sắp đến hạn (≤ 24h) / Quá hạn** cho Deadline.
- **Lên lịch từ 3 nguồn:** Tạo trực tiếp từ tin nhắn (kèm bằng chứng hội thoại gốc), xác nhận gợi ý Deadline một chiều từ Jira `duedate`, hoặc thêm lịch thủ công qua form chọn ngày giờ.
- **Ưu tiên thông minh & Bản nháp phản hồi:** Tự đẩy mục *Trùng lịch* và *Quá hạn/Sắp đến hạn* lên đầu danh sách kèm thanh tiến độ hoàn thành và khung duyệt bản nháp phản hồi.

### 3.4. Nhịp tin nhắn & Kết nối đa kênh (Message Observatory & OAuth)
- Trang **Thống kê** trực quan hóa tổng số tin nhắn đã đồng bộ, tỷ lệ phân bổ theo từng ứng dụng và số thư chưa đọc.
- Hỗ trợ kết nối OAuth 2.0 (có PKCE & mã hóa token) với **Gmail** (`gmail.readonly`) và **Microsoft Teams** (`Chat.Read` qua Microsoft Graph), cùng màn hình hướng dẫn tích hợp cho **Zalo OA** và **Facebook Messenger**.

---

## 4. Kiến trúc & Công nghệ (Tech Stack)

| Thành phần | Công nghệ sử dụng |
|---|---|
| **Frontend & Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **Giao diện & Biểu tượng** | Tailwind CSS, Lucide Icons, Font Be Vietnam Pro |
| **Cơ sở dữ liệu & Phiên đăng nhập** | Node.js Built-in SQLite (`node:sqlite`), mật khẩu băm bằng `scrypt`, session cookie `HttpOnly` + giới hạn số lần đăng nhập sai |
| **Tích hợp kênh (OAuth)** | OAuth 2.0 + PKCE cho Google (Gmail API) & Microsoft Entra (Graph API), token được mã hóa trước khi lưu vào SQLite |
| **AI Assistant** | OpenAI Responses API (`/api/inbox-assistant`) + chế độ tra cứu demo cục bộ |

---

## 5. Luồng trải nghiệm người dùng (User Flow)

1. **Đăng ký / Đăng nhập:** Tạo tài khoản nhanh tại `/register` hoặc đăng nhập tại `/login`.
2. **Kết nối kênh (`/connect`):** Cấp quyền OAuth cho Gmail / Teams hoặc vào thẳng không gian làm việc với dữ liệu mẫu.
3. **Đọc & Hỏi đáp:** Xem **Tóm tắt hôm nay**, lọc tin nhắn trong **Hộp thư hợp nhất**, hoặc hỏi trực tiếp **Life AI** và nhảy tới đúng tin nhắn nguồn.
4. **Xử lý công việc:** Chuyển tin nhắn thành **Tác vụ**, kiểm tra cảnh báo trùng lịch/deadline, chỉnh sửa và duyệt bản nháp phản hồi.
5. **Theo dõi tổng quan:** Kiểm tra phân bổ tin nhắn và trạng thái kết nối các kênh tại mục **Thống kê** và **Kênh**.

---

## 6. Định hướng phát triển (Roadmap)

- **Mở rộng kênh thời gian thực:** Hoàn thiện webhook & đồng bộ hai chiều cho Zalo Official Account, Facebook Messenger, Slack và Telegram.
- **Hành động có kiểm soát (Actionable AI):** Cho phép gửi trực tiếp bản nháp phản hồi ra ứng dụng gốc sau khi người dùng xác nhận duyệt.
- **Đồng bộ lịch tự động:** Kết nối Google Calendar / Outlook Calendar để tự động khóa lịch khi phát hiện lịch hẹn trong tin nhắn.
- **Tối ưu bảo mật & đa thiết bị:** Xác minh email, khôi phục mật khẩu và đồng bộ trạng thái đọc/tác vụ tập trung trên server.
