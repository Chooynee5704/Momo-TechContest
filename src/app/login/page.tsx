import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/accounts";
import { AccountForm } from "../account-form";
import { EntryShell } from "../entry-shell";

export const metadata: Metadata = { title: "Đăng nhập | Life inbox" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  return <EntryShell mosaic><AccountForm mode="login" /></EntryShell>;
}
