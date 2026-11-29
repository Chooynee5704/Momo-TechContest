import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getUser } from "@/lib/accounts";
import { providerConfig } from "@/lib/provider-oauth";
import { EntryShell } from "../../entry-shell";
import { Platform } from "../../platform";
import { channels } from "../../workspace-data";
import { isProvider, providers } from "../providers";

export const metadata: Metadata = { title: "Cấp quyền kênh | Life inbox" };

export default async function ProviderPage({ params, searchParams }: {
  params: Promise<{ provider: string }>;
  searchParams: Promise<{ reason?: string }>;
}) {
  const { provider: id } = await params;
  if (!isProvider(id)) notFound();
  if (!await getUser()) redirect("/login");
  const { reason } = await searchParams;
  const provider = providers[id];
  const config = providerConfig(id);
  const note = config && reason === "origin"
    ? "Hãy mở Life inbox qua địa chỉ đã đăng ký để giữ phiên đăng nhập khi quay lại từ nền tảng."
    : provider.setup;

  return <EntryShell>
    <Link href="/connect" className="text-button provider-back"><ArrowLeft size={16} /> Quay lại các kênh</Link>
    <div className="entry-heading provider-heading">
      <Platform channel={provider.channel} />
      <h1>Kết nối {channels[provider.channel].label}</h1>
      <p>{provider.account}</p>
    </div>
    <div className="provider-note">
      <h2>{config && reason === "origin" ? "Mở đúng địa chỉ Life inbox" : "Kênh chưa sẵn sàng cấp quyền"}</h2>
      <p>{note}</p>
    </div>
    {config && reason === "origin" ?
      <a className="primary-button entry-submit provider-action" href={new URL("/connect", config.origin).href}>Mở Life inbox <ArrowUpRight size={17} /></a> :
      <a className="primary-button entry-submit provider-action" href={provider.help} target="_blank" rel="noreferrer">Hướng dẫn từ {provider.service} <ArrowUpRight size={17} /></a>}
  </EntryShell>;
}
