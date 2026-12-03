import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient, type Client } from "@libsql/client/web";

let database: DatabaseSync | undefined;
let databasePath: string | undefined;

const schema = `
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
    CREATE TABLE IF NOT EXISTS jira_issue_subjects (
      connection_id TEXT NOT NULL REFERENCES connected_accounts(id) ON DELETE CASCADE,
      thread_id TEXT NOT NULL,
      account_id TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      retrieved_at INTEGER NOT NULL,
      PRIMARY KEY (connection_id, thread_id, account_id)
    );
    CREATE INDEX IF NOT EXISTS idx_jira_subject ON jira_issue_subjects (account_id);
    CREATE TABLE IF NOT EXISTS jira_privacy_reports (
      fingerprint TEXT PRIMARY KEY,
      next_report_at INTEGER NOT NULL,
      erased_at INTEGER NOT NULL DEFAULT 0,
      closed INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS jira_privacy_job (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      lease_until INTEGER NOT NULL DEFAULT 0,
      retry_at INTEGER NOT NULL DEFAULT 0
    );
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
  `;

export function getDb(): DatabaseSync {
  const path = resolve(/* turbopackIgnore: true */ process.env.LIFE_INBOX_DB ?? ".data/life-inbox.sqlite");
  if (database && databasePath === path) return database;
  if (database) {
    database.close();
    database = undefined;
  }
  mkdirSync(dirname(path), { recursive: true });
  const connection = new DatabaseSync(path);
  connection.exec(`PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; ${schema}`);
  database = connection;
  databasePath = path;
  return connection;
}

type SqlValue = string | number | null;
type Statement = { sql: string; args?: SqlValue[] };
type Row = Record<string, unknown>;
let cloudDatabase: Promise<Client> | undefined;

function getCloudDatabase() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    if (process.env.VERCEL === "1") throw new Error("TURSO_DATABASE_URL is required on Vercel.");
    return;
  }
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!authToken) throw new Error("TURSO_AUTH_TOKEN is required for the remote database.");
  cloudDatabase ??= (async () => {
    const client = createClient({ url, authToken });
    try {
      await client.executeMultiple(schema);
      return client;
    } catch (error) {
      client.close();
      cloudDatabase = undefined;
      throw error;
    }
  })();
  return cloudDatabase;
}

export const appDb = {
  prepare(sql: string) {
    return {
      async get(...args: SqlValue[]): Promise<Row | undefined> {
        const remote = getCloudDatabase();
        if (remote) return (await (await remote).execute({ sql, args })).rows[0];
        return getDb().prepare(sql).get(...args);
      },
      async all(...args: SqlValue[]): Promise<Row[]> {
        const remote = getCloudDatabase();
        if (remote) return (await (await remote).execute({ sql, args })).rows;
        return getDb().prepare(sql).all(...args);
      },
      async run(...args: SqlValue[]) {
        const remote = getCloudDatabase();
        if (remote) return { changes: (await (await remote).execute({ sql, args })).rowsAffected };
        return getDb().prepare(sql).run(...args);
      },
    };
  },
  async batch(statements: Statement[]) {
    if (!statements.length) return;
    const remote = getCloudDatabase();
    if (remote) {
      await (await remote).batch(statements, "write");
      return;
    }
    const db = getDb();
    db.exec("BEGIN IMMEDIATE");
    try {
      const prepared = new Map<string, ReturnType<DatabaseSync["prepare"]>>();
      for (const { sql, args } of statements) {
        if (!prepared.has(sql)) prepared.set(sql, db.prepare(sql));
        prepared.get(sql)!.run(...(args ?? []));
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  },
};

export function resetDbForTesting() {
  if (database) {
    try { database.close(); } catch { /* ignore */ }
  }
  database = undefined;
  databasePath = undefined;
}
