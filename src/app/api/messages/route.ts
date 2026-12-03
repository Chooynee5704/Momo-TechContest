import { getUser } from "@/lib/accounts";
import { buildLiveInboxData, syncUserChannels } from "@/lib/connectors/sync";
import { CHANNEL_META, type ChannelId } from "@/lib/connectors/types";
import { fmt } from "@/lib/i18n/format";
import { serverDictionaryFor } from "@/lib/i18n/load";
import { getLocale } from "@/lib/i18n/server";
import type { AppFeed } from "@/lib/app-messages";
import type { Channel, Message } from "@/app/workspace-data";

function toLegacyChannel(ch: ChannelId): Channel {
  if (ch === "gmail") return "Email";
  if (ch === "outlook") return "Outlook";
  if (ch === "slack") return "Slack";
  if (ch === "jira" || ch === "confluence") return "Jira";
  return "Teams";
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const shouldSync = url.searchParams.get("sync") !== "0";

  if (shouldSync) {
    await syncUserChannels(user.id);
  }

  const locale = await getLocale();
  const { feeds: text } = serverDictionaryFor(locale);
  const live = await buildLiveInboxData(user.id, { locale });

  // Build legacy `feeds` array for MessageAnalytics compatibility + extended channel breakdown
  const legacyChannels: Channel[] = ["Teams", "Slack", "Email", "Outlook", "Jira"];
  const feeds: AppFeed[] = legacyChannels.map((channel) => {
    const matchingAccounts = live.accounts.filter((a) => toLegacyChannel(a.channel) === channel);
    const matchingMessages: Message[] = live.inbox.messages
      .filter((m) => toLegacyChannel(m.appId as ChannelId) === channel)
      .map((m) => ({
        id: m.id,
        channel,
        sender: m.sender,
        context: m.context,
        time: m.time,
        title: m.title,
        body: m.body,
        summary: m.summary,
        unread: m.unread,
      }));

    if (!matchingAccounts.length) {
      return {
        channel,
        status: "disconnected",
        messages: [],
        note: text.disconnected,
      };
    }

    const hasError = matchingAccounts.some((a) => a.needsReconnect || a.lastError);
    const allError = matchingAccounts.every((a) => a.needsReconnect || a.lastError);
    const names = matchingAccounts.map((a) => CHANNEL_META[a.channel]?.name ?? a.channel).join(", ");
    return {
      channel,
      status: allError && !matchingMessages.length ? "error" : "connected",
      messages: matchingMessages,
      note: hasError
        ? fmt(text.needsCheck, { names })
        : fmt(text.synced, { names, count: matchingMessages.length }),
    };
  });

  return Response.json(
    {
      feeds,
      inbox: live.inbox,
      accounts: live.accounts,
      jiraSuggestions: live.jiraSuggestions,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
