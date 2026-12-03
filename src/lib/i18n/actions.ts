"use server";

import { cookies } from "next/headers";
import { hasLocale, localeCookie } from "./config";

export async function setLocale(locale: string) {
  if (!hasLocale(locale)) return;
  // Setting a cookie in a Server Action re-renders the current page with the new language.
  (await cookies()).set(localeCookie, locale, {
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });
}
