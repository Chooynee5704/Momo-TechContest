"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authenticate, endSession, getUser, registerUser, saveChannels, saveProviderAttempt, startSession } from "@/lib/accounts";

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
  if (email.length > 254 || !emailPattern.test(email)) return { error: "Nhập địa chỉ email hợp lệ." };
  if (!password || password.length > 128) return { error: "Nhập mật khẩu từ 1 đến 128 ký tự." };

  let id: string | null;
  let nextPage = "/connect";
  if (mode === "register") {
    if (!name || name.length > 80) return { error: "Nhập tên từ 1 đến 80 ký tự." };
    if (password.length < 8) return { error: "Tạo mật khẩu có ít nhất 8 ký tự." };
    id = await registerUser(name, email, password);
    if (!id) return { error: "Email này đã có tài khoản. Hãy đăng nhập." };
  } else {
    const result = await authenticate(email, password);
    if (result.limited) return { error: "Bạn đã thử quá nhiều lần. Hãy thử lại sau 15 phút." };
    id = result.id ?? null;
    if (!id) return { error: "Email hoặc mật khẩu chưa đúng." };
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
