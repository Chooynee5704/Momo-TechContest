import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

let database: DatabaseSync | undefined;
let databasePath: string | undefined;

export function getDb(): DatabaseSync {
  const path = resolve(/* turbopackIgnore: true */ process.env.LIFE_INBOX_DB ?? ".data/life-inbox.sqlite");
  if (database && databasePath === path) return database;
  if (database) {
    try { database.close(); } catch { /* ignore */ }
    database = undefined;
  }
  mkdirSync(dirname(path), { recursive: true });
  const connection = new DatabaseSync(path);
  connection.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, password_hash TEXT NOT NULL, channels TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS provider_attempts (
      state_hash TEXT PRIMARY KEY, session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
      provider TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS provider_connections (
      user_id TEXT NOT NULL REFERENCES users(id), provider TEXT NOT NULL, grant TEXT NOT NULL,
      PRIMARY KEY (user_id, provider)
    );
    CREATE TABLE IF NOT EXISTS login_attempts (
      email TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS connected_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      external_account_id TEXT NOT NULL DEFAULT '',
      access_token_enc TEXT,
      refresh_token_enc TEXT,
      expires_at INTEGER,
      meta_json TEXT,
      needs_reconnect INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      UNIQUE (user_id, channel)
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      external_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      thread_title TEXT NOT NULL,
      layout TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_address TEXT,
      body_text TEXT NOT NULL,
      sent_at TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      source_url TEXT,
      meta_json TEXT,
      UNIQUE (user_id, channel, external_id)
    );
    CREATE INDEX IF NOT EXISTS idx_messages_user_sent ON messages (user_id, sent_at DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_user_channel ON messages (user_id, channel);
    CREATE TABLE IF NOT EXISTS sync_state (
      account_id TEXT PRIMARY KEY REFERENCES connected_accounts(id) ON DELETE CASCADE,
      cursor TEXT,
      last_synced_at INTEGER,
      last_error TEXT
    );
    CREATE TABLE IF NOT EXISTS messenger_contacts (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      psid TEXT NOT NULL,
      name TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, psid)
    );
    CREATE TABLE IF NOT EXISTS telegram_pending_auth (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      phone TEXT NOT NULL,
      phone_code_hash TEXT NOT NULL,
      session_enc TEXT NOT NULL,
      stage TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);
  database = connection;
  databasePath = path;
  return connection;
}

export function resetDbForTesting() {
  if (database) {
    try { database.close(); } catch { /* ignore */ }
  }
  database = undefined;
  databasePath = undefined;
}
