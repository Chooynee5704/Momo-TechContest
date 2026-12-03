import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { EntryShell } from "../entry-shell";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).meta.about };
}

export default async function AboutPage() {
  const { about, common } = await getDictionary();
  return (
    <EntryShell>
      <div className="entry-heading">
        <h1>Life Inbox</h1>
        <p>{about.lead}</p>
      </div>
      <p className="entry-switch">{about.readOnly}</p>
      <Link href="/register" className="primary-button entry-submit">{common.createAccount}</Link>
      <p className="entry-switch"><Link href="/login">{common.logIn}</Link> · <Link href="/privacy">{about.privacyPolicy}</Link></p>
    </EntryShell>
  );
}
