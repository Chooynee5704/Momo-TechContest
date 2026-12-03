import type { Metadata } from "next";
import Link from "next/link";
import { EntryShell } from "../entry-shell";

export const metadata: Metadata = { title: "Giới thiệu | Life Inbox" };

export default function AboutPage() {
  return (
    <EntryShell>
      <div className="entry-heading">
        <h1>Life Inbox</h1>
        <p>Đọc email, tin nhắn và issue trong một hộp thư, rồi chuyển việc cần làm thành tác vụ và lịch làm việc.</p>
      </div>
      <p className="entry-switch">Bạn chọn từng nguồn và cấp quyền đọc bằng tài khoản của mình. Life Inbox dùng quyền Gmail chỉ đọc để đồng bộ, hiển thị và tìm kiếm thư.</p>
      <Link href="/register" className="primary-button entry-submit">Tạo tài khoản</Link>
      <p className="entry-switch"><Link href="/login">Đăng nhập</Link> · <Link href="/privacy">Chính sách quyền riêng tư</Link></p>
    </EntryShell>
  );
}
