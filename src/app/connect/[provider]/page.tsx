import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { fmt } from "@/lib/i18n/format";
import { rich } from "@/lib/i18n/rich";
import { getDictionary } from "@/lib/i18n/server";
import { microsoftPersonalOnly, providerConfig } from "@/lib/provider-oauth";
import { AppIcon } from "../../app-icon";
import { EntryShell } from "../../entry-shell";
import { isProvider, providers } from "../providers";
import { ChannelSetup } from "./channel-setup";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).meta.provider };
}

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
  const dictionary = await getDictionary();
  const t = dictionary.provider;
  const strong = (text: string) => <strong>{text}</strong>;
  const config = providerConfig(id);
  const connected = (await getProviderConnections(user.id)).includes(id);
  if (id === "teams" && !config) notFound();
  const showJiraGuide = id === "atlassian" && config && reason !== "origin";
  const note =
    config && reason === "origin"
      ? t.originNote
      : dictionary.providers[id].setup;

  return (
    <EntryShell>
      <Link href="/connect" className="text-button provider-back">
        <ArrowLeft size={16} /> {t.back}
      </Link>
      <div className="entry-heading provider-heading">
        <span className="platform">
          <AppIcon app={{ id: provider.channels[0], name: provider.label, logo: provider.logo }} />
        </span>
        <h1>{fmt(t.title, { label: provider.label })}</h1>
        <p>{showJiraGuide ? t.atlassianLead : id === "outlook" && microsoftPersonalOnly() ? t.microsoftPersonal : dictionary.providers[id].account}</p>
      </div>

      <>
          {showJiraGuide ? (
            <div className="provider-note" role={reason === "jira_workspace" ? "alert" : undefined}>
              <h2>{reason === "jira_workspace" ? t.noWorkspaceTitle : t.needsWorkspaceTitle}</h2>
              <p>{rich(t.workspaceGuide, { strong })}</p>
              <p>{rich(t.accessDeniedGuide, { strong })}</p>
              <div className="provider-note-actions">
                <a className="text-button" href="https://home.atlassian.com/" target="_blank" rel="noreferrer">{t.openAtlassianHome} <ArrowUpRight size={14} /></a>
                <a className="text-button" href="https://www.atlassian.com/try/cloud/signup?bundle=jira-software&edition=free&skipBundleSelection=true" target="_blank" rel="noreferrer">{t.createJiraFree} <ArrowUpRight size={14} /></a>
              </div>
            </div>
          ) : <div className="provider-note">
            <h2>{config ? t.signInTitle : t.pendingConfigTitle}</h2>
            <p>{note}</p>
            {provider.envHint.length > 0 && (
              <p className="provider-env-hint">
                {t.envVars} {provider.envHint.map((env) => <code key={env}>{env}</code>)}
              </p>
            )}
          </div>}
          {config && reason === "origin" ? (
            <a className="primary-button entry-submit provider-action" href={new URL("/connect", config.origin).href}>
              {t.openApp} <ArrowUpRight size={17} />
            </a>
          ) : config ? (
            <a className="primary-button entry-submit provider-action" href={`/api/oauth/${id}/start`}>
              {showJiraGuide ? t.continueToAtlassian : fmt(t.signInWith, { label: provider.label })}<ArrowUpRight size={17} />
            </a>
          ) : (
            <a className="primary-button entry-submit provider-action" href={provider.help} target="_blank" rel="noreferrer">
              {fmt(t.guideFrom, { service: provider.service })} <ArrowUpRight size={17} />
            </a>
          )}
          <ChannelSetup providerId={id} connected={connected} />
      </>
    </EntryShell>
  );
}
