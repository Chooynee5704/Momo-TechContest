import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { listSyncStates } from "@/lib/connectors/store";
import { EntryShell } from "../entry-shell";
import { ConnectForm } from "./connect-form";
import type { ProviderId } from "./providers";

export const metadata: Metadata = { title: "Kết nối kênh | Life inbox" };

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ outcome?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { outcome } = await searchParams;
  const status =
    outcome === "connected" ||
    outcome === "cancelled" ||
    outcome === "error" ||
    outcome === "teams_personal_account"
      ? outcome
      : undefined;

  const syncStates = listSyncStates(user.id);
  const reconnectNeeded: ProviderId[] = [];
  for (const state of Object.values(syncStates)) {
    if (!state.needsReconnect) continue;
    if (state.channel === "jira" || state.channel === "confluence") {
      if (!reconnectNeeded.includes("atlassian")) reconnectNeeded.push("atlassian");
    } else {
      reconnectNeeded.push(state.channel as ProviderId);
    }
  }

  return (
    <EntryShell>
      <ConnectForm
        connected={getProviderConnections(user.id)}
        reconnectNeeded={reconnectNeeded}
        hasDemoSelection={user.selection !== null}
        outcome={status}
      />
    </EntryShell>
  );
}
