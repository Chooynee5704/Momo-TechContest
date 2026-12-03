import { redirect } from "next/navigation";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { buildLiveInboxData } from "@/lib/connectors/sync";
import { getLocale } from "@/lib/i18n/server";
import { visibleProviderIds } from "@/lib/provider-oauth";
import { Workspace } from "./workspace";

export default async function Home() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.selection === null) redirect("/connect");
  const initialLive = await buildLiveInboxData(user.id, { locale: await getLocale() });
  return (
    <Workspace
      accountId={user.id}
      accountName={user.name}
      selection={user.selection}
      connectedProviders={await getProviderConnections(user.id)}
      visibleProviders={visibleProviderIds()}
      initialLive={initialLive}
    />
  );
}
