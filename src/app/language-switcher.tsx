"use client";

import { Languages } from "lucide-react";
import { useTransition } from "react";
import { setLocale } from "@/lib/i18n/actions";
import { useI18n } from "@/lib/i18n/client";
import { localeNames, locales } from "@/lib/i18n/config";

/** Switches to the next language. The button names its target in that language so it can always be found. */
export function LanguageSwitcher({ className, labelClassName }: { className?: string; labelClassName?: string }) {
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();
  const next = locales[(locales.indexOf(locale) + 1) % locales.length];
  const label = `${t.language.label}: ${localeNames[next]}`;

  return (
    <button type="button" className={className} disabled={pending} aria-label={label} title={label}
      onClick={() => startTransition(async () => { await setLocale(next); })}>
      <Languages size={18} aria-hidden="true" /><span className={labelClassName} lang={next}>{localeNames[next]}</span>
    </button>
  );
}
