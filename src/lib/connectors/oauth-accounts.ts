import { providerConfig, type OAuthProviderId } from "@/lib/provider-oauth";
import { getConnectedAccounts } from "./store";
import { isOAuthChannel, type OAuthChannel, type ConnectedAccount } from "./types";

export function oauthProviderForChannel(channel: OAuthChannel): OAuthProviderId {
  return channel === "jira" || channel === "confluence" ? "atlassian" : channel;
}

function usesCurrentApp(account: ConnectedAccount): boolean {
  if (!isOAuthChannel(account.channel) || !account.accessTokenEnc || !account.metaJson) return false;
  const config = providerConfig(oauthProviderForChannel(account.channel));
  if (!config) return false;
  try {
    return JSON.parse(account.metaJson)?.oauthClientId === config.clientId;
  } catch {
    return false;
  }
}

export async function getOAuthAccounts(userId: string) {
  return (await getConnectedAccounts(userId)).filter(usesCurrentApp);
}
