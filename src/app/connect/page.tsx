import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { listSyncStates } from "@/lib/connectors/store";
import { getDictionary } from "@/lib/i18n/server";
import { providerConfig, visibleProviderIds } from "@/lib/provider-oauth";
import { EntryShell } from "../entry-shell";
import { ConnectForm } from "./connect-form";
import { isProvider, type ProviderId } from "./providers";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).meta.connect };
}

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ outcome?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { outcome } = await searchParams;
  const { connect: t } = await getDictionary();
  const visibleProviders = visibleProviderIds();
  const status =
    outcome === "connected" ||
    outcome === "cancelled" ||
    outcome === "error" ||
    (outcome === "teams_personal_account" && visibleProviders.includes("teams"))
      ? outcome
      : undefined;

  const syncStates = await listSyncStates(user.id);
  const unavailable: Partial<Record<ProviderId, string>> = {};
  for (const id of visibleProviders) {
    if (!providerConfig(id)) unavailable[id] = t.notConfigured;
  }
  const reconnectNeeded: ProviderId[] = [];
  for (const state of Object.values(syncStates)) {
    if (!state.needsReconnect) continue;
    if (state.channel === "jira" || state.channel === "confluence") {
      if (!reconnectNeeded.includes("atlassian")) reconnectNeeded.push("atlassian");
    } else if (isProvider(state.channel)) {
      reconnectNeeded.push(state.channel);
    }
  }

  return (
    <EntryShell>
      <ConnectForm
        connected={await getProviderConnections(user.id)}
        visibleProviders={visibleProviders}
        reconnectNeeded={reconnectNeeded}
        unavailable={unavailable}
        hasOpenedWorkspace={user.selection !== null}
        outcome={status}
      />
    </EntryShell>
  );
}
