# Life inbox · Hackathon MoMo

Life inbox là bản demo trợ lý cá nhân tập trung tin nhắn từ Microsoft Teams, Zalo, Email và Messenger vào một không gian làm việc.

## Chạy local

Yêu cầu Node.js 22.13 trở lên.

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở http://localhost:3000. Trên macOS hoặc Linux, dùng `npm` thay cho `npm.cmd`.

## Tài liệu dự án

- [docs/INTRODUCTION.md](./docs/INTRODUCTION.md) (và [INTRO.md](./INTRO.md)): Tài liệu giới thiệu sản phẩm — bài toán, giải pháp, tính năng đã triển khai, sơ đồ kiến trúc và định hướng phát triển.
- [docs/CHANNEL_INTEGRATION.md](./docs/CHANNEL_INTEGRATION.md): Kiến trúc connector chung cho 9+ nguồn kênh (Gmail, Outlook, Teams, Slack, Telegram, Jira Cloud, Confluence Cloud, Zalo Bot, Messenger Page), lược đồ SQLite, API routes và quy tắc đồng bộ/bảo mật.
- [docs/SETUP_GUIDELINE.md](./docs/SETUP_GUIDELINE.md): Guideline cài đặt & kết nối từng kênh (bản chia sẻ an toàn, không chứa key/secret).
- [docs/ENV_SETUP.md](./docs/ENV_SETUP.md) & [.env.example](./.env.example): Hướng dẫn đăng ký OAuth/MTProto/Webhook từng kênh và checklist trước buổi thi.

## Tài khoản và kết nối kênh

Tạo tài khoản ở `/register` hoặc đăng nhập ở `/login`, sau đó mở từng kênh tại `/connect` để cấp quyền. Nút vào hộp thư mở dữ liệu mẫu.

Tài khoản, phiên đăng nhập và lựa chọn kênh được lưu trên server bằng SQLite. File mặc định là `.data/life-inbox.sqlite`. Có thể đặt biến môi trường `LIFE_INBOX_DB` để dùng một đường dẫn khác. Cần Node.js 22.13 trở lên để dùng SQLite tích hợp. Bản demo local chưa có xác minh email hoặc khôi phục mật khẩu.

### OAuth cho Gmail và Microsoft Teams

Đặt `LIFE_INBOX_PUBLIC_ORIGIN` là origin HTTPS đã đăng ký, hoặc `http://localhost:3000` khi thử trên máy. Mở Life inbox qua đúng origin này. Tạo `LIFE_INBOX_OAUTH_KEY` bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` để mã hóa token trong SQLite.

| Kênh | Biến cấu hình | Redirect URI |
|---|---|---|
| Gmail | `LIFE_INBOX_GOOGLE_CLIENT_ID`, `LIFE_INBOX_GOOGLE_CLIENT_SECRET` | `<origin>/api/oauth/gmail/callback` |
| Teams | `LIFE_INBOX_MICROSOFT_CLIENT_ID`, `LIFE_INBOX_MICROSOFT_CLIENT_SECRET` | `<origin>/api/oauth/teams/callback` |

Bật Gmail API, đăng ký quyền `gmail.readonly` và thêm người dùng thử nghiệm trong Google Cloud. Với Teams, đăng ký ứng dụng Entra hỗ trợ tài khoản cơ quan hoặc trường học và cấp quyền Graph `Chat.Read` dạng delegated. Chỉ lưu bí mật trong môi trường server, ví dụ `.env.local`.

Cấp quyền thành công ghi nhận kết nối và lưu token mã hóa. Hộp thư tải tin thật qua `/api/messages` cho Gmail và Teams; chỉ hiện bộ lọc của app đã kết nối. Zalo Official Account và Messenger của Trang Facebook hiện có màn hình hướng dẫn tích hợp riêng.

## Thử giao diện

1. Mở tóm tắt hôm nay, chọn một tin ưu tiên và xem nội dung nguồn.
2. Dùng bộ lọc kênh trong Hộp thư hoặc nhấn Ctrl+K / Cmd+K để tìm.
3. Tạo tác vụ từ tin nhắn, hoặc thêm trực tiếp trong mục Tác vụ.
4. Mở Bản nháp từ Life inbox, sửa nội dung và duyệt để hoàn thành tác vụ.

Hộp thư mặc định sử dụng tin nhắn thật. Chọn “Xem dữ liệu mẫu” để thử giao diện với Gmail, Slack và Telegram; chọn “Về tin nhắn thật” để thoát. Hai nguồn không được trộn. Trạng thái đã đọc được lưu trên trình duyệt theo tài khoản; thao tác này không đánh dấu đã đọc trên app nguồn. Tác vụ và bản nháp hiện là tính năng demo.

## Kiểm tra

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Ứng dụng dùng Next.js App Router, TypeScript và Tailwind CSS. `GET /api/health` kiểm tra tiến trình Next.js. Dữ liệu mẫu nằm trong `src/app/workspace-data.ts`.


## Phát triển hộp thư hợp nhất

- `src/app/inbox-data.ts`: contract `InboxData`, `InboxApp`, `InboxMessage` và `mockInbox` với 5 tin nhắn mẫu.
- `src/app/unified-inbox.tsx`: giao diện độc lập với danh sách nhà cung cấp. Bộ lọc lấy từ `data.apps`; tin nhắn liên kết qua `appId`. App không có logo dùng chữ cái đầu.
- `MessageAnalytics` chuyển kết quả đồng bộ vào contract qua `onInboxData`. Có thể thêm adapter cho app mới mà không sửa bộ lọc hay hàng tin nhắn trong `UnifiedInbox`.
- Mock Slack/Telegram chỉ dùng để phát triển UI; chưa có adapter OAuth cho hai app này. Gmail/Teams sử dụng kết nối OAuth đã cấu hình.


## Chi tiết hội thoại và Life AI

Hộp thư hiện dùng `mockInbox` làm nguồn chính. App email dùng bố cục thư; app chat dùng `conversation` (các lượt có sender, text, time, outgoing). Mock Messenger có hội thoại hai chiều để kiểm tra giao diện.

Life AI hiển thị cạnh hộp thư theo hai cột bằng nhau trên desktop. Chat mới và lịch sử lưu tối đa 30 phiên trong localStorage theo ID tài khoản, trên trình duyệt hiện tại. Nguồn trích dẫn cuộn vùng tin nhắn tới đúng hàng và đánh dấu, kể cả khi tin đang bị bộ lọc ẩn.

- Không có `OPENAI_API_KEY`: trả lời tra cứu bằng từ khóa trên mock data, có nguồn. Đây là chế độ demo, không phải mô hình AI.
- Có `OPENAI_API_KEY`: route server `/api/inbox-assistant` sử dụng Responses API. `LIFE_INBOX_AI_MODEL` mặc định `gpt-4.1-mini`. API key chỉ đặt ở môi trường server. Request chứa lịch sử 12 lượt gần nhất và nội dung mock để hỏi đáp có ngữ cảnh.
- API yêu cầu đăng nhập. Preview chưa đăng nhập chỉ có thể tra cứu bộ mock công khai phía client. Khi chuyển sang nguồn thật, phải thay nguồn server bằng dữ liệu đã xác thực theo `user.id`, đồng bộ cùng nguồn của UI và bỏ fallback preview.
- Giao diện hội thoại chỉ đọc, không gửi phản hồi ra các app.
