# Life inbox — Tài liệu Hướng dẫn sử dụng & Cài đặt (theo quy trình thực tế)

> **Truy cập trực tiếp (Live HTTPS):** https://lifeinbox.gdev.id.vn  
> **Tải bản in đầy đủ (6 trang, có mũi tên chỉ dẫn trên từng màn hình):** [Life-inbox-Huong-dan-su-dung.pdf](./Life-inbox-Huong-dan-su-dung.pdf) · [Life-inbox-Huong-dan-su-dung.docx](./Life-inbox-Huong-dan-su-dung.docx)

---

## Mục lục theo quy trình sử dụng

1. [Bước 1: Tạo tài khoản & Đăng nhập (`/register`, `/login`)](#bước-1-tạo-tài-khoản--đăng-nhập-register-login)
2. [Bước 2: Kết nối kênh & Cấp quyền chỉ đọc OAuth 2.0 (`/connect`)](#bước-2-kết-nối-kênh--cấp-quyền-chỉ-đọc-oauth-20-connect)
3. [Bước 3: Hộp thư hợp nhất, Quyền AI & Chat với Life AI (`/`)](#bước-3-hộp-thư-hợp-nhất-quyền-ai--chat-với-life-ai-)
4. [Bước 4: Đọc Email HTML chuẩn như Gmail & Soạn nháp với AI](#bước-4-đọc-email-html-chuẩn-như-gmail--soạn-nháp-với-ai)
5. [Bước 5: Quản lý Tác vụ, Gợi ý Jira 1 chiều & Soạn lịch AI 14 ngày](#bước-5-quản-lý-tác-vụ-gợi-ý-jira-1-chiều--soạn-lịch-ai-14-ngày)
6. [Bước 6: Theo dõi Thống kê (`Nhịp tin nhắn`) & Cấu hình Setup / Config](#bước-6-theo-dõi-thống-kê-nhịp-tin-nhắn--cấu-hình-setup--config)

---

## Bước 1: Tạo tài khoản & Đăng nhập (`/register`, `/login`)

Mở trình duyệt và truy cập **https://lifeinbox.gdev.id.vn**. Hệ thống tự chuyển đến màn hình **Đăng nhập** nếu bạn chưa có phiên làm việc.

![Màn hình đăng nhập Life inbox](./images/guide/step-01-login.png)

1. **① Nhập Email & Mật khẩu:** Điền thông tin đăng nhập; bấm biểu tượng con mắt để xem nhanh mật khẩu vừa nhập.
2. **② Bấm Đăng nhập →:** Phiên làm việc lưu qua cookie `HttpOnly` an toàn trong 7 ngày và giới hạn thử sai liên tiếp.
3. **③ Tạo tài khoản mới (`/register`):** Nếu chưa có tài khoản, bấm **Tạo tài khoản**, điền Họ tên, Email và Mật khẩu (tối thiểu 8 ký tự) để đăng nhập ngay. Bên dưới có sẵn liên kết tới `/about` (Giới thiệu) và `/privacy` (Quyền riêng tư).

---

## Bước 2: Kết nối kênh & Cấp quyền chỉ đọc OAuth 2.0 (`/connect`)

Sau khi đăng nhập (hoặc mở tab **Kênh** bất kỳ lúc nào), bạn cấp quyền chỉ đọc cho từng nền tảng qua OAuth 2.0 chính thức:

![Màn hình kết nối kênh](./images/guide/step-02-connect.png)

1. **① Nhóm Email (`Gmail`, `Outlook`):** Bấm từng kênh để đăng nhập Google/Microsoft và cấp quyền chỉ đọc. *(Microsoft Teams tự hiển thị khi cấu hình Microsoft Entra cho tài khoản tổ chức/trường học.)*
2. **② Nhóm Công việc (`Slack`, `Jira & Confluence Cloud`):** Slack đồng bộ các kênh/tin nhắn bạn có quyền xem; Jira & Confluence dùng chung Atlassian OAuth 2.0 (3LO).
3. **③ Vào hộp thư:** Bấm **Vào hộp thư →** sau khi kết nối (hoặc bỏ qua để xem giao diện trước).

### Kết nối Jira & Confluence Cloud (1 lần cấp quyền cho cả 2)

![Cấp quyền Jira và Confluence Cloud](./images/guide/step-03-connect-atlassian.png)

1. **① Chọn tài khoản có quyền vào site `*.atlassian.net`:** Nếu site bật cả Jira lẫn Confluence, hệ thống tự động kết nối đồng thời cả hai kênh (và tự đồng bộ xoay vòng refresh token giữa Jira ↔ Confluence).
2. **② Bấm Tiếp tục đến Atlassian → Accept:** Khi muốn dừng đồng bộ, quay lại `/connect/atlassian` và bấm **Ngắt kết nối** để xóa sạch token và dữ liệu đã đồng bộ.

---

## Bước 3: Hộp thư hợp nhất, Quyền AI & Chat với Life AI (`/`)

Màn hình chính đặt **Hộp thư hợp nhất** (trái) song song với **Trợ lý Life AI** (phải):

![Hộp thư hợp nhất và Life AI](./images/guide/step-04-inbox-ai.png)

1. **① Điều hướng & Tìm nhanh (`Ctrl + K` / `Cmd + K`):** Chuyển nhanh giữa *Hộp thư*, *Thống kê*, *Tác vụ*, *Kênh*, xem *Thông báo* chưa đọc và tìm tức thì toàn bộ tin nhắn lẫn tác vụ.
2. **② Làm mới & Quyền AI theo kênh:**
   - Bấm **Làm mới** để đồng bộ ngay tin mới từ các kênh đã kết nối.
   - Bấm **Quyền AI** để bật/tắt kênh nào được phép gửi dữ liệu sang Gemini/OpenAI *(mặc định tắt để đảm bảo quyền riêng tư)*.
3. **③ Lọc trạng thái & Ứng dụng:** Lọc *Tất cả / Chưa đọc / Đã đọc*, tìm từ khóa hoặc lọc riêng từng ứng dụng (`Gmail`, `Outlook`, `Slack`, `Jira Cloud`, `Confluence Cloud`).
4. **④ Chat với Life AI & Tra cứu Confluence CQL:**
   - Nhập câu hỏi tiếng Việt (`Enter` để gửi, `Shift + Enter` xuống dòng), hỗ trợ lưu tối đa **30 phiên chat** trong nút **Lịch sử**.
   - Bấm thẻ **Tin nhắn liên quan** để hộp thư tự cuộn và đánh dấu đúng tin gốc bên trái.
   - Khi hỏi về *tài liệu / quy trình / spec / SOP* (đã bật Quyền AI cho Confluence), Life AI tự truy vấn CQL lấy **top 3 trang Confluence** kèm thẻ link mở thẳng trang gốc.

**Gợi ý câu hỏi hiệu quả:**
- *“Tóm tắt các tin nhắn chưa đọc quan trọng nhất hôm nay.”*
- *“Lập bảng các issue Jira của mình gồm mã, tiêu đề, hạn, độ ưu tiên, sắp theo hạn tăng dần.”*
- *“Tìm tài liệu quy trình bàn giao trên Confluence và cho biết Linh hẹn họp lúc mấy giờ?”*

---

## Bước 4: Đọc Email HTML chuẩn như Gmail & Soạn nháp với AI

Khi bấm vào một dòng tin nhắn, Life inbox tự hiển thị theo đúng 1 trong 3 bố cục gốc (**Email HTML**, **Chat**, **Work-item**):

![Đọc Email HTML chuẩn như Gmail và Soạn nháp với AI](./images/guide/step-05-email-html.png)

1. **① Soạn nháp với AI (`Gmail`, `Outlook`):** Bấm **Soạn nháp với AI** để Gemini viết câu trả lời theo ngữ cảnh thư; có thể nhập thêm ý chính, sửa lại rồi sao chép (ứng dụng **không tự gửi thư**).
2. **② Hiển thị Email HTML chuẩn Gmail:** Giữ nguyên bảng, logo, badge ngày cam/đỏ và đường link gọn gàng bên trong `iframe` sandbox không chạy script (chống XSS). Các email đã đồng bộ từ trước cũng tự động nạp HTML khi bạn bấm mở.
3. **③ Đối chiếu song song với Life AI:** Khung Life AI bên phải luôn giữ nguyên mạch hội thoại giúp bạn vừa đọc email vừa đối chiếu thông tin từ Slack, Jira hay Confluence.

---

## Bước 5: Quản lý Tác vụ, Gợi ý Jira 1 chiều & Soạn lịch AI 14 ngày

Chuyển sang tab **Tác vụ** để gom việc cần làm theo múi giờ Việt Nam (**UTC+7**):

![Quản lý Tác vụ và phát hiện trùng lịch](./images/guide/step-06-tasks.png)

1. **① Phát hiện Trùng lịch & Quá hạn:** Tự đẩy lên đầu và gắn nhãn đỏ khi 2 lịch hẹn xuyên kênh cách nhau `< 30 phút` hoặc Deadline `≤ 24h` / quá hạn.
2. **② Bộ công cụ AI trên thanh Tác vụ:**
   - **Tạo tác vụ từ hộp thư:** Gemini đọc tối đa 24 tin chưa quét từ các kênh đã bật *Quyền AI* để trích đầu việc & lịch hẹn kèm ước lượng phút (`15–180 phút`).
   - **+ Thêm tác vụ:** Tạo thủ công *Hạn hoàn thành* hoặc *Lịch hẹn*.
3. **③ Gợi ý Jira 1 chiều & Duyệt bản nháp:** Xác nhận gợi ý Deadline từ `duedate` trên banner Jira (không ghi ngược về Jira), xem lại **Tin nhắn nguồn** và duyệt **Bản nháp phản hồi** (*Human-in-the-loop*).

### Hộp thoại Soạn lịch AI 14 ngày

![Hộp thoại Soạn lịch AI 14 ngày](./images/guide/step-07-schedule.png)

1. **① Chọn khung giờ làm việc hằng ngày:** Mặc định `08:00 – 18:00` theo giờ Việt Nam (`UTC+7`).
2. **② Xem trước lịch đề xuất 14 ngày:** AI tự xếp các tác vụ chưa có giờ vào khoảng trống quanh lịch hẹn cố định và đánh dấu rõ mục trùng lịch hẹn.
3. **③ Bấm Áp dụng lịch:** Gắn khung giờ làm việc đề xuất vào từng tác vụ.

---

## Bước 6: Theo dõi Thống kê (`Nhịp tin nhắn`) & Cấu hình Setup / Config

![Màn hình Thống kê Nhịp tin nhắn](./images/guide/step-08-stats.png)

1. **① Tổng quan Nhịp tin nhắn:** Theo dõi tổng số tin đã tải, số mục chưa đọc và thanh phân bổ theo từng ứng dụng.
2. **② Chi tiết từng ứng dụng:** Bấm vào từng thẻ để xem riêng tin của kênh đó, soạn bản nháp email hoặc đi tới trang kết nối/kết nối lại.

### Bảng cấu hình OAuth & Biến môi trường (`.env.local` / Railway Variables)

| Thành phần | Biến môi trường | Redirect URI (Production) | Quyền (Scopes) & Lưu ý |
|---|---|---|---|
| **Lõi & Mã hóa** | `LIFE_INBOX_PUBLIC_ORIGIN`<br>`LIFE_INBOX_OAUTH_KEY` (32B base64)<br>`LIFE_INBOX_DB` hoặc `TURSO_*` | `https://lifeinbox.gdev.id.vn`<br>*(Local: `http://localhost:3000`)* | Đặt đúng domain truy cập để cookie phiên & OAuth callback khớp nhau. |
| **Gmail** | `LIFE_INBOX_GOOGLE_CLIENT_ID`<br>`LIFE_INBOX_GOOGLE_CLIENT_SECRET` | `https://lifeinbox.gdev.id.vn/api/oauth/gmail/callback` | `gmail.readonly`. App ở chế độ Testing nhớ thêm email vào **Test users**. |
| **Outlook & Teams** | `LIFE_INBOX_MICROSOFT_CLIENT_ID`<br>`LIFE_INBOX_MICROSOFT_CLIENT_SECRET`<br>`LIFE_INBOX_MICROSOFT_PERSONAL_ONLY` | `.../api/oauth/outlook/callback`<br>`.../api/oauth/teams/callback` | `Mail.Read`, `User.Read`, `offline_access` (+ `Chat.Read` cho Teams tổ chức). Đặt `PERSONAL_ONLY=1` để dùng Outlook cá nhân và ẩn Teams. |
| **Slack** | `LIFE_INBOX_SLACK_CLIENT_ID`<br>`LIFE_INBOX_SLACK_CLIENT_SECRET` | `https://lifeinbox.gdev.id.vn/api/oauth/slack/callback` | User Token Scopes: `channels/groups/im/mpim:read` & `:history`, `users:read`. |
| **Jira & Confluence** | `LIFE_INBOX_ATLASSIAN_CLIENT_ID`<br>`LIFE_INBOX_ATLASSIAN_CLIENT_SECRET` | `https://lifeinbox.gdev.id.vn/api/oauth/atlassian/callback` | Jira: `read:jira-work`, `read:jira-user`.<br>Confluence: `read:confluence-content.all`, `search:confluence`, `read:confluence-user`. |
| **Life AI** | `GEMINI_API_KEY`<br>`LIFE_INBOX_GEMINI_MODEL`<br>`OPENAI_API_KEY` *(tùy chọn)* | *Không cần callback* | Dùng chung `GEMINI_API_KEY` cho chat streaming, trích tác vụ, soạn lịch 14 ngày & soạn nháp email. |

- Xem chi tiết từng bước đăng ký app tại các console trong [ENV_SETUP.md](./ENV_SETUP.md) và [SETUP_GUIDELINE.md](./SETUP_GUIDELINE.md).
