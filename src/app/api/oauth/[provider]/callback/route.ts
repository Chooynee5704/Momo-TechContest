import { NextResponse } from "next/server";
import { isProvider } from "@/app/connect/providers";
import { consumeProviderAttempt, getUser } from "@/lib/accounts";
import { encryptSecret } from "@/lib/connectors/crypto";
import { deleteConnectedAccount, replaceOAuthAccount } from "@/lib/connectors/store";
import { tokenAad } from "@/lib/connectors/token-manager";
import {
  fetchAtlassianResources,
  providerConfig,
  redeemAuthorization,
  TeamsPersonalAccountError,
} from "@/lib/provider-oauth";

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const config = isProvider(provider) ? providerConfig(provider) : null;
  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const fallbackOrigin = process.env.LIFE_INBOX_PUBLIC_ORIGIN?.trim() || (forwardedHost ? `${forwardedProto}://${forwardedHost}` : requestUrl.origin);
  const returnTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, config?.origin ?? fallbackOrigin));
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  const user = await getUser();
  if (!user) return returnTo("/login");
  if (!config) return returnTo("/connect?outcome=error");

  const state = requestUrl.searchParams.get("state");
  if (!state || state.length !== 43) return returnTo("/connect?outcome=error");
  const verifier = await consumeProviderAttempt(user.sessionHash, config.id, state);
  if (!verifier) return returnTo("/connect?outcome=error");

  const oauthError = requestUrl.searchParams.get("error");
  const oauthErrorDesc = requestUrl.searchParams.get("error_description") ?? "";
  const jiraWorkspaceHelp = "/connect/atlassian?reason=jira_workspace";
  if (oauthError && config.id === "atlassian" && /requires access to a jira site/i.test(oauthErrorDesc)) {
    return returnTo(jiraWorkspaceHelp);
  }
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
      const jiraSite = resources.find(resource => resource.scopes?.includes("read:jira-work"));
      const confluenceSite = resources.find(resource =>
        resource.scopes?.some(scope => scope === "read:confluence-content.all" || scope === "search:confluence"),
      );
      if (!jiraSite && !confluenceSite) return returnTo(jiraWorkspaceHelp);

      if (jiraSite) {
        await replaceOAuthAccount({
          userId: user.id,
          channel: "jira",
          externalAccountId: jiraSite.name || jiraSite.url,
          expiresAt,
          accessTokenEnc: encryptSecret(grant.access_token, tokenAad(user.id, "jira", "access"), config.key),
          refreshTokenEnc: grant.refresh_token
            ? encryptSecret(grant.refresh_token, tokenAad(user.id, "jira", "refresh"), config.key)
            : null,
          metaJson: JSON.stringify({
            oauthClientId: config.clientId,
            cloudId: jiraSite.id,
            siteUrl: jiraSite.url,
            siteName: jiraSite.name,
            scopes: jiraSite.scopes,
          }),
          needsReconnect: false,
        });
      } else {
        await deleteConnectedAccount(user.id, "jira");
      }

      if (confluenceSite) {
        await replaceOAuthAccount({
          userId: user.id,
          channel: "confluence",
          externalAccountId: confluenceSite.name || confluenceSite.url,
          expiresAt,
          accessTokenEnc: encryptSecret(grant.access_token, tokenAad(user.id, "confluence", "access"), config.key),
          refreshTokenEnc: grant.refresh_token
            ? encryptSecret(grant.refresh_token, tokenAad(user.id, "confluence", "refresh"), config.key)
            : null,
          metaJson: JSON.stringify({
            oauthClientId: config.clientId,
            cloudId: confluenceSite.id,
            siteUrl: confluenceSite.url,
            siteName: confluenceSite.name,
            scopes: confluenceSite.scopes,
          }),
          needsReconnect: false,
        });
      } else {
        await deleteConnectedAccount(user.id, "confluence");
      }

      return returnTo("/connect?outcome=connected");
    }

    const channel = config.id;
    const isSlack = channel === "slack";
    const resolvedExpiresAt = isSlack ? (grant.expires_in ? Date.now() + grant.expires_in * 1000 : null) : expiresAt;
    const metaJson = JSON.stringify({
      oauthClientId: config.clientId,
      ...(isSlack ? { teamId: grant.team_id, teamName: grant.team_name, userId: grant.authed_user_id } : {}),
    });

    await replaceOAuthAccount({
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

    return returnTo("/connect?outcome=connected");
  } catch (err) {
    if (err instanceof TeamsPersonalAccountError) {
      return returnTo("/connect?outcome=teams_personal_account");
    }
    console.warn("[oauth callback]", config.id, err instanceof Error ? err.message : "unknown_error");
    return returnTo("/connect?outcome=error");
  }
}
