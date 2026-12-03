export const locales = ["vi", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "vi";
export const localeCookie = "life-inbox-locale";
export const localeNames: Record<Locale, string> = { vi: "Tiếng Việt", en: "English" };

// English uses en-GB so compact dates keep the day/month order and 24-hour clock of Vietnam time.
export const intlLocales: Record<Locale, string> = { vi: "vi-VN", en: "en-GB" };

export function hasLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** Picks the best supported locale from an Accept-Language header. */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  const ranked = (acceptLanguage ?? "").split(",").map((part) => {
    const [tag, ...params] = part.trim().split(";");
    const quality = params.map((param) => param.trim().match(/^q=([\d.]+)$/)?.[1]).find(Boolean);
    return { language: tag.split("-")[0].toLowerCase(), quality: quality === undefined ? 1 : Number(quality) };
  }).filter((item) => item.quality > 0).sort((a, b) => b.quality - a.quality);
  return ranked.map((item) => item.language).find(hasLocale) ?? defaultLocale;
}
