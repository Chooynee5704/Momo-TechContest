import { cookies, headers } from "next/headers";
import { cache } from "react";
import { hasLocale, localeCookie, matchLocale, type Locale } from "./config";
import { dictionaryFor, serverDictionaryFor } from "./load";

/** The saved language, or the best match for the browser's Accept-Language on a first visit. */
export const getLocale = cache(async (): Promise<Locale> => {
  const saved = (await cookies()).get(localeCookie)?.value;
  return hasLocale(saved) ? saved : matchLocale((await headers()).get("accept-language"));
});

export async function getDictionary() {
  return dictionaryFor(await getLocale());
}

export async function getServerDictionary() {
  return serverDictionaryFor(await getLocale());
}
