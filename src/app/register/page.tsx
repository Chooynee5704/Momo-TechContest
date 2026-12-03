import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/accounts";
import { getDictionary } from "@/lib/i18n/server";
import { AccountForm } from "../account-form";
import { EntryShell } from "../entry-shell";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).meta.register };
}

export default async function RegisterPage() {
  if (await getUser()) redirect("/");
  return <EntryShell mosaic><AccountForm mode="register" /></EntryShell>;
}
