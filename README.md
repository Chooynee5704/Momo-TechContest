# Life inbox · Hackathon MoMo

Life inbox là trợ lý cá nhân tập trung tin nhắn và đầu việc từ Gmail, Outlook, Microsoft Teams, Slack, Jira Cloud và Confluence Cloud vào một không gian làm việc.

- **Bản chạy trực tiếp (HTTPS):** https://lifeinbox.gdev.id.vn

## Chạy local

Yêu cầu Node.js 22.13 trở lên.

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở http://localhost:3000. Trên macOS hoặc Linux, dùng `npm` thay cho `npm.cmd`.

## Tài liệu dự án

- [Giới thiệu sản phẩm](./docs/INTRODUCTION.md) và [giới thiệu dự án](./INTRO.md).
- [Kiến trúc connector](./docs/CHANNEL_INTEGRATION.md), [hướng dẫn kết nối](./docs/SETUP_GUIDELINE.md) và [hướng dẫn biến môi trường](./docs/ENV_SETUP.md).
- [Hướng dẫn sử dụng chi tiết theo flow](./docs/USER_GUIDE.md) ([PDF](./docs/Life-inbox-Huong-dan-su-dung.pdf) · [Word](./docs/Life-inbox-Huong-dan-su-dung.docx)).

## Kết nối tài khoản của bạn

Tạo tài khoản Life inbox ở /register, rồi chọn từng provider trong /connect. Mỗi provider sẽ mở trang đăng nhập chính thức để bạn cấp quyền chỉ đọc. Các token được mã hóa trong SQLite và gắn với tài khoản Life inbox đăng nhập.

| Provider | Quyền đọc | Callback tại origin cấu hình |
|---|---|---|
| Gmail | Email qua gmail.readonly. App OAuth ở Testing cần thêm test users. | /api/oauth/gmail/callback |
| Outlook | Nội dung email cá nhân, công ty hoặc trường học qua Mail.Read. | /api/oauth/outlook/callback |
| Teams | Chat 1–1 và chat nhóm với tài khoản cơ quan hoặc trường học qua Chat.Read. | /api/oauth/teams/callback |
| Slack | Tin nhắn trong các hội thoại mà người dùng được phép truy cập. HTTP localhost cần bật PKCE trong Slack App. | /api/oauth/slack/callback |
| Jira & Confluence | Issue, bình luận Jira và trang Confluence (mention 7 ngày + tra cứu CQL trong Life AI) qua `read:jira-work`, `read:jira-user`, `read:confluence-content.all`, `search:confluence`, `read:confluence-user`. | /api/oauth/atlassian/callback |

Đặt origin và OAuth client theo [.env.example](./.env.example). Token do từng người cấp quyền được lưu ở .data/life-inbox.sqlite. Dùng LIFE_INBOX_DB để chỉ định một đường dẫn khác.

Trên Vercel, đặt `CRON_SECRET` ở môi trường Production để chạy báo cáo dữ liệu Jira hằng ngày. Báo cáo dùng một kết nối Jira đang hoạt động. Có thể đặt `LIFE_INBOX_JIRA_REPORTER_USER_ID` thành ID người dùng Life Inbox đã kết nối bằng tài khoản sở hữu ứng dụng Atlassian để ưu tiên kết nối đó.

## Thử giao diện

1. Mở tóm tắt hôm nay, chọn một tin ưu tiên và xem nội dung nguồn.
2. Dùng bộ lọc kênh trong Hộp thư hoặc nhấn Ctrl+K / Cmd+K để tìm.
3. Mở Tác vụ và chọn **Tạo tác vụ từ hộp thư** để Gemini tìm việc trong hộp thư. Mỗi lần đọc tối đa 24 tin chưa quét từ các kênh đã bật AI. Danh sách ban đầu trống. Bạn cũng có thể thêm tác vụ thủ công.
4. Bấm **Soạn lịch** để Life AI ưu tiên và ước lượng tác vụ, kể cả việc chưa có thời gian. Xem lại lịch theo khung giờ mong muốn rồi bấm **Áp dụng lịch**.
5. Mở Bản nháp từ Life inbox, sửa nội dung và duyệt để hoàn thành tác vụ.

Hộp thư, tìm kiếm và thống kê hiển thị tin nhắn đã đồng bộ từ tài khoản kết nối. Bấm **Làm mới** để đồng bộ lại. Trạng thái đã đọc áp dụng trong Life inbox. Tác vụ và bản nháp lưu trên trình duyệt theo tài khoản.

## Kiểm tra

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Ứng dụng dùng Next.js App Router, TypeScript và Tailwind CSS. `GET /api/health` kiểm tra tiến trình Next.js.


## Life AI

Life AI hiển thị cạnh hộp thư theo hai cột bằng nhau trên desktop. Chat mới và lịch sử lưu tối đa 30 phiên trong localStorage theo ID tài khoản, trên trình duyệt hiện tại. Nguồn trích dẫn cuộn vùng tin nhắn tới đúng hàng và đánh dấu, kể cả khi tin đang bị bộ lọc ẩn.

- Đặt `GEMINI_API_KEY` trong `.env.local` và bật từng kênh trong **Hộp thư → Quyền AI**. Life AI dùng chung khóa này cho chat, tạo tác vụ, soạn lịch và soạn nháp email. Model mặc định là `gemini-3.5-flash-lite`, có thể thay bằng `LIFE_INBOX_GEMINI_MODEL`. Phản hồi Markdown hiện ngay khi server nhận từng phần. Tin nhắn trích dẫn hiện sau khi luồng hoàn tất.
- Khi chưa cấu hình Gemini, Life AI dùng OpenAI nếu có `OPENAI_API_KEY` và dùng tra cứu từ khóa nếu chưa có key của cả hai nhà cung cấp. `LIFE_INBOX_AI_MODEL` mặc định là `gpt-4.1-mini` cho OpenAI. Hai nhà cung cấp nhận tối đa 12 lượt hội thoại gần nhất cùng dữ liệu từ hộp thư đang chọn.
- Để đọc dữ liệu thật, mở Hộp thư → Quyền AI và bật từng kênh đã kết nối. Gemini đọc các mục đã đồng bộ trong phạm vi quyền của tài khoản.
- Giao diện hội thoại chỉ đọc, không gửi phản hồi ra các app.
- Mở thư Gmail hoặc Outlook và chọn **Soạn nháp với AI** để Gemini viết câu trả lời. Sau khi bật **Quyền AI** cho kênh, bạn có thể sửa và sao chép bản nháp ngay trong màn đọc thư.
