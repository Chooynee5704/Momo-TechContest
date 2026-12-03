import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { BrandMark } from "../brand-mark";
import { LanguageSwitcher } from "../language-switcher";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).meta.privacy };
}

export default async function PrivacyPage() {
  const { privacy } = await getDictionary();
  return (
    <main className="main-content">
      <div className="entry-content">
        <div className="entry-top">
          <div className="entry-brand"><BrandMark /><span>Life Inbox</span></div>
          <LanguageSwitcher className="text-button" />
        </div>
        <div className="entry-heading"><h1>{privacy.title}</h1></div>
        <p>{privacy.intro}</p>
        <h2>{privacy.storedHeading}</h2>
        <p>{privacy.stored}</p>
        <p>{privacy.atlassianReporting}</p>
        <h2>{privacy.aiHeading}</h2>
        <p>{privacy.aiProcessing}</p>
        <p>{privacy.aiSchedule}</p>
        <h2>{privacy.disconnectHeading}</h2>
        <p>{privacy.disconnect}</p>
        <Link className="text-button" href="/about">{privacy.aboutLink}</Link>
      </div>
    </main>
  );
}
