import { decryptSecret, encryptSecret } from "./crypto";
import {
  deleteConnectedAccount,
  deleteTelegramPendingAuth,
  getConnectedAccount,
  getTelegramPendingAuth,
  saveTelegramPendingAuth,
  upsertConnectedAccount,
} from "./store";
import { tokenAad } from "./token-manager";
import type { ConnectedAccount, Connector, SyncResult, UnifiedMessage } from "./types";

export interface TelegramDialogLike {
  id: string | number | bigint;
  title?: string;
  name?: string;
  inputEntity?: unknown;
  dialog?: { readInboxMaxId?: number };
}

export interface TelegramMessageLike {
  id: number;
  message?: string;
  date?: number; // Unix seconds
  out?: boolean;
  sender?: { firstName?: string; lastName?: string; username?: string; title?: string };
}

interface GramJsClient {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendCode(creds: { apiId: number; apiHash: string }, phoneNumber: string): Promise<{ phoneCodeHash: string }>;
  invoke(request: unknown): Promise<unknown>;
  signInWithPassword(
    creds: { apiId: number; apiHash: string },
    params: { password: () => Promise<string>; onError: (err: Error) => Promise<boolean> },
  ): Promise<unknown>;
  getDialogs(params: { limit: number }): Promise<TelegramDialogLike[]>;
  getMessages(entity: unknown, params: { limit: number; minId?: number }): Promise<TelegramMessageLike[]>;
  session: { save(): string };
}

interface GramJsModule {
  TelegramClient: new (session: unknown, apiId: number, apiHash: string, params?: Record<string, unknown>) => GramJsClient;
  Api: {
    auth: {
      SignIn: new (params: { phoneNumber: string; phoneCodeHash: string; phoneCode: string }) => unknown;
      LogOut: new () => unknown;
    };
  };
  sessions: {
    StringSession: new (sessionString: string) => unknown;
  };
}

export function getTelegramAppCredentials(): { apiId: number; apiHash: string } | null {
  const apiId = Number(process.env.LIFE_INBOX_TELEGRAM_API_ID ?? process.env.TELEGRAM_API_ID ?? "");
  const apiHash = (process.env.LIFE_INBOX_TELEGRAM_API_HASH ?? process.env.TELEGRAM_API_HASH ?? "").trim();
  if (!Number.isInteger(apiId) || apiId <= 0 || !apiHash) return null;
  return { apiId, apiHash };
}

async function loadGramJs(): Promise<GramJsModule> {
  try {
    const pkgName = "telegram";
    const sessionsPkg = "telegram/sessions";
    const mod = (await import(/* webpackIgnore: true */ pkgName)) as Partial<GramJsModule>;
    const sessMod = (await import(/* webpackIgnore: true */ sessionsPkg)) as { StringSession?: GramJsModule["sessions"]["StringSession"] };
    if (!mod.TelegramClient || !mod.Api || !sessMod.StringSession) {
      throw new Error("invalid-module");
    }
    return {
      TelegramClient: mod.TelegramClient,
      Api: mod.Api,
      sessions: { StringSession: sessMod.StringSession },
    };
  } catch {
    throw new Error("Thư viện GramJS chưa được cài đặt. Chạy `npm install telegram` trên server Node để kích hoạt Telegram MTProto.");
  }
}

export function mapTelegramMessage(
  userId: string,
  dialog: TelegramDialogLike,
  msg: TelegramMessageLike,
): UnifiedMessage | null {
  const text = (msg.message ?? "").trim();
  if (!text) return null;
  const dialogId = String(dialog.id);
  const threadTitle = dialog.title?.trim() || dialog.name?.trim() || `Telegram #${dialogId}`;
  const readInboxMaxId = dialog.dialog?.readInboxMaxId ?? 0;
  // Rule: message.out is sent by the user themselves -> always read (never counted as unread)
  const isRead = Boolean(msg.out) || msg.id <= readInboxMaxId;
  const senderLabel = msg.out
    ? "Bạn"
    : [msg.sender?.firstName, msg.sender?.lastName].filter(Boolean).join(" ").trim() ||
      msg.sender?.title ||
      msg.sender?.username ||
      threadTitle;
  const sentAt =
    typeof msg.date === "number" && msg.date > 0
      ? new Date(msg.date * 1000).toISOString()
      : new Date().toISOString();

  return {
    id: `telegram:${dialogId}:${msg.id}`,
    userId,
    channel: "telegram",
    externalId: `${dialogId}:${msg.id}`,
    threadId: dialogId,
    threadTitle,
    layout: "chat",
    senderName: senderLabel,
    senderAddress: msg.sender?.username ? `@${msg.sender.username}` : undefined,
    bodyText: text,
    sentAt,
    isRead,
  };
}

export async function startTelegramLogin(userId: string, phone: string): Promise<{ phoneCodeHash: string }> {
  const creds = getTelegramAppCredentials();
  if (!creds) {
    throw new Error("Chưa cấu hình LIFE_INBOX_TELEGRAM_API_ID và LIFE_INBOX_TELEGRAM_API_HASH trên server.");
  }
  const normalizedPhone = phone.replace(/[\s()-]/g, "");
  if (!/^\+?[0-9]{8,16}$/.test(normalizedPhone)) {
    throw new Error("Số điện thoại không hợp lệ. Ví dụ: +84901234567.");
  }

  const gramjs = await loadGramJs();
  const client = new gramjs.TelegramClient(new gramjs.sessions.StringSession(""), creds.apiId, creds.apiHash, {
    connectionRetries: 2,
  });

  try {
    await client.connect();
    const sent = await client.sendCode(creds, normalizedPhone);
    const sessionString = client.session.save();
    await saveTelegramPendingAuth({
      userId,
      phone: normalizedPhone,
      phoneCodeHash: sent.phoneCodeHash,
      sessionEnc: encryptSecret(sessionString, `${userId}:telegram:pending`),
      stage: "code",
    });
    return { phoneCodeHash: sent.phoneCodeHash };
  } finally {
    await client.disconnect().catch(() => {});
  }
}

export async function verifyTelegramCode(
  userId: string,
  code: string,
): Promise<{ status: "connected" | "needs_password" }> {
  const creds = getTelegramAppCredentials();
  if (!creds) throw new Error("Thiếu cấu hình Telegram API trên server.");
  const pending = await getTelegramPendingAuth(userId);
  if (!pending) throw new Error("Phiên xác thực đã hết hạn. Vui lòng nhập lại số điện thoại.");

  const cleanedCode = code.trim();
  if (!cleanedCode) throw new Error("Vui lòng nhập mã xác thực từ Telegram.");

  const gramjs = await loadGramJs();
  const tempSession = decryptSecret(pending.sessionEnc, `${userId}:telegram:pending`);
  const client = new gramjs.TelegramClient(new gramjs.sessions.StringSession(tempSession), creds.apiId, creds.apiHash, {
    connectionRetries: 2,
  });

  try {
    await client.connect();
    try {
      await client.invoke(
        new gramjs.Api.auth.SignIn({
          phoneNumber: pending.phone,
          phoneCodeHash: pending.phoneCodeHash,
          phoneCode: cleanedCode,
        }),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/SESSION_PASSWORD_NEEDED/i.test(msg)) {
        const updatedSession = client.session.save();
        await saveTelegramPendingAuth({
          userId,
          phone: pending.phone,
          phoneCodeHash: pending.phoneCodeHash,
          sessionEnc: encryptSecret(updatedSession, `${userId}:telegram:pending`),
          stage: "password",
        });
        return { status: "needs_password" };
      }
      throw new Error("Mã xác thực không đúng hoặc đã hết hạn.");
    }

    const finalSession = client.session.save();
    const sessionEnc = encryptSecret(finalSession, tokenAad(userId, "telegram", "meta"));
    await upsertConnectedAccount({
      userId,
      channel: "telegram",
      externalAccountId: pending.phone,
      metaJson: JSON.stringify({ stringSessionEnc: sessionEnc, phone: pending.phone }),
      needsReconnect: false,
    });
    await deleteTelegramPendingAuth(userId);
    return { status: "connected" };
  } finally {
    await client.disconnect().catch(() => {});
  }
}

export async function verifyTelegramPassword(userId: string, password: string): Promise<{ status: "connected" }> {
  const creds = getTelegramAppCredentials();
  if (!creds) throw new Error("Thiếu cấu hình Telegram API trên server.");
  const pending = await getTelegramPendingAuth(userId);
  if (!pending || pending.stage !== "password") {
    throw new Error("Không tìm thấy phiên chờ mật khẩu hai bước. Vui lòng bắt đầu lại.");
  }
  if (!password) throw new Error("Vui lòng nhập mật khẩu xác minh hai bước.");

  const gramjs = await loadGramJs();
  const tempSession = decryptSecret(pending.sessionEnc, `${userId}:telegram:pending`);
  const client = new gramjs.TelegramClient(new gramjs.sessions.StringSession(tempSession), creds.apiId, creds.apiHash, {
    connectionRetries: 2,
  });

  try {
    await client.connect();
    let authError: Error | null = null;
    await client.signInWithPassword(creds, {
      password: async () => password,
      onError: async (err) => {
        authError = err;
        return true;
      },
    });
    if (authError) throw new Error("Mật khẩu hai bước chưa đúng.");

    const finalSession = client.session.save();
    const sessionEnc = encryptSecret(finalSession, tokenAad(userId, "telegram", "meta"));
    await upsertConnectedAccount({
      userId,
      channel: "telegram",
      externalAccountId: pending.phone,
      metaJson: JSON.stringify({ stringSessionEnc: sessionEnc, phone: pending.phone }),
      needsReconnect: false,
    });
    await deleteTelegramPendingAuth(userId);
    return { status: "connected" };
  } finally {
    await client.disconnect().catch(() => {});
  }
}

export async function disconnectTelegram(userId: string): Promise<void> {
  const account = await getConnectedAccount(userId, "telegram");
  await deleteTelegramPendingAuth(userId);
  if (!account) return;

  const creds = getTelegramAppCredentials();
  if (creds && account.metaJson) {
    try {
      const meta = JSON.parse(account.metaJson) as { stringSessionEnc?: string };
      if (meta.stringSessionEnc) {
        const sessionStr = decryptSecret(meta.stringSessionEnc, tokenAad(userId, "telegram", "meta"));
        const gramjs = await loadGramJs();
        const client = new gramjs.TelegramClient(new gramjs.sessions.StringSession(sessionStr), creds.apiId, creds.apiHash, {
          connectionRetries: 1,
        });
        try {
          await client.connect();
          await client.invoke(new gramjs.Api.auth.LogOut());
        } finally {
          await client.disconnect().catch(() => {});
        }
      }
    } catch {
      // Best effort remote logout; always delete local StringSession
    }
  }
  await deleteConnectedAccount(userId, "telegram");
}

export const telegramConnector: Connector = {
  id: "telegram",
  mode: "session",

  async sync(account: ConnectedAccount, cursor: string | null): Promise<SyncResult> {
    const creds = getTelegramAppCredentials();
    if (!creds) throw new Error("Thiếu LIFE_INBOX_TELEGRAM_API_ID / HASH.");
    if (!account.metaJson) throw new Error("Thiếu phiên StringSession Telegram. Vui lòng kết nối lại.");

    const meta = JSON.parse(account.metaJson) as { stringSessionEnc?: string };
    if (!meta.stringSessionEnc) throw new Error("Phiên Telegram không hợp lệ.");

    const sessionString = decryptSecret(meta.stringSessionEnc, tokenAad(account.userId, "telegram", "meta"));
    const gramjs = await loadGramJs();
    const client = new gramjs.TelegramClient(new gramjs.sessions.StringSession(sessionString), creds.apiId, creds.apiHash, {
      connectionRetries: 2,
    });

    let prevCursors: Record<string, number> = {};
    if (cursor) {
      try {
        prevCursors = JSON.parse(cursor) as Record<string, number>;
      } catch {
        prevCursors = {};
      }
    }
    const nextCursors: Record<string, number> = { ...prevCursors };

    try {
      await client.connect();
      // Rule: cap at 30 chats per sync to avoid FLOOD_WAIT
      const dialogs = await client.getDialogs({ limit: 30 });
      const messages: UnifiedMessage[] = [];
      const sevenDaysAgoSec = Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60;

      for (const dialog of dialogs) {
        const dialogKey = String(dialog.id);
        const minId = prevCursors[dialogKey] ?? 0;
        const rawMessages = await client.getMessages(dialog.inputEntity ?? dialog.id, {
          limit: 30,
          minId: minId > 0 ? minId : undefined,
        });

        let maxId = minId;
        for (const raw of rawMessages) {
          if (raw.id > maxId) maxId = raw.id;
          if (!minId && typeof raw.date === "number" && raw.date < sevenDaysAgoSec) continue;
          const mapped = mapTelegramMessage(account.userId, dialog, raw);
          if (mapped) messages.push(mapped);
          if (messages.length >= 100) break;
        }
        if (maxId > 0) nextCursors[dialogKey] = maxId;
        if (messages.length >= 100) break;
      }

      return {
        messages,
        nextCursor: JSON.stringify(nextCursors),
      };
    } finally {
      await client.disconnect().catch(() => {});
    }
  },
};
