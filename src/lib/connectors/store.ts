import { randomUUID } from "node:crypto";
import { appDb } from "@/lib/db";
import { jiraPrivacyFingerprint } from "./crypto";
import { SyncError } from "./sync-error";
import type { ChannelId, ConnectedAccount, SyncResult, SyncState, UnifiedMessage, WorkItemMeta } from "./types";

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
  const userId = String(row.user_id);
  const storedId = String(row.id);
  const prefix = userId + ":";
  return {
    id: storedId.startsWith(prefix) ? storedId.slice(prefix.length) : storedId,
    userId,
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

export async function upsertConnectedAccount(input: {
  userId: string;
  channel: ChannelId;
  externalAccountId?: string;
  accessTokenEnc?: string | null;
  refreshTokenEnc?: string | null;
  expiresAt?: number | null;
  metaJson?: string | null;
  needsReconnect?: boolean;
}): Promise<ConnectedAccount> {
  const existing = await getConnectedAccount(input.userId, input.channel);
  await appDb.batch(accountStatements(input, existing?.externalAccountId));
  return (await getConnectedAccount(input.userId, input.channel))!;
}

function accountStatements(input: Parameters<typeof upsertConnectedAccount>[0], knownAccountId = "") {
  return [{
    sql: `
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
  `,
    args: [randomUUID(), input.userId, input.channel, input.externalAccountId ?? knownAccountId, input.accessTokenEnc ?? null,
      input.refreshTokenEnc ?? null, input.expiresAt ?? null, input.metaJson ?? null, input.needsReconnect ? 1 : 0, Date.now()],
  }, {
    sql: `INSERT INTO sync_state (account_id, cursor, last_synced_at, last_error)
      SELECT id, NULL, NULL, NULL FROM connected_accounts WHERE user_id = ? AND channel = ?
      ON CONFLICT(account_id) DO NOTHING`,
    args: [input.userId, input.channel],
  }];
}

export async function getConnectedAccount(userId: string, channel: ChannelId): Promise<ConnectedAccount | null> {
  const row = await appDb
    .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND channel = ?")
    .get(userId, channel) as Record<string, unknown> | undefined;
  return row ? mapAccountRow(row) : null;
}

export async function getConnectedAccountById(accountId: string): Promise<ConnectedAccount | null> {
  const row = await appDb
    .prepare("SELECT * FROM connected_accounts WHERE id = ?")
    .get(accountId) as Record<string, unknown> | undefined;
  return row ? mapAccountRow(row) : null;
}

export async function getConnectedAccounts(userId: string): Promise<ConnectedAccount[]> {
  const rows = await appDb
    .prepare("SELECT * FROM connected_accounts WHERE user_id = ? ORDER BY updated_at DESC")
    .all(userId) as Record<string, unknown>[];
  return rows.map(mapAccountRow);
}

export async function findConnectedAccountForWebhook(channel: ChannelId, externalAccountId?: string): Promise<ConnectedAccount | null> {
  const db = appDb;
  if (externalAccountId) {
    const exact = await db
      .prepare("SELECT * FROM connected_accounts WHERE channel = ? AND external_account_id = ? ORDER BY updated_at DESC LIMIT 1")
      .get(channel, externalAccountId) as Record<string, unknown> | undefined;
    if (exact) return mapAccountRow(exact);
  }
  const latest = await db
    .prepare("SELECT * FROM connected_accounts WHERE channel = ? ORDER BY updated_at DESC LIMIT 1")
    .get(channel) as Record<string, unknown> | undefined;
  if (latest) return mapAccountRow(latest);
  // Demo fallback: attach to the first user if webhook env secret is configured directly
  const firstUser = await db
    .prepare("SELECT id FROM users ORDER BY rowid ASC LIMIT 1")
    .get() as Record<string, unknown> | undefined;
  if (!firstUser) return null;
  return upsertConnectedAccount({
    userId: String(firstUser.id),
    channel,
    externalAccountId: externalAccountId ?? "demo-webhook",
  });
}

export async function updateAccountTokens(
  accountId: string,
  accessTokenEnc: string | null,
  refreshTokenEnc: string | null,
  expiresAt: number | null,
  metaJson?: string | null,
) {
  const db = appDb;
  if (metaJson !== undefined) {
    await db.prepare(`
      UPDATE connected_accounts
      SET access_token_enc = ?, refresh_token_enc = COALESCE(?, refresh_token_enc),
          expires_at = ?, meta_json = ?, needs_reconnect = 0, updated_at = ?
      WHERE id = ?
    `).run(accessTokenEnc, refreshTokenEnc, expiresAt, metaJson, Date.now(), accountId);
  } else {
    await db.prepare(`
      UPDATE connected_accounts
      SET access_token_enc = ?, refresh_token_enc = COALESCE(?, refresh_token_enc),
          expires_at = ?, needs_reconnect = 0, updated_at = ?
      WHERE id = ?
    `).run(accessTokenEnc, refreshTokenEnc, expiresAt, Date.now(), accountId);
  }
}

export async function markAccountNeedsReconnect(accountId: string, needsReconnect: boolean) {
  await appDb
    .prepare("UPDATE connected_accounts SET needs_reconnect = ?, updated_at = ? WHERE id = ?")
    .run(needsReconnect ? 1 : 0, Date.now(), accountId);
}

export async function clearRevokedJiraGrant(account: ConnectedAccount) {
  const currentGrant = "id = ? AND refresh_token_enc IS ?";
  const args = [account.id, account.refreshTokenEnc];
  await appDb.batch([
    { sql: `DELETE FROM messages WHERE channel = 'jira' AND user_id IN (SELECT user_id FROM connected_accounts WHERE ${currentGrant})`, args },
    { sql: `DELETE FROM jira_issue_subjects WHERE connection_id IN (SELECT id FROM connected_accounts WHERE ${currentGrant})`, args },
    { sql: `UPDATE connected_accounts SET needs_reconnect = 1, access_token_enc = NULL,
        refresh_token_enc = NULL, expires_at = NULL WHERE ${currentGrant}`, args },
  ]);
}

function disconnectStatements(userId: string, channel: ChannelId) {
  const args = [userId, channel];
  const statements = [
    { sql: "DELETE FROM sync_state WHERE account_id IN (SELECT id FROM connected_accounts WHERE user_id = ? AND channel = ?)", args },
    { sql: "DELETE FROM connected_accounts WHERE user_id = ? AND channel = ?", args },
    { sql: "DELETE FROM messages WHERE user_id = ? AND channel = ?", args },
  ];
  if (channel === "gmail" || channel === "teams") {
    statements.push({ sql: "DELETE FROM provider_connections WHERE user_id = ? AND provider = ?", args });
  }
  return statements;
}

export async function deleteConnectedAccount(userId: string, channel: ChannelId) {
  await appDb.batch(disconnectStatements(userId, channel));
}

export async function replaceOAuthAccount(input: Parameters<typeof upsertConnectedAccount>[0]) {
  await appDb.batch([...disconnectStatements(input.userId, input.channel), ...accountStatements(input)]);
}

export async function upsertMessages(messages: UnifiedMessage[], options?: {
  preserveReadState?: boolean;
  connectionId?: string;
  jiraPrivacy?: SyncResult["jiraPrivacy"];
}): Promise<number> {
  if (!messages.length) return 0;
  const preserveRead = options?.preserveReadState ?? false;
  const jiraPrivacy = options?.jiraPrivacy;
  const connectionId = options?.connectionId ?? null;
  const allowJiraWrite = `
    NOT EXISTS (
      SELECT 1 FROM jira_privacy_reports
      WHERE fingerprint IN (SELECT value FROM json_each(?))
        AND (closed = 1 OR erased_at >= ?)
    )
  `;
  const sql = `
    INSERT INTO messages (
      id, user_id, channel, external_id, thread_id, thread_title,
      layout, sender_name, sender_address, body_text, sent_at,
      is_read, source_url, meta_json
    ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (? IS NULL OR EXISTS (SELECT 1 FROM connected_accounts WHERE id = ? AND needs_reconnect = 0))
      ${jiraPrivacy ? `AND ${allowJiraWrite}` : ""}
    ON CONFLICT(user_id, channel, external_id) DO UPDATE SET
      thread_id = excluded.thread_id,
      thread_title = excluded.thread_title,
      layout = excluded.layout,
      sender_name = excluded.sender_name,
      sender_address = ${jiraPrivacy ? "excluded.sender_address" : "COALESCE(excluded.sender_address, messages.sender_address)"},
      body_text = excluded.body_text,
      sent_at = excluded.sent_at,
      is_read = ${preserveRead ? "CASE WHEN messages.is_read = 1 THEN 1 ELSE excluded.is_read END" : "excluded.is_read"},
      source_url = COALESCE(excluded.source_url, messages.source_url),
      meta_json = COALESCE(excluded.meta_json, messages.meta_json)
  `;

  const subjects = new Map((jiraPrivacy ? [...new Set(messages.map(message => message.threadId))] : []).map(thread => {
    const ids = jiraPrivacy?.subjectsByThread.get(thread) ?? [];
    const pairs = ids.map(id => [id, jiraPrivacyFingerprint(id)]);
    return [thread, { pairs, fingerprints: JSON.stringify(pairs.map(([, fingerprint]) => fingerprint)) }];
  }));
  if (jiraPrivacy && (!connectionId || [...subjects.values()].some(subject => !subject.pairs.length))) {
    throw new SyncError("jiraPrivacyMissing");
  }
  const statements = messages.map(m => ({ sql, args: [
      `${m.userId}:${m.id}`,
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
      connectionId,
      connectionId,
      ...(jiraPrivacy ? [subjects.get(m.threadId)!.fingerprints, jiraPrivacy.retrievedAt] : []),
    ] }));
  if (jiraPrivacy) {
    for (const [thread, { pairs, fingerprints }] of subjects) {
      statements.push({
        sql: `
          INSERT INTO jira_issue_subjects (connection_id, thread_id, account_id, fingerprint, retrieved_at)
          SELECT ?, ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), ? FROM json_each(?)
          WHERE EXISTS (SELECT 1 FROM connected_accounts WHERE id = ? AND needs_reconnect = 0)
            AND ${allowJiraWrite}
          ON CONFLICT(connection_id, thread_id, account_id) DO NOTHING
        `,
        args: [connectionId, thread, jiraPrivacy.retrievedAt, JSON.stringify(pairs), connectionId, fingerprints, jiraPrivacy.retrievedAt],
      });
    }
  }
  await appDb.batch(statements);
  return messages.length;
}

export async function insertMessagesIgnore(messages: UnifiedMessage[]): Promise<number> {
  if (!messages.length) return 0;
  const db = appDb;
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO messages (
      id, user_id, channel, external_id, thread_id, thread_title,
      layout, sender_name, sender_address, body_text, sent_at,
      is_read, source_url, meta_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  let inserted = 0;
  for (const m of messages) {
    const result = await stmt.run(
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

export async function listUserMessages(userId: string, options?: { channels?: ChannelId[]; limit?: number }): Promise<UnifiedMessage[]> {
  const db = appDb;
  const limit = Math.min(Math.max(options?.limit ?? 300, 1), 1000);
  if (options?.channels?.length) {
    const placeholders = options.channels.map(() => "?").join(", ");
    const rows = await db
      .prepare(`SELECT * FROM messages WHERE user_id = ? AND channel IN (${placeholders}) ORDER BY sent_at DESC LIMIT ?`)
      .all(userId, ...options.channels, limit) as Record<string, unknown>[];
    return rows.map(mapMessageRow);
  }
  const rows = await db
    .prepare("SELECT * FROM messages WHERE user_id = ? ORDER BY sent_at DESC LIMIT ?")
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map(mapMessageRow);
}

export async function markMessageRead(userId: string, messageId: string, isRead = true): Promise<boolean> {
  const result = await appDb
    .prepare("UPDATE messages SET is_read = ? WHERE user_id = ? AND id IN (?, ?)")
    .run(isRead ? 1 : 0, userId, messageId, userId + ":" + messageId);
  return Number(result.changes) > 0;
}

export async function getUserMessage(userId: string, messageId: string): Promise<UnifiedMessage | null> {
  const row = await appDb.prepare("SELECT * FROM messages WHERE user_id = ? AND id IN (?, ?) LIMIT 1")
    .get(userId, messageId, `${userId}:${messageId}`);
  return row ? mapMessageRow(row) : null;
}

export async function updateMessageMeta(userId: string, messageId: string, patch: Partial<WorkItemMeta>): Promise<void> {
  const existing = await getUserMessage(userId, messageId);
  if (!existing) return;
  const merged: WorkItemMeta = { ...(existing.meta ?? {}), ...patch };
  await appDb
    .prepare("UPDATE messages SET meta_json = ? WHERE user_id = ? AND id IN (?, ?)")
    .run(JSON.stringify(merged), userId, messageId, `${userId}:${messageId}`);
}

export async function getSyncState(accountId: string): Promise<SyncState | null> {
  const row = await appDb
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

export async function listSyncStates(userId: string): Promise<Record<string, SyncState & { channel: ChannelId; needsReconnect: boolean }>> {
  const rows = await appDb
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

export async function upsertSyncState(accountId: string, patch: { cursor?: string | null; lastSyncedAt?: number | null; lastError?: string | null }) {
  await appDb
    .prepare(`
      INSERT INTO sync_state (account_id, cursor, last_synced_at, last_error)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM connected_accounts WHERE id = ?)
      ON CONFLICT(account_id) DO UPDATE SET
        cursor = CASE WHEN ? THEN excluded.cursor ELSE sync_state.cursor END,
        last_synced_at = CASE WHEN ? THEN excluded.last_synced_at ELSE sync_state.last_synced_at END,
        last_error = CASE WHEN ? THEN excluded.last_error ELSE sync_state.last_error END
    `)
    .run(
      accountId,
      patch.cursor ?? null,
      patch.lastSyncedAt ?? null,
      patch.lastError ?? null,
      accountId,
      patch.cursor === undefined ? 0 : 1,
      patch.lastSyncedAt === undefined ? 0 : 1,
      patch.lastError === undefined ? 0 : 1,
    );
}

export async function upsertMessengerContact(userId: string, psid: string, name: string) {
  if (!psid || !name.trim()) return;
  await appDb
    .prepare(`
      INSERT INTO messenger_contacts (user_id, psid, name, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, psid) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at
    `)
    .run(userId, psid, name.trim(), Date.now());
}

export async function getMessengerContactName(userId: string, psid: string): Promise<string | null> {
  const row = await appDb
    .prepare("SELECT name FROM messenger_contacts WHERE user_id = ? AND psid = ?")
    .get(userId, psid) as Record<string, unknown> | undefined;
  return typeof row?.name === "string" ? row.name : null;
}

export async function saveTelegramPendingAuth(input: {
  userId: string;
  phone: string;
  phoneCodeHash: string;
  sessionEnc: string;
  stage: "code" | "password";
}) {
  await appDb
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

export async function getTelegramPendingAuth(userId: string) {
  const db = appDb;
  await db.prepare("DELETE FROM telegram_pending_auth WHERE expires_at <= ?").run(Date.now());
  const row = await db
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

export async function deleteTelegramPendingAuth(userId: string) {
  await appDb.prepare("DELETE FROM telegram_pending_auth WHERE user_id = ?").run(userId);
}
