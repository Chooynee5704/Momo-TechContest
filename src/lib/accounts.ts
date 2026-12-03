import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import type { ProviderId } from "@/app/connect/providers";
import { channels, type Channel } from "@/app/workspace-data";
import { appDb, getDb, resetDbForTesting } from "./db";
import { getOAuthAccounts, oauthProviderForChannel } from "./connectors/oauth-accounts";
import { isOAuthChannel } from "./connectors/types";

export { getDb, resetDbForTesting };

const deriveKey = promisify(scrypt);
const sessionCookie = "life-inbox-session";
const sessionSeconds = 7 * 24 * 60 * 60;

function db() {
  return appDb;
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isChannel(value: unknown): value is Channel {
  return typeof value === "string" && Object.hasOwn(channels, value);
}

export async function registerUser(name: string, email: string, password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveKey(password, salt, 64) as Buffer).toString("hex");
  const id = randomUUID();
  const result = await db().prepare("INSERT INTO users (id, name, email, salt, password_hash) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .run(id, name, email, salt, hash);
  return result.changes ? id : null;
}

export async function authenticate(email: string, password: string) {
  const now = Date.now();
  const connection = db();
  await connection.prepare("DELETE FROM login_attempts WHERE reset_at <= ?").run(now);
  const result = await connection.prepare(`
    INSERT INTO login_attempts (email, count, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(email) DO UPDATE SET count = count + 1 RETURNING count
  `).get(email, now + 15 * 60 * 1000);
  if (Number(result?.count) > 10) return { limited: true } as const;

  const record = await connection.prepare("SELECT id, salt, password_hash, channels FROM users WHERE email = ?").get(email);
  const hash = await deriveKey(password, String(record?.salt ?? "00000000000000000000000000000000"), 64) as Buffer;
  const expected = Buffer.from(String(record?.password_hash ?? "0".repeat(128)), "hex");
  if (!timingSafeEqual(hash, expected) || !record) return { id: null };
  await connection.prepare("DELETE FROM login_attempts WHERE email = ?").run(email);
  return { id: String(record.id), hasOpenedWorkspace: record.channels !== null };
}

export async function startSession(userId: string) {
  const jar = await cookies();
  const prior = jar.get(sessionCookie)?.value;
  if (prior) await db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(digest(prior));
  await db().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  const token = randomBytes(32).toString("base64url");
  await db().prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(digest(token), userId, Date.now() + sessionSeconds * 1000);
  jar.set(sessionCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionSeconds,
  });
}

export async function getUser() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const sessionHash = digest(token);
  const row = await db().prepare(`
    SELECT users.id, users.name, users.channels FROM users
    JOIN sessions ON sessions.user_id = users.id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(sessionHash, Date.now());
  if (!row) return null;
  const selection = typeof row.channels === "string" ? JSON.parse(row.channels) as unknown[] : null;
  return { id: String(row.id), name: String(row.name), sessionHash, selection: selection?.filter(isChannel) ?? null };
}

export async function saveChannels(userId: string, selection: Channel[]) {
  await db().prepare("UPDATE users SET channels = ? WHERE id = ?").run(JSON.stringify(selection), userId);
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) await db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(digest(token));
  jar.delete(sessionCookie);
}

export async function saveProviderAttempt(sessionHash: string, id: ProviderId, state: string, verifier: string) {
  const now = Date.now();
  const connection = db();
  await connection.prepare("DELETE FROM provider_attempts WHERE expires_at <= ?").run(now);
  await connection.prepare("INSERT INTO provider_attempts VALUES (?, ?, ?, ?, ?)")
    .run(digest(state), sessionHash, id, verifier, now + 10 * 60 * 1000);
}

export async function consumeProviderAttempt(sessionHash: string, id: ProviderId, state: string) {
  const result = await db().prepare(`
    DELETE FROM provider_attempts WHERE state_hash = ? AND session_hash = ? AND provider = ?
    AND expires_at > ? RETURNING verifier
  `).get(digest(state), sessionHash, id, Date.now());
  return typeof result?.verifier === "string" ? result.verifier : null;
}

export async function saveProviderConnection(userId: string, id: ProviderId, grant: string) {
  await db().prepare(`
    INSERT INTO provider_connections VALUES (?, ?, ?)
    ON CONFLICT(user_id, provider) DO UPDATE SET grant = excluded.grant
  `).run(userId, id, grant);
}

export async function getProviderConnections(userId: string): Promise<ProviderId[]> {
  return [...new Set((await getOAuthAccounts(userId)).flatMap(({ channel }) =>
    isOAuthChannel(channel) ? [oauthProviderForChannel(channel)] : []))];
}

export async function getProviderGrant(userId: string, provider: ProviderId) {
  const row = await db().prepare("SELECT grant FROM provider_connections WHERE user_id = ? AND provider = ?").get(userId, provider);
  return typeof row?.grant === "string" ? row.grant : null;
}
