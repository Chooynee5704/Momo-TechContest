import type { MessageLayout, WorkItemMeta } from "@/lib/connectors/types";

export type InboxApp = { id: string; name: string; logo?: string; account?: string };
export type ChatTurn = { id: string; sender: string; text: string; time: string; outgoing?: boolean };
export type InboxMessage = {
  id: string;
  appId: string;
  sender: string;
  context: string;
  time: string;
  sentAt?: string;
  title: string;
  body: string;
  summary: string;
  unread?: boolean;
  layout?: MessageLayout;
  sourceUrl?: string;
  meta?: WorkItemMeta;
  conversation?: ChatTurn[];
};
export type InboxData = { apps: InboxApp[]; messages: InboxMessage[]; loading: boolean; error: string };

// Development fixtures intentionally include apps outside the current OAuth registry.
// Never combine these messages with live account data.
export const mockInbox: InboxData = {
  loading: false, error: "",
  apps: [
    { id: "messenger", name: "Messenger", logo: "/brands/messenger.png", account: "An Nguyễn" },
    { id: "gmail", name: "Gmail", logo: "/brands/gmail.svg", account: "an@example.com" },
    { id: "slack", name: "Slack", logo: "/brands/slack.svg", account: "Product Studio" },
    { id: "telegram", name: "Telegram", logo: "/brands/telegram.svg", account: "An Nguyễn" },
  ],
  messages: [
    { id: "mock-6", appId: "messenger", sender: "Linh Phạm", context: "Tin nhắn trực tiếp", time: "10:05", title: "Hẹn trao đổi lúc 16:30", summary: "Linh đã gửi ghi chú và xác nhận lịch trao đổi chiều nay lúc 16:30.", body: "Linh đã gửi ghi chú. Hai bạn đã thống nhất trao đổi chiều nay lúc 16:30.", unread: true, conversation: [
      { id: "mc1", sender: "Linh Phạm", text: "An ơi, chiều nay mình trao đổi về bản demo nhé?", time: "09:54" },
      { id: "mc2", sender: "Bạn", text: "Được chứ! Khoảng 16:00 Linh có tiện không?", time: "09:56", outgoing: true },
      { id: "mc3", sender: "Linh Phạm", text: "Mình còn buổi review, dời sang 16:30 được không?", time: "09:58" },
      { id: "mc4", sender: "Bạn", text: "Oke, chốt 16:30 nhé. Linh gửi mình ghi chú trước nha.", time: "10:01", outgoing: true },
      { id: "mc5", sender: "Linh Phạm", text: "Mình gửi ghi chú rồi nhé. Có 3 phần: luồng kết nối, hộp thư hợp nhất và chatbot. Hẹn An lúc 16:30!", time: "10:05" },
    ] },
    { id: "mock-1", appId: "slack", sender: "Minh Anh", context: "Nhóm sản phẩm", time: "09:42", title: "Một vài cập nhật cho buổi demo chiều nay", summary: "Mình đã cập nhật luồng onboarding. An xem giúp phần kết nối tài khoản trước 14:00 nhé.", body: "Chào An,\n\nMình đã cập nhật luồng onboarding theo buổi review hôm qua. Phần kết nối tài khoản đã sẵn sàng để demo.\n\nAn xem giúp mình nội dung ở màn xác nhận trước 14:00 nhé. Mình sẽ tổng hợp lại cho cả nhóm vào đầu giờ chiều.", unread: true },
    { id: "mock-2", appId: "gmail", sender: "Thu Hà", context: "Đối tác · Hộp thư đến", time: "09:18", title: "Timeline triển khai & tài liệu bàn giao", summary: "Gửi bạn kế hoạch cho đợt thử nghiệm. Nhờ bạn xác nhận các mốc bàn giao trong hôm nay.", body: "Chào An,\n\nMình gửi lại kế hoạch triển khai cho đợt thử nghiệm. Các mốc chính gồm:\n• Thống nhất phạm vi và tài khoản thử nghiệm.\n• Kiểm tra luồng đồng bộ tin nhắn.\n• Review kết quả và bàn giao.\n\nBạn xác nhận giúp mình trong hôm nay nhé.\n\nCảm ơn bạn,\nThu Hà", unread: true },
    { id: "mock-3", appId: "telegram", sender: "Quang Huy", context: "Nhóm Hackathon", time: "08:56", title: "Deck pitching đã có bản mới", summary: "Mình đã thêm insight và mockup mới. Cả nhóm cùng xem slide 4 và 7 trước buổi review nhé.", body: "Mình đã cập nhật insight và mockup vào deck rồi. An xem slide 4 và 7 giúp mình nhé.\n\nBuổi review vẫn diễn ra lúc 15:30. Hẹn gặp cả nhóm!", unread: true },
    { id: "mock-4", appId: "slack", sender: "Bảo Trần", context: "Nhóm kỹ thuật", time: "08:30", title: "Luồng đồng bộ đã sẵn sàng để review", summary: "Đã bổ sung xử lý khi tài khoản hết hạn kết nối và trạng thái hộp thư trống.", body: "Mình đã bổ sung trạng thái tài khoản hết hạn và hộp thư trống.\n\nNhờ mọi người review giao diện trên mobile trước khi chốt bản demo.", unread: false },
    { id: "mock-5", appId: "gmail", sender: "Design Weekly", context: "Bản tin · Hộp thư đến", time: "Hôm qua", title: "Những chi tiết nhỏ làm nên một hộp thư tốt", summary: "Trong số này: phân cấp thông tin, khoảng trắng và cách thiết kế trạng thái chưa đọc.", body: "Một hộp thư tốt giúp người đọc biết đâu là điều cần chú ý.\n\nSố tuần này tập trung vào phân cấp thông tin, khoảng trắng và trạng thái chưa đọc. Hãy bắt đầu từ những chi tiết nhỏ nhất.", unread: false },
  ],
};
