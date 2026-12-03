import { appDb } from "@/lib/db";
import { providerConfig } from "@/lib/provider-oauth";
import { getConnectedAccountById } from "./store";
import { ensureFreshAccessToken } from "./token-manager";

const DAY = 86_400_000;
const CYCLE = 7 * DAY;
const REPORT_URL = "https://api.atlassian.com/app/report-accounts/";

type Subject = { account_id: string; fingerprint: string; retrieved_at: number };
type Erasure = "closed" | "updated";

function duration(header: string | null, unit: number): number | undefined {
  if (!header || !/^\d+$/.test(header.trim())) return undefined;
  const ms = Number(header) * unit;
  return Number.isSafeInteger(ms) && ms > 0 ? ms : undefined;
}

async function reportAccessTokens() {
  const clientId = providerConfig("atlassian")?.clientId;
  if (!clientId) return [];
  return appDb.prepare(`
    SELECT id FROM connected_accounts
    WHERE channel = 'jira' AND needs_reconnect = 0 AND json_extract(meta_json, '$.oauthClientId') = ?
    ORDER BY (user_id = ?) DESC, updated_at, id
    LIMIT 5
  `).all(clientId, process.env.LIFE_INBOX_JIRA_REPORTER_USER_ID ?? "");
}

async function saveReport(subjects: Subject[], changes: Map<string, Erasure>, now: number, nextReportAt: number) {
  const statements: { sql: string; args: (string | number)[] }[] = [];
  for (const subject of subjects) {
    const change = changes.get(subject.account_id);
    statements.push({
      sql: `
        INSERT INTO jira_privacy_reports (fingerprint, next_report_at, erased_at, closed) VALUES (?, ?, ?, ?)
        ON CONFLICT(fingerprint) DO UPDATE SET next_report_at = excluded.next_report_at,
          erased_at = MAX(erased_at, excluded.erased_at), closed = MAX(closed, excluded.closed)
      `,
      args: [subject.fingerprint, nextReportAt, change ? now : 0, Number(change === "closed")],
    });
  }
  if (changes.size) {
    const accounts = JSON.stringify([...changes.keys()]);
    const affected = "SELECT connection_id, thread_id FROM jira_issue_subjects WHERE account_id IN (SELECT value FROM json_each(?))";
    statements.push({
      sql: `DELETE FROM messages WHERE channel = 'jira' AND (user_id, thread_id) IN (
        SELECT c.user_id, s.thread_id FROM (${affected}) s JOIN connected_accounts c ON c.id = s.connection_id
      )`,
      args: [accounts],
    }, {
      sql: `DELETE FROM jira_issue_subjects WHERE (connection_id, thread_id) IN (${affected})`,
      args: [accounts],
    });
  }
  await appDb.batch(statements);
}

export async function reportJiraPersonalData(fetchReport = fetch) {
  const now = Date.now();
  const leaseUntil = now + 5 * 60_000;
  await appDb.prepare("INSERT OR IGNORE INTO jira_privacy_job (id) VALUES (1)").run();
  const lease = await appDb.prepare(`
    UPDATE jira_privacy_job SET lease_until = ? WHERE id = 1 AND lease_until <= ? AND retry_at <= ?
  `).run(leaseUntil, now, now);
  if (!lease.changes) return { reported: 0, erased: 0, deferred: true };

  try {
    // Pre-reporting cache entries cannot be attributed to their Atlassian subjects.
    await appDb.prepare(`
      DELETE FROM messages WHERE channel = 'jira' AND NOT EXISTS (
        SELECT 1 FROM jira_issue_subjects s JOIN connected_accounts c ON c.id = s.connection_id
        WHERE c.user_id = messages.user_id AND s.thread_id = messages.thread_id
      )
    `).run();
    await appDb.prepare(`
      DELETE FROM jira_privacy_reports WHERE closed = 0 AND next_report_at <= ? AND NOT EXISTS (
        SELECT 1 FROM jira_issue_subjects WHERE fingerprint = jira_privacy_reports.fingerprint
      )
    `).run(now);
    const due = appDb.prepare(`
      SELECT s.account_id, s.fingerprint, MIN(s.retrieved_at) AS retrieved_at
      FROM jira_issue_subjects s LEFT JOIN jira_privacy_reports p ON p.fingerprint = s.fingerprint
      WHERE COALESCE(p.next_report_at, 0) <= ? AND COALESCE(p.closed, 0) = 0
      GROUP BY s.account_id, s.fingerprint ORDER BY COALESCE(p.next_report_at, 0), s.account_id LIMIT 90
    `);
    let reported = 0;
    let erased = 0;
    let accessToken: string | undefined;
    for (let batch = 0; batch < 4; batch++) {
      const subjects = await due.all(now) as Subject[];
      if (!subjects.length) break;
      const report = (token: string) => fetchReport(REPORT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ accounts: subjects.map(subject => ({
          accountId: subject.account_id,
          updatedAt: new Date(subject.retrieved_at).toISOString(),
        })) }),
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });

      let response: Response | undefined;
      if (accessToken) response = await report(accessToken);
      else {
        for (const { id } of await reportAccessTokens()) {
          const account = await getConnectedAccountById(String(id));
          if (!account) continue;
          const token = await ensureFreshAccessToken(account).catch(() => null);
          if (!token) continue;
          response = await report(token);
          if (response.status === 401 || response.status === 403) continue;
          accessToken = token;
          break;
        }
      }
      if (!response) throw new Error("No active Jira OAuth grant for personal data reporting.");
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const retryAt = Date.now() + (duration(retryAfter, 1000) ?? DAY);
        const retryDate = retryAfter && !/^\d+$/.test(retryAfter) ? Date.parse(retryAfter) : NaN;
        await appDb.prepare("UPDATE jira_privacy_job SET retry_at = ? WHERE id = 1")
          .run(retryDate > Date.now() ? retryDate : retryAt);
        return { reported, erased, deferred: true };
      }
      if (response.status !== 200 && response.status !== 204) {
        throw new Error(`Jira personal data reporting returned HTTP ${response.status}.`);
      }

      const changes = new Map<string, Erasure>();
      if (response.status === 200) {
        const payload = await response.json() as { accounts?: { accountId?: string; status?: string }[] };
        if (!Array.isArray(payload.accounts)) throw new Error("Invalid Jira personal data reporting response.");
        const sent = new Set(subjects.map(subject => subject.account_id));
        for (const account of payload.accounts) {
          if (account.accountId && sent.has(account.accountId) && (account.status === "closed" || account.status === "updated")) {
            changes.set(account.accountId, account.status);
          }
        }
      }
      const processedAt = Date.now();
      await saveReport(subjects, changes, processedAt, processedAt + (duration(response.headers.get("Cycle-Period"), DAY) ?? CYCLE));
      reported += subjects.length;
      erased += changes.size;
    }
    return { reported, erased, deferred: false };
  } finally {
    await appDb.prepare("UPDATE jira_privacy_job SET lease_until = 0 WHERE id = 1 AND lease_until = ?").run(leaseUntil);
  }
}
