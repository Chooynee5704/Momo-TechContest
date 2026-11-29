import { createCipheriv, createHash, randomBytes } from "node:crypto";
import type { ProviderId } from "@/app/connect/providers";

const microsoft = "https://login.microsoftonline.com/organizations/oauth2/v2.0";
const definitions = {
  teams: { auth: microsoft + "/authorize", token: microsoft + "/token", scope: "Chat.Read", extra: "offline_access", env: "MICROSOFT" },
  gmail: { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", scope: "https://www.googleapis.com/auth/gmail.readonly", extra: "", env: "GOOGLE" },
} as const;

export function providerConfig(id: ProviderId) {
  if (id !== "gmail" && id !== "teams") return null;
  const definition = definitions[id];
  const clientId = process.env[`LIFE_INBOX_${definition.env}_CLIENT_ID`]?.trim();
  const clientSecret = process.env[`LIFE_INBOX_${definition.env}_CLIENT_SECRET`]?.trim();
  const origin = process.env.LIFE_INBOX_PUBLIC_ORIGIN;
  const key = Buffer.from(process.env.LIFE_INBOX_OAUTH_KEY ?? "", "base64");
  if (!clientId || !clientSecret || !origin || key.length !== 32) return null;

  try {
    const url = new URL(origin);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname))) return null;
    return {
      ...definition, id, clientId, clientSecret, key, origin: url.origin,
      redirectUri: new URL(`/api/oauth/${id}/callback`, url).href,
    };
  } catch {
    return null;
  }
}

type Config = NonNullable<ReturnType<typeof providerConfig>>;

export function createAuthorization(config: Config) {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL(config.auth);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: [config.scope, config.extra].filter(Boolean).join(" "),
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    ...(config.id === "gmail" ? { access_type: "offline", prompt: "consent select_account" } : { prompt: "select_account" }),
  }).toString();
  return { url, state, verifier };
}

export async function redeemAuthorization(config: Config, code: string, verifier: string) {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "authorization_code",
    redirect_uri: config.redirectUri,
    code_verifier: verifier,
    code,
  });
  const response = await fetch(config.token, { method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("OAuth code redemption failed");
  const grant: { access_token?: unknown; refresh_token?: unknown; scope?: unknown; expires_in?: unknown } = await response.json();
  if (typeof grant.access_token !== "string" || typeof grant.refresh_token !== "string" || typeof grant.scope !== "string") {
    throw new Error("OAuth grant missing credentials or scopes");
  }
  const scopes = grant.scope.toLowerCase().split(/\s+/);
  const requiredScope = config.scope.toLowerCase();
  if (!scopes.some((scope) => scope === requiredScope ||
    (config.id === "teams" && scope === "https://graph.microsoft.com/" + requiredScope))) throw new Error("Required OAuth scope was not granted");

  return grant;
}

export function encryptGrant(key: Buffer, userId: string, id: ProviderId, grant: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(userId + ":" + id));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(grant), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}
