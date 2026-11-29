import type { Metadata, Viewport } from "next";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "./globals.css";
import "./entry.css";

export const metadata: Metadata = {
  title: "Life inbox — Trợ lý AI cá nhân",
  description: "Đọc tin nhắn từ nhiều nền tảng, xem tóm tắt và quản lý tác vụ trong một không gian.",
};

export const viewport: Viewport = { themeColor: "#fcfcfc" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="vi"><body>{children}</body></html>;
}
