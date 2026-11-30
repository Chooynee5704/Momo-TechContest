import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import type { ChannelId, ConnectedAccount, SyncState, UnifiedMessage, WorkItemMeta } from "./types";

function mapAccountRow(row: Record<string, unknown>): ConnectedAccount {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    channel: String(row.channel) as ChannelId,
    externalAccountId: String(row.external_account_id ?? ""),
    accessTokenEnc: typeof row.access_token_enc === "string" ? row.access_token_enc : null,
    refreshTokenEnc: typeof row.refresh_token_enc === "string" ? row.refresh_token_enc : null,
    expiresAt: typeof row.expires_at === "number" ? row.expires_at : null,
    metaJson: typeof row.meta_json === "string" ? row.meta_json : null,
    needsReconnect: Boolean(row.needs_reconnect),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

function mapMessageRow(row: Record<string, unknown>): UnifiedMessage {
  let meta: WorkItemMeta | undefined;
  if (typeof row.meta_json === "string" && row.meta_json) {
    try {
      meta = JSON.parse(row.meta_json) as WorkItemMeta;
    } catch {
      meta = undefined;
    }
  }
  return {
    id: String(row.id),
    userId: String(row.user_id),
    channel: String(row.channel) as ChannelId,
    externalId: String(row.external_id),
    threadId: String(row.thread_id),
    threadTitle: String(row.thread_title),
    layout: String(row.layout) as UnifiedMessage["layout"],
    senderName: String(row.sender_name),
    senderAddress: typeof row.sender_address === "string" ? row.sender_address : undefined,
    bodyText: String(row.body_text),
    sentAt: String(row.sent_at),
    isRead: Boolean(row.is_read),
    sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
    meta,
  };
}

export function upsertConnectedAccount(input: {
  userId: string;
  channel: ChannelId;
  externalAccountId?: string;
  accessTokenEnc?: string | null;
  refreshTokenEnc?: string | null;
  expiresAt?: number | null;
  metaJson?: string | null;
  needsReconnect?: boolean;
}): ConnectedAccount {
  const db = getDb();
  const now = Date.now();
  const existing = getConnectedAccount(input.userId, input.channel);
  const id = existing?.id ?? randomUUID();

  db.prepare(`
    INSERT INTO connected_accounts (
      id, user_id, channel, external_account_id,
      access_token_enc, refresh_token_enc, expires_at,
      meta_json, needs_reconnect, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, channel) DO UPDATE SET
      external_account_id = excluded.external_account_id,
      access_token_enc = excluded.access_token_enc,
      refresh_token_enc = COALESCE(excluded.refresh_token_enc, connected_accounts.refresh_token_enc),
      expires_at = excluded.expires_at,
      meta_json = COALESCE(excluded.meta_json, connected_accounts.meta_json),
      needs_reconnect = excluded.needs_reconnect,
      updated_at = excluded.updated_at
  `).run(
    id,
    input.userId,
    input.channel,
    input.externalAccountId ?? existing?.externalAccountId ?? "",
    input.accessTokenEnc ?? null,
    input.refreshTokenEnc ?? null,
    input.expiresAt ?? null,
    input.metaJson ?? null,
    input.needsReconnect ? 1 : 0,
    now,
  );

  db.prepare(`
    INSERT INTO sync_state (account_id, cursor, last_synced_at, last_error)
    VALUES (?, NULL, NULL, NULL)
    ON CONFLICT(account_id) DO NOTHING
  `).run(id);

  return getConnectedAccount(input.userId, input.channel)!;
}

export function getConnectedAccount(userId: string, channel: ChannelId): ConnectedAccount | null {
  const row = getDb()
    .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND channel = ?")
    .get(userId, channel) as Record<string, unknown> | undefined;
  return row ? mapAccountRow(row) : null;
}

export function getConnectedAccountById(accountId: string): ConnectedAccount | null {
  const row = getDb()
    .prepare("SELECT * FROM connected_accounts WHERE id = ?")
    .get(accountId) as Record<string, unknown> | undefined;
  return row ? mapAccountRow(row) : null;
}

export function getConnectedAccounts(userId: string): ConnectedAccount[] {
  const rows = getDb()
    .prepare("SELECT * FROM connected_accounts WHERE user_id = ? ORDER BY updated_at DESC")
    .all(userId) as Record<string, unknown>[];
  return rows.map(mapAccountRow);
}

export function findConnectedAccountForWebhook(channel: ChannelId, externalAccountId?: string): ConnectedAccount | null {
  const db = getDb();
  if (externalAccountId) {
    const exact = db
      .prepare("SELECT * FROM connected_accounts WHERE channel = ? AND external_account_id = ? ORDER BY updated_at DESC LIMIT 1")
      .get(channel, externalAccountId) as Record<string, unknown> | undefined;
    if (exact) return mapAccountRow(exact);
  }
  const latest = db
    .prepare("SELECT * FROM connected_accounts WHERE channel = ? ORDER BY updated_at DESC LIMIT 1")
    .get(channel) as Record<string, unknown> | undefined;
  if (latest) return mapAccountRow(latest);
  // Demo fallback: attach to the first user if webhook env secret is configured directly
  const firstUser = db
    .prepare("SELECT id FROM users ORDER BY rowid ASC LIMIT 1")
    .get() as Record<string, unknown> | undefined;
  if (!firstUser) return null;
  return upsertConnectedAccount({
    userId: String(firstUser.id),
    channel,
    externalAccountId: externalAccountId ?? "demo-webhook",
  });
}

export function updateAccountTokens(
  accountId: string,
  accessTokenEnc: string | null,
  refreshTokenEnc: string | null,
  expiresAt: number | null,
  metaJson?: string | null,
) {
  const db = getDb();
  if (metaJson !== undefined) {
    db.prepare(`
      UPDATE connected_accounts
      SET access_token_enc = ?, refresh_token_enc = COALESCE(?, refresh_token_enc),
          expires_at = ?, meta_json = ?, needs_reconnect = 0, updated_at = ?
      WHERE id = ?
    `).run(accessTokenEnc, refreshTokenEnc, expiresAt, metaJson, Date.now(), accountId);
  } else {
    db.prepare(`
      UPDATE connected_accounts
      SET access_token_enc = ?, refresh_token_enc = COALESCE(?, refresh_token_enc),
          expires_at = ?, needs_reconnect = 0, updated_at = ?
      WHERE id = ?
    `).run(accessTokenEnc, refreshTokenEnc, expiresAt, Date.now(), accountId);
  }
}

export function markAccountNeedsReconnect(accountId: string, needsReconnect: boolean) {
  getDb()
    .prepare("UPDATE connected_accounts SET needs_reconnect = ?, updated_at = ? WHERE id = ?")
    .run(needsReconnect ? 1 : 0, Date.now(), accountId);
}

export function deleteConnectedAccount(userId: string, channel: ChannelId) {
  const db = getDb();
  db.prepare("DELETE FROM connected_accounts WHERE user_id = ? AND channel = ?").run(userId, channel);
  if (channel === "gmail" || channel === "teams") {
    db.prepare("DELETE FROM provider_connections WHERE user_id = ? AND provider = ?").run(userId, channel);
  }
}

export function upsertMessages(messages: UnifiedMessage[], options?: { preserveReadState?: boolean }): number {
  if (!messages.length) return 0;
  const db = getDb();
  const preserveRead = options?.preserveReadState ?? false;
  const stmt = db.prepare(`
    INSERT INTO messages (
      id, user_id, channel, external_id, thread_id, thread_title,
      layout, sender_name, sender_address, body_text, sent_at,
      is_read, source_url, meta_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, channel, external_id) DO UPDATE SET
      thread_id = excluded.thread_id,
      thread_title = excluded.thread_title,
      layout = excluded.layout,
      sender_name = excluded.sender_name,
      sender_address = COALESCE(excluded.sender_address, messages.sender_address),
      body_text = excluded.body_text,
      sent_at = excluded.sent_at,
      is_read = ${preserveRead ? "CASE WHEN messages.is_read = 1 THEN 1 ELSE excluded.is_read END" : "excluded.is_read"},
      source_url = COALESCE(excluded.source_url, messages.source_url),
      meta_json = COALESCE(excluded.meta_json, messages.meta_json)
  `);

  let count = 0;
  for (const m of messages) {
    stmt.run(
      m.id,
      m.userId,
      m.channel,
      m.externalId,
      m.threadId,
      m.threadTitle,
      m.layout,
      m.senderName,
      m.senderAddress ?? null,
      m.bodyText,
      m.sentAt,
      m.isRead ? 1 : 0,
      m.sourceUrl ?? null,
      m.meta ? JSON.stringify(m.meta) : null,
    );
    count++;
  }
  return count;
}

export function insertMessagesIgnore(messages: UnifiedMessage[]): number {
  if (!messages.length) return 0;
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO messages (
      id, user_id, channel, external_id, thread_id, thread_title,
      layout, sender_name, sender_address, body_text, sent_at,
      is_read, source_url, meta_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  let inserted = 0;
  for (const m of messages) {
    const result = stmt.run(
      m.id,
      m.userId,
      m.channel,
      m.externalId,
      m.threadId,
      m.threadTitle,
      m.layout,
      m.senderName,
      m.senderAddress ?? null,
      m.bodyText,
      m.sentAt,
      m.isRead ? 1 : 0,
      m.sourceUrl ?? null,
      m.meta ? JSON.stringify(m.meta) : null,
    );
    if (result.changes) inserted++;
  }
  return inserted;
}

export function listUserMessages(userId: string, options?: { channels?: ChannelId[]; limit?: number }): UnifiedMessage[] {
  const db = getDb();
  const limit = Math.min(Math.max(options?.limit ?? 300, 1), 1000);
  if (options?.channels?.length) {
    const placeholders = options.channels.map(() => "?").join(", ");
    const rows = db
      .prepare(`SELECT * FROM messages WHERE user_id = ? AND channel IN (${placeholders}) ORDER BY sent_at DESC LIMIT ?`)
      .all(userId, ...options.channels, limit) as Record<string, unknown>[];
    return rows.map(mapMessageRow);
  }
  const rows = db
    .prepare("SELECT * FROM messages WHERE user_id = ? ORDER BY sent_at DESC LIMIT ?")
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map(mapMessageRow);
}

export function markMessageRead(userId: string, messageId: string, isRead = true): boolean {
  const result = getDb()
    .prepare("UPDATE messages SET is_read = ? WHERE user_id = ? AND id = ?")
    .run(isRead ? 1 : 0, userId, messageId);
  return Number(result.changes) > 0;
}

export function getSyncState(accountId: string): SyncState | null {
  const row = getDb()
    .prepare("SELECT * FROM sync_state WHERE account_id = ?")
    .get(accountId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    accountId: String(row.account_id),
    cursor: typeof row.cursor === "string" ? row.cursor : null,
    lastSyncedAt: typeof row.last_synced_at === "number" ? row.last_synced_at : null,
    lastError: typeof row.last_error === "string" ? row.last_error : null,
  };
}

export function listSyncStates(userId: string): Record<string, SyncState & { channel: ChannelId; needsReconnect: boolean }> {
  const rows = getDb()
    .prepare(`
      SELECT s.account_id, s.cursor, s.last_synced_at, s.last_error, a.channel, a.needs_reconnect
      FROM connected_accounts a
      LEFT JOIN sync_state s ON s.account_id = a.id
      WHERE a.user_id = ?
    `)
    .all(userId) as Record<string, unknown>[];
  const map: Record<string, SyncState & { channel: ChannelId; needsReconnect: boolean }> = {};
  for (const row of rows) {
    const channel = String(row.channel) as ChannelId;
    map[channel] = {
      accountId: String(row.account_id ?? ""),
      channel,
      cursor: typeof row.cursor === "string" ? row.cursor : null,
      lastSyncedAt: typeof row.last_synced_at === "number" ? row.last_synced_at : null,
      lastError: typeof row.last_error === "string" ? row.last_error : null,
      needsReconnect: Boolean(row.needs_reconnect),
    };
  }
  return map;
}

export function upsertSyncState(accountId: string, patch: { cursor?: string | null; lastSyncedAt?: number | null; lastError?: string | null }) {
  const current = getSyncState(accountId);
  getDb()
    .prepare(`
      INSERT INTO sync_state (account_id, cursor, last_synced_at, last_error)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(account_id) DO UPDATE SET
        cursor = excluded.cursor,
        last_synced_at = excluded.last_synced_at,
        last_error = excluded.last_error
    `)
    .run(
      accountId,
      patch.cursor !== undefined ? patch.cursor : (current?.cursor ?? null),
      patch.lastSyncedAt !== undefined ? patch.lastSyncedAt : (current?.lastSyncedAt ?? null),
      patch.lastError !== undefined ? patch.lastError : (current?.lastError ?? null),
    );
}

export function upsertMessengerContact(userId: string, psid: string, name: string) {
  if (!psid || !name.trim()) return;
  getDb()
    .prepare(`
      INSERT INTO messenger_contacts (user_id, psid, name, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, psid) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at
    `)
    .run(userId, psid, name.trim(), Date.now());
}

export function getMessengerContactName(userId: string, psid: string): string | null {
  const row = getDb()
    .prepare("SELECT name FROM messenger_contacts WHERE user_id = ? AND psid = ?")
    .get(userId, psid) as Record<string, unknown> | undefined;
  return typeof row?.name === "string" ? row.name : null;
}

export function saveTelegramPendingAuth(input: {
  userId: string;
  phone: string;
  phoneCodeHash: string;
  sessionEnc: string;
  stage: "code" | "password";
}) {
  getDb()
    .prepare(`
      INSERT INTO telegram_pending_auth (user_id, phone, phone_code_hash, session_enc, stage, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        phone = excluded.phone,
        phone_code_hash = excluded.phone_code_hash,
        session_enc = excluded.session_enc,
        stage = excluded.stage,
        expires_at = excluded.expires_at
    `)
    .run(input.userId, input.phone, input.phoneCodeHash, input.sessionEnc, input.stage, Date.now() + 15 * 60 * 1000);
}

export function getTelegramPendingAuth(userId: string) {
  const db = getDb();
  db.prepare("DELETE FROM telegram_pending_auth WHERE expires_at <= ?").run(Date.now());
  const row = db
    .prepare("SELECT * FROM telegram_pending_auth WHERE user_id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    userId: String(row.user_id),
    phone: String(row.phone),
    phoneCodeHash: String(row.phone_code_hash),
    sessionEnc: String(row.session_enc),
    stage: String(row.stage) as "code" | "password",
    expiresAt: Number(row.expires_at),
  };
}

export function deleteTelegramPendingAuth(userId: string) {
  getDb().prepare("DELETE FROM telegram_pending_auth WHERE user_id = ?").run(userId);
}
