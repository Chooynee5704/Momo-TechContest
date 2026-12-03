import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { PLACEHOLDERS } from "./placeholders";
import { SyncError } from "./sync-error";

export function getEncryptionKey(): Buffer | null {
  const raw = process.env.LIFE_INBOX_OAUTH_KEY?.trim();
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

export function requireEncryptionKey(): Buffer {
  const key = getEncryptionKey();
  if (!key) {
    throw new SyncError("missingEncryptionKey");
  }
  return key;
}

export function encryptSecret(plaintext: string, aad: string, keyOverride?: Buffer): string {
  const key = keyOverride ?? requireEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}

export function decryptSecret(encoded: string, aad: string, keyOverride?: Buffer): string {
  const key = keyOverride ?? requireEncryptionKey();
  const parts = encoded.split(".");
  if (parts.length !== 3) throw new SyncError("invalidEncryptedData");
  const [iv, tag, data] = parts.map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function jiraPrivacyFingerprint(accountId: string): string {
  return createHmac("sha256", requireEncryptionKey()).update("jira-privacy:" + accountId).digest("hex");
}

export function timingSafeEqualText(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB) && Buffer.byteLength(a, "utf8") === Buffer.byteLength(b, "utf8");
}

export function verifyHmacSha256Signature(rawBody: string, secret: string, signatureHeader: string | null): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  return timingSafeEqualText(signatureHeader.trim().toLowerCase(), expected.toLowerCase());
}

export function stripHtml(input: string): string {
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function parseSenderHeader(raw: string): { name: string; address?: string } {
  const cleaned = raw.trim();
  if (!cleaned) return { name: PLACEHOLDERS.unknownSender };
  const match = cleaned.match(/^(?:"?([^"<]+?)"?\s*)?<([^>]+)>$/);
  if (match) {
    const name = match[1]?.trim();
    const address = match[2]?.trim();
    return { name: name || address || cleaned, address };
  }
  if (cleaned.includes("@")) return { name: cleaned, address: cleaned };
  return { name: cleaned };
}
