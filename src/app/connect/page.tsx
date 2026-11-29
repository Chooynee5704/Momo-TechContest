import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProviderConnections, getUser } from "@/lib/accounts";
import { EntryShell } from "../entry-shell";
import { ConnectForm } from "./connect-form";

export const metadata: Metadata = { title: "Kết nối kênh | Life inbox" };

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ outcome?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { outcome } = await searchParams;
  const status = outcome === "connected" || outcome === "cancelled" || outcome === "error" ? outcome : undefined;
  return <EntryShell><ConnectForm connected={getProviderConnections(user.id)} hasDemoSelection={user.selection !== null} outcome={status} /></EntryShell>;
}
