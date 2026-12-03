import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "../brand-mark";

export const metadata: Metadata = { title: "Quyền riêng tư | Life Inbox" };

export default function PrivacyPage() {
  return (
    <main className="main-content">
      <div className="entry-content">
        <div className="entry-brand"><BrandMark /><span>Life Inbox</span></div>
        <div className="entry-heading"><h1>Chính sách quyền riêng tư</h1></div>
        <p>Life Inbox tổng hợp nội dung từ các kênh bạn kết nối. Với Gmail và Outlook, quyền chỉ đọc cho phép ứng dụng đồng bộ tiêu đề, người gửi, thời điểm, trạng thái đọc và nội dung thư để hiển thị, tìm kiếm và hỗ trợ bạn xử lý hộp thư. Với Atlassian Cloud (Jira &amp; Confluence), ứng dụng đọc issue, bình luận, trang Confluence nhắc tới bạn và tra cứu tài liệu theo yêu cầu trong site bạn cấp quyền.</p>
        <h2>Dữ liệu được lưu</h2>
        <p>Thông tin tài khoản, mã phiên, token OAuth đã mã hóa và nội dung đã đồng bộ được lưu trong cơ sở dữ liệu của bản Life Inbox bạn đang dùng. Tác vụ và lịch sử Life AI được lưu trên trình duyệt.</p>
        <p>Life Inbox định kỳ báo cho Atlassian mã tài khoản và thời điểm lấy dữ liệu Jira cũ nhất còn lưu. Khi Atlassian yêu cầu xóa hoặc làm mới dữ liệu, Life Inbox xóa bản sao issue và bình luận liên quan khỏi cơ sở dữ liệu. Với yêu cầu làm mới, dữ liệu hiện hành có thể xuất hiện lại ở lần đồng bộ sau.</p>
        <h2>Xử lý bằng AI</h2>
        <p>Khi bạn bật Quyền AI cho một kênh và dùng Life AI, nội dung liên quan có thể được gửi đến nhà cung cấp AI đã cấu hình để trả lời hoặc tạo tác vụ. Cách nhà cung cấp xử lý dữ liệu phụ thuộc vào dịch vụ được chọn.</p>
        <p>Khi bạn chọn Soạn lịch, tiêu đề và ghi chú của tác vụ cá nhân hoặc tác vụ từ kênh đã bật Quyền AI có thể được gửi đến Gemini để ước lượng thời lượng và ưu tiên công việc.</p>
        <h2>Ngắt kết nối</h2>
        <p>Bạn có thể ngắt kết nối trong Life Inbox để dừng đồng bộ và xóa token cùng nội dung đã đồng bộ của kênh khỏi cơ sở dữ liệu. Bạn có thể thu hồi quyền truy cập trong cài đặt tài khoản của nhà cung cấp.</p>
        <Link className="text-button" href="/about">Về Life Inbox</Link>
      </div>
    </main>
  );
}
