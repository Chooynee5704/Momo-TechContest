import type { Locale } from "./config";
import { en } from "./dictionaries/en";
import { vi, type Dictionary } from "./dictionaries/vi";
import { en as serverEn } from "./server-dictionaries/en";
import { vi as serverVi, type ServerDictionary } from "./server-dictionaries/vi";

const dictionaries: Record<Locale, Dictionary> = { vi, en };
const serverDictionaries: Record<Locale, ServerDictionary> = { vi: serverVi, en: serverEn };

export function dictionaryFor(locale: Locale) {
  return dictionaries[locale];
}

export function serverDictionaryFor(locale: Locale) {
  return serverDictionaries[locale];
}
