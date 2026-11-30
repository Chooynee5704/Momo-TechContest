export const channels = {
  Teams: { label: "Microsoft Teams", logo: "/brands/teams.svg" },
  Zalo: { label: "Zalo", logo: "/brands/zalo.png" },
  Email: { label: "Gmail", logo: "/brands/gmail.svg" },
  Messenger: { label: "Messenger", logo: "/brands/messenger.png" },
} as const;

export type Channel = keyof typeof channels;

export type Message = {
  id: string;
  channel: Channel;
  appId?: string;
  sender: string;
  context: string;
  time: string;
  title: string;
  body: string;
  summary: string;
  priority?: boolean;
  unread?: boolean;
};

export const messages: Message[] = [
  { id: "m1", channel: "Teams", sender: "Minh Anh", context: "Nhóm sản phẩm", time: "09:42", title: "Chốt phạm vi bản demo thứ Sáu", body: "An ơi, chốt giúp mình phạm vi bản demo thứ Sáu trước 14:00 nhé. Mình đề xuất giữ luồng tổng hợp tin nhắn và tạo tác vụ. Tụi mình có thể để phần tích hợp lịch sang vòng sau.", summary: "Minh Anh cần bạn xác nhận hai luồng chính của bản demo trước 14:00.", priority: true },
  { id: "m2", channel: "Email", sender: "Thu Hà", context: "Đối tác", time: "09:18", title: "Báo giá và timeline triển khai", body: "Chào An, mình gửi lại báo giá và timeline triển khai cho đợt thử nghiệm. Bạn xem giúp các mốc bàn giao, đặc biệt là tuần đầu tháng 12, và phản hồi mình trong hôm nay nhé.", summary: "Thu Hà đang đợi bạn xác nhận mốc bàn giao tuần đầu tháng 12.", priority: true },
  { id: "m3", channel: "Zalo", sender: "Quang Huy", context: "Hackathon MoMo", time: "08:56", title: "Deck pitching đã có bản mới", body: "Mình đã cập nhật phần insight và mockup vào deck. An xem lại slide 4 và 7 giúp mình trước buổi review 15:30 nhé.", summary: "Deck pitching đã được cập nhật. Bạn cần xem slide 4 và 7 trước buổi review." },
  { id: "m4", channel: "Messenger", sender: "Linh Phạm", context: "Tin nhắn trực tiếp", time: "08:21", title: "Dời lịch hẹn sang 16:30?", body: "An ơi, mình có thể dời lịch trao đổi sang 16:30 được không? Mình cần thêm thời gian để chuẩn bị ghi chú.", summary: "Linh đề nghị dời lịch trao đổi sang 16:30." },
  { id: "m5", channel: "Teams", sender: "Bảo Trần", context: "Nhóm kỹ thuật", time: "Hôm qua", title: "Đã kiểm tra luồng đồng bộ", body: "Mình đã chạy lại luồng đồng bộ trên dữ liệu mẫu. Hai luồng chính đều ổn, còn trường hợp tin nhắn có file đính kèm sẽ kiểm tra thêm.", summary: "Hai luồng đồng bộ dữ liệu mẫu đã qua kiểm tra. File đính kèm đang được kiểm tra thêm." },
];

export type Task = { id: string; title: string; from: string; due: string; detail: string; messageId?: string; messageIds?: string[]; priority?: boolean; draft?: string; scheduledAt?: string; scheduleType?: "appointment" | "deadline" };

export const initialTasks: Task[] = [
  { id: "t1", messageId: "m1", title: "Chốt phạm vi bản demo", from: "Teams", due: "14:00", detail: "Xác nhận hai luồng chính với Minh Anh: tổng hợp tin nhắn và tạo tác vụ. Đưa tích hợp lịch sang vòng sau.", priority: true, draft: "Minh Anh ơi, mình chốt hai luồng chính cho bản demo thứ Sáu: tổng hợp tin nhắn và tạo tác vụ. Phần tích hợp lịch mình để sang vòng sau nhé." },
  { id: "t2", messageId: "m2", title: "Phản hồi báo giá đối tác", from: "Email", due: "Hôm nay", detail: "Xem lại timeline và xác nhận mốc bàn giao tuần đầu tháng 12 với Thu Hà.", draft: "Chào Hà, mình đã nhận báo giá và timeline. Mình sẽ rà soát mốc bàn giao tuần đầu tháng 12 và phản hồi lại trong hôm nay. Cảm ơn Hà!" },
  { id: "t3", messageId: "m3", title: "Review deck pitching", from: "Zalo", due: "15:30", detail: "Đọc slide 4 và 7 trong bản deck mới và chuẩn bị ý kiến cho buổi review." },
];

// Explicitly dated sample appointments; never infer a date from a time alone.
messages.push(
  { id: "handover-deadline", channel: "Email", sender: "Thu Hà", context: "Đối tác · Hộp thư đến", time: "10:30", title: "Hạn gửi tài liệu bàn giao", body: "An gửi giúp mình tài liệu bàn giao trước 23:59 ngày 29/11/2026 nhé. Mình cần tổng hợp để gửi đối tác sáng mai.", summary: "Gửi tài liệu bàn giao trước 23:59 ngày 29/11/2026." },
  { id: "meal-linh", channel: "Messenger", sender: "Linh Phạm", context: "Tin nhắn trực tiếp", time: "10:15", title: "Hẹn ăn tối ngày 29/11", body: "An ơi, ngày 29/11/2026 mình đi ăn lúc 17:00 nhé. Gặp ở quán quen nha!", summary: "Linh hẹn đi ăn lúc 17:00 ngày 29/11/2026." },
  { id: "meal-huy", channel: "Zalo", sender: "Quang Huy", context: "Tin nhắn trực tiếp", time: "10:20", title: "Hẹn ăn cùng Huy ngày 29/11", body: "Ngày 29/11/2026, 16:45 mình đi ăn nhé An. An xác nhận lại giờ giúp mình nha.", summary: "Huy hẹn đi ăn lúc 16:45 ngày 29/11/2026." },
);
initialTasks.push(
  { id: "handover-deadline", messageId: "handover-deadline", title: "Gửi tài liệu bàn giao", from: "Email", due: "", scheduledAt: "2026-11-29T23:59:00+07:00", scheduleType: "deadline", detail: "Gửi tài liệu để Thu Hà tổng hợp cho đối tác sáng mai." },
  { id: "meal-linh", messageId: "meal-linh", title: "Đi ăn cùng Linh", from: "Messenger", due: "", scheduledAt: "2026-11-29T17:00:00+07:00", scheduleType: "appointment", detail: "Hẹn ăn ở quán quen. Cần xác nhận thời gian với Linh." },
  { id: "meal-huy", messageId: "meal-huy", title: "Đi ăn cùng Huy", from: "Zalo", due: "", scheduledAt: "2026-11-29T16:45:00+07:00", scheduleType: "appointment", detail: "Huy đang đợi bạn xác nhận giờ hẹn." },
);
