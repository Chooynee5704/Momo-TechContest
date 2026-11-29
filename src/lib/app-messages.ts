import { createDecipheriv } from "node:crypto";
import { getProviderGrant, saveProviderConnection } from "./accounts";
import { encryptGrant, providerConfig } from "./provider-oauth";
import type { Message, Channel } from "@/app/workspace-data";

export type AppFeed = { channel: Channel; status: "connected" | "disconnected" | "error"; messages: Message[]; note: string };
const plain = (value: string) => value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
export async function loadAppFeed(userId: string, channel: Channel): Promise<AppFeed> {
  const id = channel === "Email" ? "gmail" : channel === "Teams" ? "teams" : null;
  const config = id && providerConfig(id);
  const encrypted = id && getProviderGrant(userId, id);
  if (!id || !config || !encrypted) return { channel, status: "disconnected", messages: [], note: channel === "Zalo" || channel === "Messenger" ? "Chưa hỗ trợ hộp thư cá nhân. Kết nối tài khoản doanh nghiệp để tiếp tục." : "Kết nối tài khoản để xem tin nhắn của bạn." };
  try {
    const [iv, tag, data] = encrypted.split(".").map(part => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", config.key, iv);
    decipher.setAAD(Buffer.from(userId + ":" + id));
    decipher.setAuthTag(tag);
    const grant = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8"));
    const refreshed = await fetch(config.token, { method: "POST", body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: grant.refresh_token, grant_type: "refresh_token" }), cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!refreshed.ok) throw new Error("refresh");
    const fresh = await refreshed.json();
    if (!fresh.access_token) throw new Error("token");
    saveProviderConnection(userId, id, encryptGrant(config.key, userId, id, { ...grant, ...fresh }));
    async function get(url: string) {
      const response = await fetch(url, { headers: { Authorization: `Bearer ${fresh.access_token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("provider");
      return response.json();
    }
    let messages: Message[];
    if (id === "gmail") {
      const list = await get("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=30&labelIds=INBOX");
      messages = await Promise.all((list.messages ?? []).map(async (item: { id: string }) => {
        const mail = await get(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=full`);
        const header = (name: string) => mail.payload?.headers?.find((h: { name: string; value: string }) => h.name.toLowerCase() === name)?.value ?? "";
        type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
        function body(part: Part): string { return part.mimeType === "text/plain" && part.body?.data ? Buffer.from(part.body.data, "base64url").toString("utf8") : (part.parts ?? []).map(body).filter(Boolean).join("\n"); }
        const text = body(mail.payload) || (mail.payload?.body?.data ? plain(Buffer.from(mail.payload.body.data, "base64url").toString("utf8")) : plain(mail.snippet ?? ""));
        return { id: "gmail:" + mail.id, channel, sender: header("From"), context: "Hộp thư đến", title: header("Subject") || "Không có tiêu đề", body: text, summary: plain(mail.snippet ?? ""), time: new Date(Number(mail.internalDate)).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }), priority: mail.labelIds?.includes("IMPORTANT"), unread: mail.labelIds?.includes("UNREAD") };
      }));
    } else {
      const chats = await get("https://graph.microsoft.com/v1.0/me/chats?$top=10");
      const groups = await Promise.all((chats.value ?? []).map(async (chat: { id: string; topic?: string }) => {
        const items = await get(`https://graph.microsoft.com/v1.0/me/chats/${encodeURIComponent(chat.id)}/messages?$top=20`);
        return (items.value ?? []).filter((m: { deletedDateTime?: string; from?: unknown }) => !m.deletedDateTime && m.from).map((m: { id: string; from?: { user?: { displayName?: string } }; body?: { content?: string }; createdDateTime: string; importance?: string }) => ({ id: "teams:" + chat.id + ":" + m.id, channel, sender: m.from?.user?.displayName ?? "Microsoft Teams", context: chat.topic || "Cuộc trò chuyện", title: chat.topic || "Tin nhắn Teams", body: plain(m.body?.content ?? ""), summary: plain(m.body?.content ?? "").slice(0, 180), time: new Date(m.createdDateTime).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }), priority: m.importance === "high" }));
      }));
      messages = groups.flat();
    }
    return { channel, status: "connected", messages, note: id === "gmail" ? "30 thư gần nhất trong hộp thư đến" : "20 tin gần nhất / 10 cuộc trò chuyện. Teams chưa cung cấp trạng thái chưa đọc." };
  } catch { return { channel, status: "error", messages: [], note: "Không thể đồng bộ. Thử lại hoặc kết nối lại tài khoản." }; }
}
