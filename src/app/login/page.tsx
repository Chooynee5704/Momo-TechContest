import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/accounts";
import { getDictionary } from "@/lib/i18n/server";
import { AccountForm } from "../account-form";
import { EntryShell } from "../entry-shell";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).meta.login };
}

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  return <EntryShell mosaic><AccountForm mode="login" /></EntryShell>;
}
