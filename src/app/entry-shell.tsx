import { getDictionary } from "@/lib/i18n/server";
import { BrandMark } from "./brand-mark";
import { EntrySignal } from "./entry-signal";
import { LanguageSwitcher } from "./language-switcher";
import { LoginMosaic } from "./login-mosaic";
import type { ReactNode } from "react";

export async function EntryShell({ children, mosaic = false }: { children: ReactNode; mosaic?: boolean }) {
  const { entry } = await getDictionary();
  return <main className="entry-shell">
    <div className="entry-main">
      <div className="entry-top">
        <div className="entry-brand"><BrandMark /><span>Life inbox</span></div>
        <LanguageSwitcher className="text-button" />
      </div>
      <div className="entry-content">{children}</div>
    </div>
    <aside className={mosaic ? "entry-visual entry-visual--mosaic" : "entry-visual"} aria-label={entry.visualLabel}>
      {!mosaic && <div className="entry-art" aria-hidden="true" />}
      <EntrySignal>{mosaic && <LoginMosaic />}</EntrySignal>
      <p>{entry.taglineLine1}<br /><span>{entry.taglineLine2}</span></p>
    </aside>
  </main>;
}
