# Life inbox — Tài liệu Hướng dẫn sử dụng & Cài đặt (theo quy trình thực tế)

> **Truy cập trực tiếp (Live HTTPS):** https://lifeinbox.gdev.id.vn  
> **Tải bản in đầy đủ (9 trang, 13 ảnh có mũi tên chỉ dẫn từng cú click cho từng kênh):** [Life-inbox-Huong-dan-su-dung.pdf](./Life-inbox-Huong-dan-su-dung.pdf) · [Life-inbox-Huong-dan-su-dung-v2.docx](./Life-inbox-Huong-dan-su-dung-v2.docx)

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

## Bước 2: Kết nối & Cấp quyền chi tiết từng kênh OAuth 2.0 (`/connect`)

Sau khi đăng nhập lần đầu (hoặc bấm tab **Kênh** trên thanh trái bất kỳ lúc nào), bạn sẽ vào trang **Kết nối kênh** (`/connect`):

![Màn hình kết nối kênh](./images/guide/step-02-connect.png)

Dưới đây là hướng dẫn **từng cú click cho từng kênh**:

### 2.1. Kết nối Gmail (Google OAuth 2.0 + PKCE)

![Màn hình đăng nhập Google cho Gmail](./images/guide/step-02b-gmail-oauth.png)

1. **Click 1 — Nhấn `Gmail` trên `/connect`:** Trình duyệt mở trang **Đăng nhập bằng Google** (`Tiếp tục tới gdev.id.vn`), hoặc màn hình **Chọn tài khoản** nếu trình duyệt đã đăng nhập sẵn Google.
2. **Click 2 — Chọn tài khoản Gmail (hoặc nhập email → bấm `Tiếp theo`):** Nhập mật khẩu / xác minh 2 bước nếu Google yêu cầu.
3. **Click 3 — Cấp quyền chỉ đọc Gmail:**
   - Nếu ứng dụng đang ở chế độ Testing và Google hiện cảnh báo *"Google chưa xác minh ứng dụng này"*, bấm **Nâng cao (Advanced)** → **Đi tới gdev.id.vn**.
   - Tại màn hình xin quyền *"Xem email và cài đặt Gmail của bạn"* (`gmail.readonly`), tick ô đồng ý → bấm **Tiếp tục (Continue)**.
4. **Kết quả:** Tự động quay về `/connect?outcome=connected`, hiện **`✓ Đã cấp quyền cho Life inbox.`** và dòng **Gmail** đổi thành **`✓ Đã kết nối`**.

---

### 2.2. Kết nối Outlook & Microsoft Teams (Microsoft Entra OAuth 2.0)

![Màn hình đăng nhập Microsoft cho Outlook và Teams](./images/guide/step-02d-microsoft-oauth.png)

1. **Click 1 — Nhấn `Outlook` (hoặc `Microsoft Teams`) trên `/connect`:** Mở trang **Đăng nhập Microsoft** (`login.microsoftonline.com`).
2. **Click 2 — Nhập email Microsoft → bấm `Tiếp theo` → Nhập mật khẩu:**
   - **Outlook:** hỗ trợ cả tài khoản cá nhân (`@outlook.com`, `@hotmail.com`, `@live.com`) lẫn tài khoản công ty/trường học.
   - **Microsoft Teams:** chỉ hỗ trợ tài khoản công ty/trường học Microsoft 365 có giấy phép Teams.
3. **Click 3 — Màn hình `Permissions requested` → bấm `Accept` (Chấp nhận):** Cấp quyền chỉ đọc `Mail.Read` (Outlook) hoặc `Chat.Read` (Teams).
4. **Kết quả:** Tự động quay về `/connect?outcome=connected` và dòng kênh chuyển sang **`✓ Đã kết nối`**.

---

### 2.3. Kết nối Slack (Slack OAuth v2)

![Màn hình đăng nhập Slack Workspace](./images/guide/step-02c-slack-oauth.png)

1. **Click 1 — Nhấn `Slack` trên `/connect`:** Mở trang **Sign in to your workspace** (`slack.com`).
2. **Click 2 — Nhập URL Workspace → bấm `Continue`:** Nhập tên workspace (ví dụ `ten-nhom.slack.com`; nếu quên bấm *Find your workspaces*) → đăng nhập tài khoản Slack của bạn.
3. **Click 3 — Màn hình cấp quyền đọc Slack → bấm `Allow`:** Cho phép đọc các kênh công khai, nhóm riêng & tin nhắn trực tiếp bạn có quyền xem (`channels/groups/im/mpim:read & :history`, `users:read`).
4. **Kết quả:** Tự động quay về `/connect?outcome=connected` và dòng **Slack** đổi sang **`✓ Đã kết nối`**.

---

### 2.4. Kết nối Jira & Confluence Cloud (Atlassian OAuth 2.0 3LO)

![Cấp quyền Jira và Confluence Cloud](./images/guide/step-03-connect-atlassian.png)

![Trang đăng nhập Atlassian OAuth](./images/guide/step-03b-atlassian-oauth.png)

1. **Click 1 — Nhấn `Jira & Confluence Cloud` trên `/connect`:** Mở trước màn hình hướng dẫn `/connect/atlassian` nhắc chọn tài khoản truy cập được site `*.atlassian.net`.
2. **Click 2 — Bấm `Tiếp tục đến Atlassian ↗`:** Mở trang đăng nhập Atlassian (`id.atlassian.com`).
3. **Click 3 — Đăng nhập tài khoản Atlassian:** Nhập email → bấm **Continue** (hoặc chọn đăng nhập nhanh bằng Google / Microsoft / Apple / Slack).
4. **Click 4 — Chọn site & bấm `Accept`:** Ở màn hình tiếp theo, chọn đúng site `*.atlassian.net` tại ô **Use app on** → xem danh sách quyền chỉ đọc Jira + Confluence → bấm **Accept**.
5. **Kết quả:** Một lần cấp quyền duy nhất sẽ tự động kích hoạt **cả Jira Cloud lẫn Confluence Cloud** (nếu site có bật cả hai), tự đồng bộ xoay vòng refresh token giữa 2 kênh và quay về `/connect?outcome=connected`.

---

### 2.5. Kết quả sau khi cấp quyền — Trạng thái `✓ Đã kết nối` & Ngắt kết nối

![Trạng thái đã kết nối sau khi cấp quyền](./images/guide/step-03c-connect-done.png)

1. **① Thông báo thành công:** Hiện dòng **`✓ Đã cấp quyền cho Life inbox.`** ngay dưới tiêu đề *(nếu ở bước OAuth bạn bấm Hủy, màn hình sẽ báo "Bạn đã hủy cấp quyền. Bạn có thể thử lại bất cứ lúc nào.")*.
2. **② Trạng thái từng kênh:**
   - **`✓ Đã kết nối`:** Token đã lưu mã hóa AES-256-GCM và sẵn sàng đồng bộ.
   - **`⚠ Cần kết nối lại`:** Token hết hạn (ví dụ Gmail Testing sau 7 ngày) hoặc bị thu hồi — bấm trực tiếp vào kênh đó để cấp quyền lại mà không trùng dữ liệu.
   - **`Chưa cấu hình`:** Chưa điền biến môi trường Client ID/Secret trên server (xem Bước 6).
   - **Ngắt kết nối:** Mở lại trang kênh (ví dụ `/connect/atlassian`) và bấm nút đỏ **`Ngắt kết nối`** để xóa sạch token và dữ liệu đã đồng bộ của kênh đó.
3. **③ Bấm `Vào hộp thư →`:** Vào màn hình chính (`/`), hệ thống tự động gọi đồng bộ tin nhắn từ tất cả các kênh có nhãn **`✓ Đã kết nối`**.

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
