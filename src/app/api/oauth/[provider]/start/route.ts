import { NextResponse } from "next/server";
import { isProvider } from "@/app/connect/providers";
import { getUser, saveProviderAttempt } from "@/lib/accounts";
import { createAuthorization, isOAuthProvider, providerConfig } from "@/lib/provider-oauth";

function normalizeHost(headerValue: string | null): string {
  if (!headerValue) return "";
  return headerValue.split(",")[0]?.trim().toLowerCase() ?? "";
}

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await params;
  const requestUrl = new URL(request.url);
  const to = (path: string, base?: string) => {
    const res = NextResponse.redirect(new URL(path, base ?? requestUrl.origin));
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  };

  if (!isProvider(id)) return to("/connect");
  const user = await getUser();
  if (!user) return to("/login");
  if (!isOAuthProvider(id)) return to("/connect/" + id);

  const config = providerConfig(id);
  if (!config) return to(id === "teams" ? "/connect" : "/connect/" + id);

  const forwardedHost = normalizeHost(request.headers.get("x-forwarded-host"));
  const directHost = normalizeHost(request.headers.get("host"));
  const requestHost = forwardedHost || directHost || requestUrl.host.toLowerCase();
  const expectedHost = new URL(config.origin).host.toLowerCase();

  if (requestHost !== expectedHost) {
    return to(`/connect/${id}?reason=origin`);
  }

  const authorization = createAuthorization(config);
  await saveProviderAttempt(user.sessionHash, id, authorization.state, authorization.verifier);

  const res = NextResponse.redirect(authorization.url.href);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
