import type { Metadata } from "next";
import Link from "next/link";
import { EntryShell } from "../entry-shell";

export const metadata: Metadata = { title: "Giới thiệu | Life Inbox" };

export default function AboutPage() {
  return (
    <EntryShell>
      <div className="entry-heading">
        <h1>Life Inbox</h1>
        <p>Đọc email, tin nhắn, issue Jira và tài liệu Confluence trong một hộp thư, rồi chuyển việc cần làm thành tác vụ và lịch làm việc.</p>
      </div>
      <p className="entry-switch">Bạn chọn từng nguồn và cấp quyền chỉ đọc bằng tài khoản của mình (Gmail, Outlook, Slack, Jira &amp; Confluence Cloud). Life Inbox không tự gửi tin nhắn và không ghi ngược về ứng dụng gốc.</p>
      <Link href="/register" className="primary-button entry-submit">Tạo tài khoản</Link>
      <p className="entry-switch"><Link href="/login">Đăng nhập</Link> · <Link href="/privacy">Chính sách quyền riêng tư</Link></p>
    </EntryShell>
  );
}
