import { appDb } from "@/lib/db";
import { providerConfig, type OAuthProviderId } from "@/lib/provider-oauth";
import { decryptSecret, encryptSecret } from "./crypto";
import { SyncError } from "./sync-error";
import { clearRevokedJiraGrant, getConnectedAccount, markAccountNeedsReconnect, updateAccountTokens, upsertConnectedAccount } from "./store";
import type { ChannelId, ConnectedAccount } from "./types";

export class ReconnectRequiredError extends SyncError {
  constructor(code: "reconnectRequired" | "refreshRejected" = "reconnectRequired") {
    super(code);
    this.name = "ReconnectRequiredError";
  }
}

export function channelToOAuthProvider(channel: ChannelId): OAuthProviderId | null {
  if (channel === "gmail") return "gmail";
  if (channel === "outlook") return "outlook";
  if (channel === "teams") return "teams";
  if (channel === "slack") return "slack";
  if (channel === "jira" || channel === "confluence") return "atlassian";
  return null;
}

export function tokenAad(userId: string, channel: ChannelId, kind: "access" | "refresh" | "meta") {
  return `${userId}:${channel}:${kind}`;
}

export async function migrateLegacyGrantIfNeeded(userId: string, channel: "gmail" | "teams"): Promise<ConnectedAccount | null> {
  const row = await appDb
    .prepare("SELECT grant FROM provider_connections WHERE user_id = ? AND provider = ?")
    .get(userId, channel) as { grant?: string } | undefined;
  const legacyEnc = typeof row?.grant === "string" ? row.grant : null;
  if (!legacyEnc) return null;
  try {
    const raw = decryptSecret(legacyEnc, `${userId}:${channel}`);
    const grant = JSON.parse(raw) as { access_token?: string; refresh_token?: string; expires_in?: number };
    const expiresAt = typeof grant.expires_in === "number" ? Date.now() + grant.expires_in * 1000 : Date.now() + 60_000;
    return upsertConnectedAccount({
      userId,
      channel,
      accessTokenEnc: grant.access_token ? encryptSecret(grant.access_token, tokenAad(userId, channel, "access")) : null,
      refreshTokenEnc: grant.refresh_token ? encryptSecret(grant.refresh_token, tokenAad(userId, channel, "refresh")) : null,
      expiresAt,
      needsReconnect: false,
    });
  } catch {
    return null;
  }
}

export async function ensureFreshAccessToken(
  account: ConnectedAccount,
  options?: { fetchImpl?: typeof fetch; nowMs?: number },
): Promise<string> {
  const now = options?.nowMs ?? Date.now();
  const fetchFn = options?.fetchImpl ?? fetch;

  // Non-expiring tokens (e.g. Slack standard user/bot tokens without rotation) can be reused directly
  if (account.accessTokenEnc && account.expiresAt === null) {
    return decryptSecret(account.accessTokenEnc, tokenAad(account.userId, account.channel, "access"));
  }

  // Rule: if access token has >= 60 seconds remaining, reuse it directly
  if (account.accessTokenEnc && account.expiresAt && account.expiresAt - now >= 60_000) {
    return decryptSecret(account.accessTokenEnc, tokenAad(account.userId, account.channel, "access"));
  }

  const oauthProvider = channelToOAuthProvider(account.channel);
  if (!oauthProvider) {
    if (!account.accessTokenEnc) throw new ReconnectRequiredError();
    return decryptSecret(account.accessTokenEnc, tokenAad(account.userId, account.channel, "access"));
  }

  const config = providerConfig(oauthProvider);
  if (!config) {
    throw new SyncError("oauthNotConfigured", { channel: account.channel });
  }

  if (!account.refreshTokenEnc) {
    if (account.channel === "jira") await clearRevokedJiraGrant(account);
    else await markAccountNeedsReconnect(account.id, true);
    throw new ReconnectRequiredError();
  }

  const refreshToken = decryptSecret(account.refreshTokenEnc, tokenAad(account.userId, account.channel, "refresh"));
  let response: Response;
  if (config.useJsonTokenBody) {
    response = await fetchFn(config.token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "refresh_token",
        client_id: config.clientId,
        client_secret: config.clientSecret,
        refresh_token: refreshToken,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  } else {
    response = await fetchFn(config.token, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: config.clientId,
        ...(config.slackLoopback ? {} : { client_secret: config.clientSecret }),
        refresh_token: refreshToken,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  }

  if (!response.ok) {
    if (account.channel === "jira" || account.channel === "confluence") {
      const error = await response.json().catch(() => null) as { error?: string } | null;
      if (error?.error !== "invalid_grant") throw new SyncError("httpError", { api: "Atlassian OAuth", status: response.status });
      if (account.channel === "jira") {
        await clearRevokedJiraGrant(account);
        const sibling = await getConnectedAccount(account.userId, "confluence");
        if (sibling) await markAccountNeedsReconnect(sibling.id, true);
      } else {
        await markAccountNeedsReconnect(account.id, true);
        const sibling = await getConnectedAccount(account.userId, "jira");
        if (sibling) await clearRevokedJiraGrant(sibling);
      }
    } else {
      await markAccountNeedsReconnect(account.id, true);
    }
    throw new ReconnectRequiredError("refreshRejected");
  }

  const fresh = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (typeof fresh.access_token !== "string" || !fresh.access_token) {
    if (account.channel === "jira" || account.channel === "confluence") throw new SyncError("atlassianNoAccessToken");
    await markAccountNeedsReconnect(account.id, true);
    throw new ReconnectRequiredError();
  }

  const expiresAt = now + (typeof fresh.expires_in === "number" ? fresh.expires_in : 3600) * 1000;
  const nextAccessEnc = encryptSecret(fresh.access_token, tokenAad(account.userId, account.channel, "access"));
  // Rotating refresh token (e.g. Atlassian): overwrite immediately when returned
  const nextRefreshEnc =
    typeof fresh.refresh_token === "string" && fresh.refresh_token
      ? encryptSecret(fresh.refresh_token, tokenAad(account.userId, account.channel, "refresh"))
      : null;

  await updateAccountTokens(account.id, nextAccessEnc, nextRefreshEnc, expiresAt);

  // Atlassian rotates refresh tokens across the shared Jira + Confluence OAuth grant
  if (account.channel === "jira" || account.channel === "confluence") {
    const siblingChannel: ChannelId = account.channel === "jira" ? "confluence" : "jira";
    const sibling = await getConnectedAccount(account.userId, siblingChannel);
    if (sibling) {
      const siblingAccessEnc = encryptSecret(fresh.access_token, tokenAad(account.userId, siblingChannel, "access"));
      const siblingRefreshEnc =
        typeof fresh.refresh_token === "string" && fresh.refresh_token
          ? encryptSecret(fresh.refresh_token, tokenAad(account.userId, siblingChannel, "refresh"))
          : null;
      await updateAccountTokens(sibling.id, siblingAccessEnc, siblingRefreshEnc, expiresAt);
    }
  }

  return fresh.access_token;
}
