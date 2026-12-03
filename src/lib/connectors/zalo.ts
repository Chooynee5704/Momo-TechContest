import { decryptSecret, timingSafeEqualText } from "./crypto";
import { findConnectedAccountForWebhook, insertMessagesIgnore } from "./store";
import { tokenAad } from "./token-manager";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

const ZALO_BOT_API_BASE = "https://bot-api.zaloplatforms.com";

export class WebhookAuthError extends Error {
  constructor(message = "Webhook authentication failed") {
    super(message);
    this.name = "WebhookAuthError";
  }
}

export function getZaloWebhookSecret(): string | null {
  return (process.env.ZALO_WEBHOOK_SECRET ?? process.env.LIFE_INBOX_ZALO_WEBHOOK_SECRET ?? "").trim() || null;
}

export function verifyZaloWebhookSecret(request: Request, expectedSecret?: string | null): boolean {
  const secret = expectedSecret ?? getZaloWebhookSecret();
  if (!secret) return false;
  const header = request.headers.get("x-bot-api-secret-token");
  if (!header) return false;
  return timingSafeEqualText(header.trim(), secret);
}

export async function callZaloBotApi<T = Record<string, unknown>>(
  botToken: string,
  method: "getMe" | "setWebhook" | "getWebhookInfo" | "getUpdates",
  body?: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; result?: T; description?: string; error?: string }> {
  const cleanToken = botToken.trim();
  if (!/^[A-Za-z0-9:_-]+$/.test(cleanToken)) {
    return { ok: false, description: "Định dạng Zalo Bot Token không hợp lệ." };
  }
  const url = `${ZALO_BOT_API_BASE}/bot${cleanToken}/${method}`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: T;
    description?: string;
    error?: string;
  };
  return {
    ok: res.ok && data.ok !== false,
    result: data.result,
    description: data.description,
    error: data.error,
  };
}

export interface ZaloWebhookEvent {
  event_name?: string;
  event?: string;
  timestamp?: number | string;
  message?: {
    message_id?: string | number;
    msg_id?: string | number;
    id?: string | number;
    chat_id?: string | number;
    chat?: { id?: string | number; title?: string; chat_type?: string };
    from?: { id?: string | number; display_name?: string; name?: string; is_bot?: boolean };
    text?: string;
    caption?: string;
    photo_url?: string;
    date?: number | string;
    timestamp?: number | string;
  };
  sender?: { id?: string | number; name?: string; display_name?: string };
  result?: ZaloWebhookEvent;
}

export function mapZaloWebhookPayload(userId: string, rawPayload: unknown): UnifiedMessage[] {
  if (!rawPayload || typeof rawPayload !== "object") return [];
  const root = rawPayload as ZaloWebhookEvent;
  const payload = root.result && typeof root.result === "object" ? root.result : root;
  const eventName = (payload.event_name ?? payload.event ?? "").toLowerCase();

  // Only process text and image events (or generic message payload when event_name omitted in tests)
  if (
    eventName &&
    eventName !== "message.text.received" &&
    eventName !== "message.image.received"
  ) {
    return [];
  }

  const msg = payload.message;
  if (!msg) return [];
  if (msg.from?.is_bot) return [];

  const externalId = String(msg.message_id ?? msg.msg_id ?? msg.id ?? "").trim();
  if (!externalId) return [];

  const chatId = String(msg.chat?.id ?? msg.chat_id ?? msg.from?.id ?? payload.sender?.id ?? externalId);
  const senderName =
    msg.from?.display_name?.trim() ||
    msg.from?.name?.trim() ||
    payload.sender?.display_name?.trim() ||
    payload.sender?.name?.trim() ||
    "Người dùng Zalo";
  const threadTitle = msg.chat?.title?.trim() || senderName;

  const isImage = eventName === "message.image.received" || Boolean(msg.photo_url);
  const bodyText =
    (msg.text ?? msg.caption ?? "").trim() ||
    (isImage ? "[Hình ảnh gửi qua Zalo Bot]" : "");
  if (!bodyText) return [];

  const rawTime = msg.date ?? msg.timestamp ?? payload.timestamp;
  let sentAt: string;
  if (typeof rawTime === "number" && Number.isFinite(rawTime)) {
    // Handle both Unix seconds and milliseconds
    const ms = rawTime > 1e12 ? rawTime : rawTime * 1000;
    sentAt = new Date(ms).toISOString();
  } else if (typeof rawTime === "string" && rawTime.trim()) {
    const num = Number(rawTime);
    if (Number.isFinite(num) && num > 0) {
      sentAt = new Date(num > 1e12 ? num : num * 1000).toISOString();
    } else {
      const parsed = Date.parse(rawTime);
      sentAt = Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
    }
  } else {
    sentAt = new Date().toISOString();
  }

  return [
    {
      id: `zalo:${externalId}`,
      userId,
      channel: "zalo",
      externalId,
      threadId: chatId,
      threadTitle,
      layout: "chat",
      senderName,
      bodyText,
      sentAt,
      isRead: false,
    },
  ];
}

export function resolveZaloBotToken(account: ConnectedAccount | null): string | null {
  if (account?.accessTokenEnc) {
    try {
      return decryptSecret(account.accessTokenEnc, tokenAad(account.userId, "zalo", "access"));
    } catch {
      return null;
    }
  }
  return (process.env.LIFE_INBOX_ZALO_BOT_TOKEN ?? process.env.ZALO_BOT_TOKEN ?? "").trim() || null;
}

export const zaloConnector: Connector = {
  id: "zalo",
  mode: "webhook",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    // Webhook is primary; sync verifies bot health via getWebhookInfo without failing if webhook-only
    const token = resolveZaloBotToken(account);
    if (!token) {
      return { messages: [], nextCursor: cursor };
    }
    const info = await callZaloBotApi<{ url?: string }>(token, "getWebhookInfo");
    if (!info.ok) {
      throw new Error(info.description || "Không kết nối được tới Zalo Bot API.");
    }
    return { messages: [], nextCursor: cursor };
  },

  async handleWebhook(req: Request): Promise<UnifiedMessage[]> {
    if (!verifyZaloWebhookSecret(req)) {
      throw new WebhookAuthError("Sai hoặc thiếu header X-Bot-Api-Secret-Token.");
    }
    const payload = (await req.json().catch(() => null)) as unknown;
    if (process.env.LIFE_INBOX_ZALO_DEBUG === "1") {
      console.info("[zalo-webhook] payload:", JSON.stringify(payload));
    }
    const account = await findConnectedAccountForWebhook("zalo");
    if (!account) return [];

    const mapped = mapZaloWebhookPayload(account.userId, payload);
    await insertMessagesIgnore(mapped);
    return mapped;
  },
};
