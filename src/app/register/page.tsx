import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/accounts";
import { AccountForm } from "../account-form";
import { EntryShell } from "../entry-shell";

export const metadata: Metadata = { title: "Tạo tài khoản | Life inbox" };

export default async function RegisterPage() {
  if (await getUser()) redirect("/");
  return <EntryShell mosaic><AccountForm mode="register" /></EntryShell>;
}
