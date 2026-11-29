import { BrandMark } from "./brand-mark";
import { EntrySignal } from "./entry-signal";
import { LoginMosaic } from "./login-mosaic";
import type { ReactNode } from "react";

export function EntryShell({ children, mosaic = false }: { children: ReactNode; mosaic?: boolean }) {
  return <main className="entry-shell">
    <div className="entry-main">
      <div className="entry-brand"><BrandMark /><span>Life inbox</span></div>
      <div className="entry-content">{children}</div>
    </div>
    <aside className={mosaic ? "entry-visual entry-visual--mosaic" : "entry-visual"} aria-label="Tổng quan Life inbox">
      {!mosaic && <div className="entry-art" aria-hidden="true" />}
      <EntrySignal>{mosaic && <LoginMosaic />}</EntrySignal>
      <p>Mọi cuộc trò chuyện.<br /><span>Một hộp thư.</span></p>
    </aside>
  </main>;
}
