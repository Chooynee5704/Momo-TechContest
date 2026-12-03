import { NextResponse } from "next/server";
import { isProvider } from "@/app/connect/providers";
import { getUser, saveProviderAttempt } from "@/lib/accounts";
import { createAuthorization, isOAuthProvider, providerConfig } from "@/lib/provider-oauth";

function normalizeHost(headerValue: string | null): string {
  if (!headerValue) return "";
  return headerValue.split(",")[0]?.trim().toLowerCase() ?? "";
}

function publicOrigin(request: Request, fallbackOrigin?: string): string {
  const configured = fallbackOrigin ?? process.env.LIFE_INBOX_PUBLIC_ORIGIN?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {}
  }
  const host = normalizeHost(request.headers.get("x-forwarded-host")) || normalizeHost(request.headers.get("host"));
  const proto = (request.headers.get("x-forwarded-proto") ?? "https").split(",")[0]?.trim() || "https";
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await params;
  const forwardedHost = normalizeHost(request.headers.get("x-forwarded-host"));
  const directHost = normalizeHost(request.headers.get("host"));
  const requestHost = forwardedHost || directHost;
  const proto = (request.headers.get("x-forwarded-proto") ?? "https").split(",")[0]?.trim() || "https";
  const requestOrigin = requestHost ? `${proto}://${requestHost}` : publicOrigin(request);

  const to = (path: string, base?: string) => {
    const res = NextResponse.redirect(new URL(path, base ?? requestOrigin));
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

  const expectedHost = new URL(config.origin).host.toLowerCase();
  if (requestHost && requestHost !== expectedHost) {
    return to(`/connect/${id}?reason=origin`, requestOrigin);
  }

  const authorization = createAuthorization(config);
  await saveProviderAttempt(user.sessionHash, id, authorization.state, authorization.verifier);

  const res = NextResponse.redirect(authorization.url.href);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
