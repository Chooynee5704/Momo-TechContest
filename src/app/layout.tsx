import type { Metadata, Viewport } from "next";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "./globals.css";
import "./entry.css";
import { I18nProvider } from "@/lib/i18n/client";
import { dictionaryFor } from "@/lib/i18n/load";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = await getDictionary();
  return { title: meta.title, description: meta.description };
}

export const viewport: Viewport = { themeColor: "#fcfcfc" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return <html lang={locale}><body><I18nProvider locale={locale} dictionary={dictionaryFor(locale)}>{children}</I18nProvider></body></html>;
}
