import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { getTelegramAppCredentials } from "@/lib/connectors/telegram";
import { providerConfig } from "@/lib/provider-oauth";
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
  const connected = getProviderConnections(user.id).includes(id);
  const publicOrigin = (process.env.LIFE_INBOX_PUBLIC_ORIGIN ?? "https://<your-domain>").replace(/\/$/, "");
  const webhookUrl = provider.mode === "webhook" || id === "slack" ? `${publicOrigin}/api/webhooks/${id}` : undefined;

  const isCustomSetup = id === "telegram" || id === "zalo" || id === "messenger" || id === "slack";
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
        <p>{provider.account}</p>
      </div>

      {isCustomSetup ? (
        <ChannelSetup
          providerId={id}
          connected={connected}
          webhookUrl={webhookUrl}
          hasTelegramCreds={id === "telegram" ? Boolean(getTelegramAppCredentials()) : undefined}
        />
      ) : (
        <>
          <div className="provider-note">
            <h2>{config && reason === "origin" ? "Mở đúng địa chỉ Life inbox" : "Cấu hình OAuth trên server"}</h2>
            <p>{note}</p>
            {provider.envHint.length > 0 && (
              <p className="provider-env-hint">
                Biến môi trường: {provider.envHint.map((env) => <code key={env}>{env}</code>)}
              </p>
            )}
          </div>
          {config && reason === "origin" ? (
            <a className="primary-button entry-submit provider-action" href={new URL("/connect", config.origin).href}>
              Mở Life inbox <ArrowUpRight size={17} />
            </a>
          ) : (
            <a className="primary-button entry-submit provider-action" href={provider.help} target="_blank" rel="noreferrer">
              Hướng dẫn từ {provider.service} <ArrowUpRight size={17} />
            </a>
          )}
          <ChannelSetup providerId={id} connected={connected} />
        </>
      )}
    </EntryShell>
  );
}
