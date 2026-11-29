import { redirect } from "next/navigation";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { Workspace } from "./workspace";

export default async function Home() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.selection === null) redirect("/connect");
  return <Workspace accountId={user.id} accountName={user.name} selection={user.selection} connectedProviders={getProviderConnections(user.id)} />;
}
