"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authenticate, endSession, getUser, registerUser, saveChannels, saveProviderAttempt, startSession } from "@/lib/accounts";
import { getServerDictionary } from "@/lib/i18n/server";

import { createAuthorization, isOAuthProvider, providerConfig } from "@/lib/provider-oauth";
import { isProvider, type ProviderId } from "./connect/providers";

type FormState = { error?: string };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

export async function submitAccount(mode: "login" | "register", _state: FormState, data: FormData): Promise<FormState> {
  const email = text(data, "email").trim().toLowerCase();
  const password = text(data, "password");
  const name = text(data, "name").trim();
  const { account: t } = await getServerDictionary();
  if (email.length > 254 || !emailPattern.test(email)) return { error: t.invalidEmail };
  if (!password || password.length > 128) return { error: t.invalidPassword };

  let id: string | null;
  let nextPage = "/connect";
  if (mode === "register") {
    if (!name || name.length > 80) return { error: t.invalidName };
    if (password.length < 8) return { error: t.shortPassword };
    id = await registerUser(name, email, password);
    if (!id) return { error: t.emailTaken };
  } else {
    const result = await authenticate(email, password);
    if (result.limited) return { error: t.rateLimited };
    id = result.id ?? null;
    if (!id) return { error: t.wrongCredentials };
    if (result.hasOpenedWorkspace) nextPage = "/";
  }

  await startSession(id);
  redirect(nextPage);
}

export async function startProvider(id: ProviderId) {
  if (!isProvider(id)) redirect("/connect");
  const user = await getUser();
  if (!user) redirect("/login");
  if (!isOAuthProvider(id)) redirect("/connect/" + id);
  const config = providerConfig(id);
  if (!config) redirect(id === "teams" ? "/connect" : "/connect/" + id);

  const requestHeaders = await headers();
  const rawHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";
  const requestHost = rawHost.split(",")[0]?.trim().toLowerCase() ?? "";
  if (requestHost !== new URL(config.origin).host.toLowerCase()) redirect("/connect/" + id + "?reason=origin");

  const authorization = createAuthorization(config);
  await saveProviderAttempt(user.sessionHash, id, authorization.state, authorization.verifier);
  redirect(authorization.url.href);
}

export async function openWorkspace() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.selection === null) await saveChannels(user.id, []);
  redirect("/");
}

export async function logOut() {
  await endSession();
  redirect("/login");
}
