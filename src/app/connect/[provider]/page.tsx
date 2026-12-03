import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { microsoftPersonalOnly, providerConfig } from "@/lib/provider-oauth";
import { startProvider } from "../../account-actions";
import { AppIcon } from "../../app-icon";
import { EntryShell } from "../../entry-shell";
import { isProvider, providers } from "../providers";
import { ChannelSetup } from "./channel-setup";

export const metadata: Metadata = { title: "Cấp quyền kênh | Life inbox" };

export default async function ProviderPage({ params, searchParams }: {
  params: Promise<{ provider: string }>;
  searchParams: Promise<{ reason?: string }>;
}) {
  const { provider: id } = await params;
  if (!isProvider(id)) notFound();
  const user = await getUser();
  if (!user) redirect("/login");
  const { reason } = await searchParams;
  const provider = providers[id];
  const config = providerConfig(id);
  const connected = (await getProviderConnections(user.id)).includes(id);
  if (id === "teams" && !config) notFound();
  const showJiraGuide = id === "atlassian" && config && reason !== "origin";
  const note =
    config && reason === "origin"
      ? "Hãy mở Life inbox qua địa chỉ đã đăng ký để giữ phiên đăng nhập khi quay lại từ nền tảng."
      : provider.setup;

  return (
    <EntryShell>
      <Link href="/connect" className="text-button provider-back">
        <ArrowLeft size={16} /> Quay lại các kênh
      </Link>
      <div className="entry-heading provider-heading">
        <span className="platform">
          <AppIcon app={{ id: provider.channels[0], name: provider.label, logo: provider.logo }} />
        </span>
        <h1>Kết nối {provider.label}</h1>
        <p>{showJiraGuide ? "Đồng bộ issue Jira, bình luận và trang Confluence bạn có quyền xem." : id === "outlook" && microsoftPersonalOnly() ? "Tài khoản Microsoft cá nhân" : provider.account}</p>
      </div>

      <>
          {showJiraGuide ? (
            <div className="provider-note" role={reason === "jira_workspace" ? "alert" : undefined}>
              <h2>{reason === "jira_workspace" ? "Chưa có workspace Jira / Confluence để kết nối" : "Cần quyền truy cập một workspace Atlassian"}</h2>
              <p>Chọn tài khoản Atlassian mở được Jira hoặc Confluence tại địa chỉ <strong>*.atlassian.net</strong>. Một lần cấp quyền duy nhất sẽ tự động kết nối cả Jira Cloud và Confluence Cloud nếu site của bạn có bật cả hai.</p>
              <p>Nếu Atlassian báo <strong>Access denied</strong>, hãy quay lại và dùng tài khoản đã có quyền, nhờ quản trị viên mời bạn hoặc tạo workspace Free.</p>
              <div className="provider-note-actions">
                <a className="text-button" href="https://home.atlassian.com/" target="_blank" rel="noreferrer">Mở Atlassian Home <ArrowUpRight size={14} /></a>
                <a className="text-button" href="https://www.atlassian.com/try/cloud/signup?bundle=jira-software&edition=free&skipBundleSelection=true" target="_blank" rel="noreferrer">Tạo Jira Free <ArrowUpRight size={14} /></a>
              </div>
            </div>
          ) : <div className="provider-note">
            <h2>{config ? "Đăng nhập và cấp quyền chỉ đọc" : "Kênh đang chờ cấu hình OAuth"}</h2>
            <p>{note}</p>
            {provider.envHint.length > 0 && (
              <p className="provider-env-hint">
                Biến môi trường: {provider.envHint.map((env) => <code key={env}>{env}</code>)}
              </p>
            )}
          </div>}
          {config && reason === "origin" ? (
            <a className="primary-button entry-submit provider-action" href={new URL("/connect", config.origin).href}>
              Mở Life inbox <ArrowUpRight size={17} />
            </a>
          ) : config ? (
            <form action={startProvider.bind(null, id)}><button className="primary-button entry-submit" type="submit">{showJiraGuide ? "Tiếp tục đến Atlassian" : `Đăng nhập ${provider.label}`}<ArrowUpRight size={17} /></button></form>
          ) : (
            <a className="primary-button entry-submit provider-action" href={provider.help} target="_blank" rel="noreferrer">
              Hướng dẫn từ {provider.service} <ArrowUpRight size={17} />
            </a>
          )}
          <ChannelSetup providerId={id} connected={connected} />
      </>
    </EntryShell>
  );
}
