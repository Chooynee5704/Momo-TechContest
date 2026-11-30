import { getUser } from "@/lib/accounts";
import { buildLiveInboxData, syncUserChannels } from "@/lib/connectors/sync";
import { CHANNEL_META, type ChannelId } from "@/lib/connectors/types";
import type { AppFeed } from "@/lib/app-messages";
import type { Channel, Message } from "@/app/workspace-data";

function toLegacyChannel(ch: ChannelId): Channel {
  if (ch === "gmail" || ch === "outlook") return "Email";
  if (ch === "zalo") return "Zalo";
  if (ch === "messenger") return "Messenger";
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

  const live = buildLiveInboxData(user.id);

  // Build legacy `feeds` array for MessageAnalytics compatibility + extended channel breakdown
  const legacyChannels: Channel[] = ["Teams", "Zalo", "Email", "Messenger"];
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
        note:
          channel === "Zalo" || channel === "Messenger"
            ? "Kênh doanh nghiệp (Zalo Bot / Facebook Page). Chat cá nhân không có API chính thức."
            : "Kết nối tài khoản để đồng bộ tin nhắn thật.",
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
        ? `Một số nguồn (${names}) cần kiểm tra kết nối.`
        : `Đã đồng bộ từ ${names} (${matchingMessages.length} tin nhắn trong SQLite).`,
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
