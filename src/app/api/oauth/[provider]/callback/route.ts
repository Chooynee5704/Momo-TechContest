import { NextResponse } from "next/server";
import { isProvider } from "@/app/connect/providers";
import { consumeProviderAttempt, getUser, saveProviderConnection } from "@/lib/accounts";
import { encryptSecret } from "@/lib/connectors/crypto";
import { deleteConnectedAccount, upsertConnectedAccount } from "@/lib/connectors/store";
import { tokenAad } from "@/lib/connectors/token-manager";
import {
  encryptGrant,
  fetchAtlassianResources,
  providerConfig,
  redeemAuthorization,
  TeamsPersonalAccountError,
} from "@/lib/provider-oauth";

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

  const oauthError = requestUrl.searchParams.get("error");
  const oauthErrorDesc = requestUrl.searchParams.get("error_description") ?? "";
  if (oauthError === "access_denied") return returnTo("/connect?outcome=cancelled");
  if (
    oauthError &&
    config.id === "teams" &&
    /consumer|personal|msa|chat\.read|aadsts50020|aadsts65005/i.test(`${oauthError} ${oauthErrorDesc}`)
  ) {
    return returnTo("/connect?outcome=teams_personal_account");
  }

  const code = requestUrl.searchParams.get("code");
  if (!code) return returnTo("/connect?outcome=error");

  try {
    const grant = await redeemAuthorization(config, code, verifier);
    const expiresAt = Date.now() + (grant.expires_in ?? 3600) * 1000;

    if (config.id === "atlassian") {
      const resources = await fetchAtlassianResources(grant.access_token);
      const primary = resources[0];
      if (!primary) return returnTo("/connect?outcome=error");
      const grantedScopes = (primary.scopes ?? []).map((s) => s.toLowerCase());
      const hasJira = grantedScopes.some((s) => s.includes("jira")) || !grantedScopes.length;
      const hasConfluence = grantedScopes.some((s) => s.includes("confluence"));
      const metaJson = JSON.stringify({
        cloudId: primary.id,
        siteUrl: primary.url,
        siteName: primary.name,
        scopes: primary.scopes ?? [],
        sites: resources.map((r) => ({ id: r.id, url: r.url, name: r.name })),
      });
      const channelsToSave = [
        ...(hasJira ? (["jira"] as const) : []),
        ...(hasConfluence ? (["confluence"] as const) : []),
      ];
      for (const ch of channelsToSave) {
        upsertConnectedAccount({
          userId: user.id,
          channel: ch,
          externalAccountId: primary.name || primary.url,
          accessTokenEnc: encryptSecret(grant.access_token, tokenAad(user.id, ch, "access"), config.key),
          refreshTokenEnc: grant.refresh_token
            ? encryptSecret(grant.refresh_token, tokenAad(user.id, ch, "refresh"), config.key)
            : null,
          expiresAt,
          metaJson,
          needsReconnect: false,
        });
      }
      if (!hasConfluence) {
        deleteConnectedAccount(user.id, "confluence");
      }
      return returnTo("/connect?outcome=connected");
    }

    const channel = config.id;
    const isSlack = channel === "slack";
    const resolvedExpiresAt = isSlack ? (grant.expires_in ? Date.now() + grant.expires_in * 1000 : null) : expiresAt;
    const metaJson = isSlack
      ? JSON.stringify({
          teamId: grant.team_id,
          teamName: grant.team_name,
          userId: grant.authed_user_id,
        })
      : null;

    upsertConnectedAccount({
      userId: user.id,
      channel,
      externalAccountId: isSlack ? grant.team_name || grant.team_id || "" : "",
      accessTokenEnc: encryptSecret(grant.access_token, tokenAad(user.id, channel, "access"), config.key),
      refreshTokenEnc: grant.refresh_token
        ? encryptSecret(grant.refresh_token, tokenAad(user.id, channel, "refresh"), config.key)
        : null,
      expiresAt: resolvedExpiresAt,
      metaJson,
      needsReconnect: false,
    });

    // Keep legacy provider_connections table populated for backward compatibility
    if (channel === "gmail" || channel === "teams") {
      saveProviderConnection(user.id, channel, encryptGrant(config.key, user.id, channel, grant));
    }

    return returnTo("/connect?outcome=connected");
  } catch (err) {
    if (err instanceof TeamsPersonalAccountError) {
      return returnTo("/connect?outcome=teams_personal_account");
    }
    return returnTo("/connect?outcome=error");
  }
}
