import type { ChannelId } from "@/lib/connectors/types";
import type { Channel } from "../workspace-data";

export type ProviderGroup = "personal" | "work";

// Translated text for each provider and group lives in the i18n dictionaries (providers, providerGroups).
export interface ProviderDefinition {
  id: string;
  channel: Channel;
  channels: ChannelId[];
  label: string;
  logo?: string;
  service: string;
  group: ProviderGroup;
  help: string;
  envHint: string[];
}

export const providers = {
  gmail: {
    id: "gmail",
    channel: "Email",
    channels: ["gmail"],
    label: "Gmail",
    logo: "/brands/gmail.svg",
    service: "Google",
    group: "personal",
    help: "https://developers.google.com/workspace/gmail/api/auth/web-server",
    envHint: ["LIFE_INBOX_GOOGLE_CLIENT_ID", "LIFE_INBOX_GOOGLE_CLIENT_SECRET"],
  },
  outlook: {
    id: "outlook",
    channel: "Outlook",
    channels: ["outlook"],
    label: "Outlook",
    logo: "/brands/outlook.svg",
    service: "Microsoft",
    group: "personal",
    help: "https://learn.microsoft.com/entra/identity-platform/quickstart-register-app",
    envHint: ["LIFE_INBOX_MICROSOFT_CLIENT_ID", "LIFE_INBOX_MICROSOFT_CLIENT_SECRET"],
  },
  teams: {
    id: "teams",
    channel: "Teams",
    channels: ["teams"],
    label: "Microsoft Teams",
    logo: "/brands/teams.svg",
    service: "Microsoft",
    group: "personal",
    help: "https://learn.microsoft.com/graph/api/chat-list",
    envHint: ["LIFE_INBOX_MICROSOFT_CLIENT_ID", "LIFE_INBOX_MICROSOFT_CLIENT_SECRET"],
  },
  slack: {
    id: "slack",
    channel: "Slack",
    channels: ["slack"],
    label: "Slack",
    logo: "/brands/slack.svg",
    service: "Slack",
    group: "work",
    help: "https://api.slack.com/authentication/oauth-v2",
    envHint: ["LIFE_INBOX_SLACK_CLIENT_ID", "LIFE_INBOX_SLACK_CLIENT_SECRET"],
  },
  atlassian: {
    id: "atlassian",
    channel: "Jira",
    channels: ["jira", "confluence"],
    label: "Jira & Confluence Cloud",
    logo: "/brands/jira.svg",
    service: "Atlassian",
    group: "work",
    help: "https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/",
    envHint: ["LIFE_INBOX_ATLASSIAN_CLIENT_ID", "LIFE_INBOX_ATLASSIAN_CLIENT_SECRET"],
  },
} satisfies Record<string, ProviderDefinition>;

export type ProviderId = keyof typeof providers;
export const providerIds = Object.keys(providers) as ProviderId[];
export function isProvider(value: string): value is ProviderId {
  return Object.hasOwn(providers, value);
}

export const PROVIDER_GROUPS: ProviderGroup[] = ["personal", "work"];
