import { NextResponse } from "next/server";
import { isProvider } from "@/app/connect/providers";
import { consumeProviderAttempt, getUser, saveProviderConnection } from "@/lib/accounts";
import { encryptGrant, providerConfig, redeemAuthorization } from "@/lib/provider-oauth";

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const config = isProvider(provider) ? providerConfig(provider) : null;
  const requestUrl = new URL(request.url);
  const returnTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, config?.origin ?? requestUrl.origin));
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  const user = await getUser();
  if (!user) return returnTo("/login");
  if (!config) return returnTo("/connect?outcome=error");

  const state = requestUrl.searchParams.get("state");
  if (!state || state.length !== 43) return returnTo("/connect?outcome=error");
  const verifier = consumeProviderAttempt(user.sessionHash, config.id, state);
  if (!verifier) return returnTo("/connect?outcome=error");
  if (requestUrl.searchParams.get("error") === "access_denied") return returnTo("/connect?outcome=cancelled");
  const code = requestUrl.searchParams.get("code");
  if (!code) return returnTo("/connect?outcome=error");

  try {
    const grant = await redeemAuthorization(config, code, verifier);
    saveProviderConnection(user.id, config.id, encryptGrant(config.key, user.id, config.id, grant));
    return returnTo("/connect?outcome=connected");
  } catch {
    return returnTo("/connect?outcome=error");
  }
}
