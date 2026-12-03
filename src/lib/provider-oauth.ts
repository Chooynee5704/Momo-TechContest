import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { providerIds, type ProviderId } from "@/app/connect/providers";

export type OAuthProviderId = "gmail" | "outlook" | "teams" | "slack" | "atlassian";

const MICROSOFT_COMMON = "https://login.microsoftonline.com/common/oauth2/v2.0";
const MICROSOFT_CONSUMERS = "https://login.microsoftonline.com/consumers/oauth2/v2.0";
const MICROSOFT_ORGANIZATIONS = "https://login.microsoftonline.com/organizations/oauth2/v2.0";
export const MICROSOFT_CONSUMER_TENANT_ID = "9188040d-6c67-4c5b-b112-36a304b66dad";

const definitions: Record<
  OAuthProviderId,
  {
    auth: string;
    token: string;
    scope: string;
    extra: string;
    env: string;
    requiredScopeToken: string;
    useJsonTokenBody?: boolean;
  }
> = {
  gmail: {
    auth: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/gmail.readonly",
    extra: "",
    env: "GOOGLE",
    requiredScopeToken: "https://www.googleapis.com/auth/gmail.readonly",
  },
  outlook: {
    auth: MICROSOFT_COMMON + "/authorize",
    token: MICROSOFT_COMMON + "/token",
    scope: "Mail.Read",
    extra: "offline_access User.Read",
    env: "MICROSOFT",
    requiredScopeToken: "mail.read",
  },
  teams: {
    auth: MICROSOFT_ORGANIZATIONS + "/authorize",
    token: MICROSOFT_ORGANIZATIONS + "/token",
    scope: "Chat.Read",
    extra: "offline_access User.Read",
    env: "MICROSOFT",
    requiredScopeToken: "chat.read",
  },
  slack: {
    auth: "https://slack.com/oauth/v2/authorize",
    token: "https://slack.com/api/oauth.v2.access",
    scope: "channels:read,channels:history,groups:read,groups:history,im:read,im:history,mpim:read,mpim:history,users:read",
    extra: "",
    env: "SLACK",
    requiredScopeToken: "channels:history",
  },
  atlassian: {
    auth: "https://auth.atlassian.com/authorize",
    token: "https://auth.atlassian.com/oauth/token",
    scope: "read:jira-work read:jira-user read:confluence-content.all search:confluence read:confluence-user",
    extra: "offline_access",
    env: "ATLASSIAN",
    requiredScopeToken: "read:jira-work",
    useJsonTokenBody: true,
  },
};

export function isOAuthProvider(id: ProviderId): id is OAuthProviderId {
  return id === "gmail" || id === "outlook" || id === "teams" || id === "slack" || id === "atlassian";
}

export function microsoftPersonalOnly() {
  return process.env.LIFE_INBOX_MICROSOFT_PERSONAL_ONLY === "1" || Boolean(process.env.LIFE_INBOX_MICROSOFT_PERSONAL_LOGIN?.trim());
}

export function visibleProviderIds() {
  return providerIds.filter(id => id !== "teams" || Boolean(providerConfig(id)));
}

export function providerConfig(id: ProviderId) {
  if (!isOAuthProvider(id)) return null;
  const personalOnly = microsoftPersonalOnly();
  if (id === "teams" && personalOnly) return null;
  const definition = definitions[id];
  const clientId = process.env[`LIFE_INBOX_${definition.env}_CLIENT_ID`]?.trim();
  const clientSecret = process.env[`LIFE_INBOX_${definition.env}_CLIENT_SECRET`]?.trim() ?? "";
  const origin = process.env.LIFE_INBOX_PUBLIC_ORIGIN?.trim();
  const key = Buffer.from(process.env.LIFE_INBOX_OAUTH_KEY ?? "", "base64");
  if (!clientId || !origin || key.length !== 32) return null;

  try {
    const url = new URL(origin);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname))) return null;
    const slackLoopback = id === "slack" && url.protocol === "http:";
    if (!clientSecret && !slackLoopback) return null;
    return {
      ...definition,
      ...(id === "outlook" && personalOnly ? { auth: `${MICROSOFT_CONSUMERS}/authorize`, token: `${MICROSOFT_CONSUMERS}/token` } : {}),
      id,
      clientId,
      clientSecret,
      key,
      slackLoopback,
      origin: url.origin,
      redirectUri: new URL(`/api/oauth/${id}/callback`, url).href,
    };
  } catch {
    return null;
  }
}

export type OAuthConfig = NonNullable<ReturnType<typeof providerConfig>>;

export function createAuthorization(config: OAuthConfig) {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL(config.auth);
  const params: Record<string, string> = {
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: [config.extra, config.scope].filter(Boolean).join(" "),
    state,
  };

  if (config.id === "atlassian") {
    params.audience = "api.atlassian.com";
    params.prompt = "consent";
  } else if (config.id === "slack") {
    delete params.scope;
    delete params.response_type;
    params.user_scope = config.scope;
    if (config.slackLoopback) {
      params.code_challenge = createHash("sha256").update(verifier).digest("base64url");
      params.code_challenge_method = "S256";
    }
  } else {
    params.code_challenge = createHash("sha256").update(verifier).digest("base64url");
    params.code_challenge_method = "S256";
    if (config.id === "gmail") {
      params.access_type = "offline";
      params.prompt = "consent select_account";
    } else {
      params.prompt = "select_account";
    }
  }

  url.search = new URLSearchParams(params).toString();
  return { url, state, verifier };
}

export interface OAuthTokenGrant {
  access_token: string;
  refresh_token?: string;
  scope?: string;
  expires_in?: number;
  id_token?: string;
  team_id?: string;
  team_name?: string;
  authed_user_id?: string;
}

export class TeamsPersonalAccountError extends Error {
  constructor() {
    super("Tài khoản Microsoft cá nhân không hỗ trợ Teams (Chat.Read). Hãy dùng tài khoản công ty hoặc trường học.");
    this.name = "TeamsPersonalAccountError";
  }
}

function decodeJwtPayload(token: string | undefined): Record<string, unknown> | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isMicrosoftPersonalToken(grant: { access_token?: string; id_token?: string }): boolean {
  const idPayload = decodeJwtPayload(grant.id_token);
  if (idPayload?.tid === MICROSOFT_CONSUMER_TENANT_ID) return true;
  const accessPayload = decodeJwtPayload(grant.access_token);
  if (accessPayload?.tid === MICROSOFT_CONSUMER_TENANT_ID) return true;
  return false;
}

export async function redeemAuthorization(config: OAuthConfig, code: string, verifier: string): Promise<OAuthTokenGrant> {
  let response: Response;
  if (config.useJsonTokenBody) {
    response = await fetch(config.token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.redirectUri,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  } else {
    const body = new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "authorization_code",
      redirect_uri: config.redirectUri,
      code_verifier: verifier,
      code,
    });
    if (config.slackLoopback) body.delete("client_secret");
    if (config.id === "slack" && !config.slackLoopback) body.delete("code_verifier");
    response = await fetch(config.token, {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    if (config.id === "teams" && /consumer|personal|msa|chat\.read|aadsts50020|aadsts65005/i.test(errText)) {
      throw new TeamsPersonalAccountError();
    }
    throw new Error("OAuth code redemption failed");
  }

  const grant = (await response.json()) as {
    ok?: unknown;
    error?: unknown;
    access_token?: unknown;
    refresh_token?: unknown;
    scope?: unknown;
    expires_in?: unknown;
    id_token?: unknown;
    team?: { id?: string; name?: string };
    authed_user?: {
      id?: string;
      scope?: string;
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
  };

  if (config.id === "slack") {
    if (grant.ok === false) {
      throw new Error(typeof grant.error === "string" ? `Slack OAuth error: ${grant.error}` : "Slack OAuth failed");
    }
    const token = grant.authed_user?.access_token;
    const scopes = grant.authed_user?.scope?.split(",") ?? [];
    if (!token || !scopes.includes(config.requiredScopeToken)) throw new Error("Slack OAuth grant missing user permission");
    return {
      access_token: token,
      refresh_token:
        typeof grant.authed_user?.refresh_token === "string"
          ? grant.authed_user.refresh_token
          : typeof grant.refresh_token === "string"
            ? grant.refresh_token
            : undefined,
      scope:
        typeof grant.authed_user?.scope === "string"
          ? grant.authed_user.scope
          : typeof grant.scope === "string"
            ? grant.scope
            : undefined,
      expires_in:
        typeof grant.authed_user?.expires_in === "number"
          ? grant.authed_user.expires_in
          : typeof grant.expires_in === "number"
            ? grant.expires_in
            : undefined,
      team_id: grant.team?.id,
      team_name: grant.team?.name,
      authed_user_id: grant.authed_user?.id,
    };
  }

  if (typeof grant.access_token !== "string") {
    throw new Error("OAuth grant missing access_token");
  }
  if (config.id === "teams" && isMicrosoftPersonalToken({
    access_token: grant.access_token,
    id_token: typeof grant.id_token === "string" ? grant.id_token : undefined,
  })) {
    throw new TeamsPersonalAccountError();
  }

  if (typeof grant.scope === "string") {
    const scopes = grant.scope.toLowerCase().split(/\s+/);
    const requiredScope = config.requiredScopeToken.toLowerCase();
    const hasRequired = scopes.some(
      (scope) =>
        scope === requiredScope ||
        (config.id === "atlassian" && (scope === "read:confluence-content.all" || scope === "search:confluence")) ||
        ((config.id === "teams" || config.id === "outlook") && scope === "https://graph.microsoft.com/" + requiredScope),
    );
    if (!hasRequired) {
      if (config.id === "teams") throw new TeamsPersonalAccountError();
      throw new Error("Required OAuth scope was not granted");
    }
  }

  return {
    access_token: grant.access_token,
    refresh_token: typeof grant.refresh_token === "string" ? grant.refresh_token : undefined,
    scope: typeof grant.scope === "string" ? grant.scope : undefined,
    expires_in: typeof grant.expires_in === "number" ? grant.expires_in : undefined,
    id_token: typeof grant.id_token === "string" ? grant.id_token : undefined,
  };
}

export interface AtlassianResource {
  id: string;
  url: string;
  name: string;
  scopes: string[];
}

export async function fetchAtlassianResources(accessToken: string): Promise<AtlassianResource[]> {
  const response = await fetch("https://api.atlassian.com/oauth/token/accessible-resources", {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Không lấy được cloudId của Atlassian.");
  const items = (await response.json()) as AtlassianResource[];
  return Array.isArray(items) ? items : [];
}

export function encryptGrant(key: Buffer, userId: string, id: ProviderId, grant: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(userId + ":" + id));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(grant), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}
