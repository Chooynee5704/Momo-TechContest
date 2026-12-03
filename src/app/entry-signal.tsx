"use client";

import { Pause, Play } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/client";
import { BrandMark } from "./brand-mark";
import { Platform } from "./platform";

const signals = ["Slack", "Email", "Outlook", "Jira"] as const;

export function EntrySignal({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  const [paused, setPaused] = useState(false);
  const toggleLabel = paused ? t.entry.resumeEffect : t.entry.pauseEffect;

  return (
    <>
      <div className="entry-signal" data-paused={paused} aria-hidden="true">
        {children ?? <>
        <svg className="entry-signal-track" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
          <path d="M20 59 C37 57 56 48 70 34 S83 23 88 15" vectorEffect="non-scaling-stroke" />
        </svg>
        {signals.map((channel) => (
          <div key={channel} className="entry-signal-packet">
            <div className="entry-signal-badge"><Platform channel={channel} /></div>
          </div>
        ))}
        <div className="entry-signal-destination"><BrandMark size={32} /></div>
        </>}
      </div>
      {!children && <button
        type="button"
        className="icon-button entry-signal-toggle"
        onClick={() => setPaused((value) => !value)}
        aria-label={toggleLabel}
        aria-pressed={paused}
        title={toggleLabel}
      >
        {paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
      </button>}
    </>
  );
}
