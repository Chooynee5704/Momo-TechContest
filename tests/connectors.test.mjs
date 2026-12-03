import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(rootDir, "src");

// Resolve `@/` aliases and extensionless `.ts` imports for Node's built-in TypeScript execution
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = join(srcDir, specifier.slice(2));
      const file = existsSync(target + ".ts") ? target + ".ts" : target + ".tsx";
      return nextResolve(pathToFileURL(file).href, context);
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[a-z0-9]+$/i.test(specifier)) {
      const base = context.parentURL ? dirname(fileURLToPath(context.parentURL)) : rootDir;
      const target = resolve(base, specifier);
      if (existsSync(target + ".ts")) {
        return nextResolve(pathToFileURL(target + ".ts").href, context);
      }
      if (existsSync(target + ".tsx")) {
        return nextResolve(pathToFileURL(target + ".tsx").href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const testDbPath = join(rootDir, ".data", `test-connectors-${process.pid}.sqlite`);
const testKey = randomBytes(32);

let cryptoMod, dbMod, storeMod, tokenMod, gmailMod, outlookMod, teamsMod, slackMod, jiraMod, confMod, tgMod, zaloMod, metaMod, syncMod;

before(async () => {
  process.env.LIFE_INBOX_DB = testDbPath;
  process.env.LIFE_INBOX_OAUTH_KEY = testKey.toString("base64");
  process.env.LIFE_INBOX_PUBLIC_ORIGIN = "https://life-inbox.example.com";
  process.env.LIFE_INBOX_GOOGLE_CLIENT_ID = "g-id";
  process.env.LIFE_INBOX_GOOGLE_CLIENT_SECRET = "g-secret";
  process.env.ZALO_WEBHOOK_SECRET = "zalo-secret-xyz";
  process.env.META_APP_SECRET = "meta-secret-abc";
  process.env.META_VERIFY_TOKEN = "meta-verify-123";
  process.env.LIFE_INBOX_SLACK_SIGNING_SECRET = "slack-sign-secret";

  cryptoMod = await import("../src/lib/connectors/crypto.ts");
  dbMod = await import("../src/lib/db.ts");
  storeMod = await import("../src/lib/connectors/store.ts");
  tokenMod = await import("../src/lib/connectors/token-manager.ts");
  gmailMod = await import("../src/lib/connectors/gmail.ts");
  outlookMod = await import("../src/lib/connectors/outlook.ts");
  teamsMod = await import("../src/lib/connectors/teams.ts");
  slackMod = await import("../src/lib/connectors/slack.ts");
  jiraMod = await import("../src/lib/connectors/jira.ts");
  confMod = await import("../src/lib/connectors/confluence.ts");
  tgMod = await import("../src/lib/connectors/telegram.ts");
  zaloMod = await import("../src/lib/connectors/zalo.ts");
  metaMod = await import("../src/lib/connectors/messenger.ts");
  syncMod = await import("../src/lib/connectors/sync.ts");

  dbMod.getDb().prepare(
    "INSERT INTO users (id, name, email, salt, password_hash) VALUES (?, ?, ?, ?, ?)",
  ).run("u1", "An Nguyễn", "an@example.com", "salt", "hash");
});

after(() => {
  dbMod?.resetDbForTesting();
  for (const suffix of ["", "-wal", "-shm"]) {
    try { rmSync(testDbPath + suffix, { force: true }); } catch { /* ignore */ }
  }
});

test("Jira privacy reports the oldest stored data and erases issues for closed or updated accounts", async () => {
  const { reportJiraPersonalData } = await import("../src/lib/connectors/jira-privacy.ts");
  const { jiraIssueSubjects } = jiraMod;
  process.env.LIFE_INBOX_ATLASSIAN_CLIENT_ID = "jira-test-client";
  process.env.LIFE_INBOX_ATLASSIAN_CLIENT_SECRET = "jira-test-secret";
  dbMod.getDb().prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)").run(
    "jira-privacy-test", "Test", "jira-privacy@example.com", "salt", "hash", null,
  );
  const userId = "jira-privacy-test";
  const account = await storeMod.upsertConnectedAccount({
    userId,
    channel: "jira",
    accessTokenEnc: cryptoMod.encryptSecret("jira-access", tokenMod.tokenAad(userId, "jira", "access")),
    metaJson: JSON.stringify({ oauthClientId: "jira-test-client" }),
  });
  const closed = "5be24ba3f91c106033269289";
  const active = "5be24ad8b1653240376955d2";
  const updated = "updated-account";
  const issue = (key, assignee) => ({
    id: key, key,
    fields: {
      summary: key,
      assignee: { accountId: assignee },
      description: { type: "mention", attrs: { id: active, text: "@Active" } },
      comment: { comments: [{ id: "1", author: { accountId: assignee }, body: "test", created: "2026-12-01" }] },
    },
  });
  const closedIssue = issue("TEST-1", closed);
  const updatedIssue = issue("TEST-2", updated);
  const oldest = Date.now() - 10_000;
  async function save(issues, retrievedAt) {
    await storeMod.upsertMessages(
      issues.flatMap(item => jiraMod.mapJiraIssueToMessages(userId, "https://example.atlassian.net", active, item)),
      {
        connectionId: account.id,
        jiraPrivacy: {
          retrievedAt,
          subjectsByThread: new Map(issues.map(item => [item.key, jiraIssueSubjects(item, active)])),
        },
      },
    );
  }
  await save([closedIssue], oldest);
  await save([closedIssue, updatedIssue], oldest + 1000);
  const report = await reportJiraPersonalData(async (url, request) => {
    assert.equal(url, "https://api.atlassian.com/app/report-accounts/");
    assert.equal(request.headers.Authorization, "Bearer jira-access");
    const { accounts } = JSON.parse(request.body);
    assert.equal(accounts.length, 3);
    assert.equal(accounts.find(item => item.accountId === active).updatedAt, new Date(oldest).toISOString());
    return Response.json({ accounts: [{ accountId: closed, status: "closed" }, { accountId: updated, status: "updated" }] }, {
      headers: { "Cycle-Period": "3" },
    });
  });
  assert.deepEqual(report, { reported: 3, erased: 2, deferred: false });
  assert.equal((await storeMod.listUserMessages(userId)).length, 0);
  await save([closedIssue, updatedIssue], oldest);
  assert.equal((await storeMod.listUserMessages(userId)).length, 0);
  await save([closedIssue, updatedIssue], Date.now() + 1);
  assert.deepEqual(new Set((await storeMod.listUserMessages(userId)).map(item => item.threadId)), new Set(["TEST-2"]));
  assert.deepEqual(await reportJiraPersonalData(() => assert.fail("should wait for Cycle-Period")), {
    reported: 0, erased: 0, deferred: false,
  });
  const stored = dbMod.getDb().prepare("SELECT next_report_at, erased_at FROM jira_privacy_reports WHERE erased_at > 0").all();
  assert.ok(stored.every(row => row.next_report_at - row.erased_at === 3 * 86_400_000));
  await storeMod.deleteConnectedAccount(userId, "jira");
  assert.equal(dbMod.getDb().prepare("SELECT COUNT(*) AS count FROM jira_issue_subjects").get().count, 0);
});

test("AES-256-GCM encryption enforces AAD and timingSafeEqualText rejects mismatches", () => {
  const enc = cryptoMod.encryptSecret("top-secret-token", "u1:gmail:access");
  assert.equal(cryptoMod.decryptSecret(enc, "u1:gmail:access"), "top-secret-token");
  assert.throws(() => cryptoMod.decryptSecret(enc, "u2:gmail:access"));
  assert.equal(cryptoMod.timingSafeEqualText("abc123", "abc123"), true);
  assert.equal(cryptoMod.timingSafeEqualText("abc123", "abc124"), false);
  assert.equal(cryptoMod.timingSafeEqualText("short", "much-longer"), false);
});

test("Gmail mapping decodes base64url HTML fallback, extracts sender, and sets unread/sourceUrl", () => {
  const html = Buffer.from("<p>Xin chào <b>An</b>,<br/>Hẹn 16:30 nhé!</p>").toString("base64url");
  const msg = gmailMod.mapGmailMessage("u1", {
    id: "gm1",
    threadId: "th1",
    internalDate: String(Date.parse("2026-11-30T03:00:00Z")),
    labelIds: ["INBOX", "UNREAD"],
    payload: {
      headers: [
        { name: "From", value: '"Thu Hà" <ha@partner.vn>' },
        { name: "Subject", value: "Timeline bàn giao" },
      ],
      parts: [{ mimeType: "text/html", body: { data: html } }],
    },
  });
  assert.equal(msg.id, "gmail:gm1");
  assert.equal(msg.layout, "email");
  assert.equal(msg.senderName, "Thu Hà");
  assert.equal(msg.senderAddress, "ha@partner.vn");
  assert.equal(msg.isRead, false);
  assert.match(msg.bodyText, /Xin chào An/);
  assert.match(msg.meta?.bodyHtml ?? "", /<b>An<\/b>/);
  assert.equal(msg.sourceUrl, "https://mail.google.com/mail/u/0/#inbox/th1");
});

test("Email HTML sanitizer removes scripts/event handlers/javascript URLs while keeping rich markup", async () => {
  const { sanitizeEmailHtml, shortenTrackingUrl } = await import("../src/lib/email-html.ts");
  const dirty = '<div><script>alert(1)</script><a href="javascript:alert(2)" onclick="evil()">Bad</a><a href="https://testmomo22.atlassian.net/browse/KAN-13?atlOrigin=longtoken">KAN-13</a><img src="https://cdn.example/logo.png" onerror="steal()" /></div>';
  const clean = sanitizeEmailHtml(dirty);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /onclick/i);
  assert.doesNotMatch(clean, /onerror/i);
  assert.doesNotMatch(clean, /javascript:/i);
  assert.match(clean, /KAN-13/);
  assert.equal(
    shortenTrackingUrl("https://testmomo22.atlassian.net/browse/KAN-13?atlOrigin=eyJpljoiYzRhN2Yy"),
    "testmomo22.atlassian.net/browse/KAN-13",
  );
});

test("Outlook and Teams mappers normalize email/chat, skip system messages, and compute read state", () => {
  const out = outlookMod.mapOutlookMessage("u1", {
    id: "ol1",
    conversationId: "conv1",
    subject: "Họp dự án",
    from: { emailAddress: { name: "Minh Anh", address: "minh@corp.vn" } },
    receivedDateTime: "2026-11-30T04:00:00Z",
    isRead: true,
    webLink: "https://outlook.office.com/mail/id/ol1",
    body: { contentType: "text", content: "Chốt lịch thứ Sáu" },
  });
  assert.equal(out.id, "outlook:ol1");
  assert.equal(out.layout, "email");
  assert.equal(out.isRead, true);

  const chat = {
    id: "chat-1",
    topic: null,
    viewpoint: { lastMessageReadDateTime: "2026-11-30T05:00:00Z" },
    members: [
      { userId: "me", displayName: "An Nguyễn" },
      { userId: "other", displayName: "Bảo Trần" },
    ],
  };
  assert.equal(
    teamsMod.mapTeamsMessage("u1", chat, {
      id: "sys1",
      messageType: "systemEventMessage",
      createdDateTime: "2026-11-30T05:05:00Z",
      from: { user: { id: "other", displayName: "Bảo Trần" } },
      body: { content: "Joined" },
    }, "me"),
    null,
  );
  const tm = teamsMod.mapTeamsMessage("u1", chat, {
    id: "m1",
    messageType: "message",
    createdDateTime: "2026-11-30T05:10:00Z",
    from: { user: { id: "other", displayName: "Bảo Trần" } },
    body: { content: "<div>Review <b>PR</b> giúp mình</div>" },
  }, "me");
  assert.ok(tm);
  assert.equal(tm.threadTitle, "Bảo Trần");
  assert.equal(tm.bodyText, "Review PR giúp mình");
  assert.equal(tm.isRead, false);
});

test("Jira ADF extraction, work-item mapping, and one-way Deadline / Done task suggestions", () => {
  const adf = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Hoàn thành API " }, { type: "mention", attrs: { text: "@An" } }] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Viết test" }] }] }] },
    ],
  };
  assert.match(jiraMod.adfToPlainText(adf), /Hoàn thành API @An/);
  assert.match(jiraMod.adfToPlainText(adf), /• Viết test/);

  const openMsgs = jiraMod.mapJiraIssueToMessages("u1", "https://acme.atlassian.net", "acc-me", {
    id: "100",
    key: "MOMO-42",
    fields: {
      summary: "Tích hợp Outlook delta",
      description: adf,
      status: { name: "In Progress", statusCategory: { key: "indeterminate" } },
      duedate: "2026-12-05",
      priority: { name: "High" },
      updated: "2026-11-30T06:00:00Z",
      assignee: { accountId: "acc-me", displayName: "An Nguyễn" },
      reporter: { accountId: "acc-lead", displayName: "Minh Anh" },
      comment: { comments: [{ id: "c1", author: { displayName: "Minh Anh", accountId: "acc-lead" }, body: adf, created: "2026-11-30T06:01:00Z" }] },
    },
  });
  assert.equal(openMsgs.length, 2);
  assert.equal(openMsgs[0].layout, "work-item");
  assert.equal(openMsgs[0].sourceUrl, "https://acme.atlassian.net/browse/MOMO-42");

  const doneMsgs = jiraMod.mapJiraIssueToMessages("u1", "https://acme.atlassian.net", "acc-me", {
    id: "101",
    key: "MOMO-43",
    fields: {
      summary: "Chuẩn bị slide",
      status: { name: "Done", statusCategory: { key: "done" } },
      duedate: "2026-12-01",
      assignee: { accountId: "acc-me", displayName: "An Nguyễn" },
    },
  });

  const suggestions = jiraMod.extractJiraTaskSuggestions([...openMsgs, ...doneMsgs]);
  assert.equal(suggestions.length, 2);
  assert.equal(suggestions[0].action, "create");
  assert.equal(suggestions[0].dueDate, "2026-12-05T17:00:00+07:00");
  assert.equal(suggestions[1].action, "complete");
});

test("Confluence doc trigger detection and top-3 citation builder", () => {
  assert.equal(confMod.shouldSearchConfluence("Tìm tài liệu quy trình onboarding ở đâu?"), true);
  assert.equal(confMod.shouldSearchConfluence("Linh hẹn mấy giờ?"), false);
  const citations = confMod.mapConfluenceCitations("https://acme.atlassian.net", [
    { content: { id: "p1", title: "Onboarding Guide", space: { name: "Product" }, _links: { webui: "/spaces/PROD/pages/1" } }, excerpt: "<b>Quy trình</b> mới" },
    { content: { id: "p2", title: "API Spec", _links: { webui: "/spaces/ENG/pages/2" } }, excerpt: "Endpoints" },
    { content: { id: "p3", title: "Runbook", _links: { webui: "/spaces/OPS/pages/3" } }, excerpt: "Deploy" },
    { content: { id: "p4", title: "Ignored 4th", _links: { webui: "/spaces/OPS/pages/4" } }, excerpt: "Extra" },
  ]);
  assert.equal(citations.length, 3);
  assert.equal(citations[0].url, "https://acme.atlassian.net/wiki/spaces/PROD/pages/1");
  assert.equal(citations[0].excerpt, "Quy trình mới");
});

test("Telegram mapper treats outgoing and readInboxMaxId messages as read", () => {
  const dialog = { id: 999, title: "Nhóm Hackathon", dialog: { readInboxMaxId: 50 } };
  const readMsg = tgMod.mapTelegramMessage("u1", dialog, { id: 50, message: "Cũ rồi", date: 1764470000, out: false });
  const unreadMsg = tgMod.mapTelegramMessage("u1", dialog, { id: 51, message: "Tin mới", date: 1764470100, out: false });
  const outMsg = tgMod.mapTelegramMessage("u1", dialog, { id: 52, message: "Mình gửi", date: 1764470200, out: true });
  assert.equal(readMsg.isRead, true);
  assert.equal(unreadMsg.isRead, false);
  assert.equal(outMsg.isRead, true);
});

test("Zalo Bot webhook verifies X-Bot-Api-Secret-Token and maps text/image events", () => {
  const okReq = new Request("https://life-inbox.example.com/api/webhooks/zalo", {
    method: "POST",
    headers: { "x-bot-api-secret-token": "zalo-secret-xyz" },
  });
  const badReq = new Request("https://life-inbox.example.com/api/webhooks/zalo", {
    method: "POST",
    headers: { "x-bot-api-secret-token": "wrong" },
  });
  assert.equal(zaloMod.verifyZaloWebhookSecret(okReq), true);
  assert.equal(zaloMod.verifyZaloWebhookSecret(badReq), false);

  const mapped = zaloMod.mapZaloWebhookPayload("u1", {
    event_name: "message.text.received",
    message: { msg_id: "z-100", chat: { id: "g-1", title: "Khách hàng VIP" }, from: { id: "s-1", display_name: "Quang Huy" }, text: "Báo giá giúp mình", date: 1764470000 },
  });
  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].id, "zalo:z-100");
  assert.equal(mapped[0].isRead, false);
});

test("Messenger webhook verifies GET challenge, HMAC SHA-256 raw body, skips is_echo, and resolves PSID", () => {
  const goodUrl = new URL("https://life-inbox.example.com/api/webhooks/messenger?hub.mode=subscribe&hub.verify_token=meta-verify-123&hub.challenge=CHAL99");
  assert.equal(metaMod.verifyMessengerChallenge(goodUrl), "CHAL99");
  const badUrl = new URL("https://life-inbox.example.com/api/webhooks/messenger?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=CHAL99");
  assert.equal(metaMod.verifyMessengerChallenge(badUrl), null);

  const payloadObj = {
    object: "page",
    entry: [{
      id: "page-1",
      messaging: [
        { sender: { id: "psid-1" }, timestamp: 1764470000000, message: { mid: "mid-1", text: "Còn hàng không shop?" } },
        { sender: { id: "page-1" }, timestamp: 1764470001000, message: { mid: "mid-echo", text: "Còn ạ", is_echo: true } },
      ],
    }],
  };
  const rawBody = JSON.stringify(payloadObj);
  const sig = "sha256=" + createHmac("sha256", "meta-secret-abc").update(rawBody).digest("hex");
  assert.equal(metaMod.verifyMessengerSignature(rawBody, sig), true);
  assert.equal(metaMod.verifyMessengerSignature(rawBody + " ", sig), false);

  const mapped = metaMod.mapMessengerWebhookPayload("u1", payloadObj, (psid) => (psid === "psid-1" ? "Linh Phạm" : null));
  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].senderName, "Linh Phạm");
  assert.equal(mapped[0].id, "messenger:mid-1");
});

test("SQLite deduplicates re-synced messages, preserves local read state, and isolates failing connectors", async () => {
  const gmailAcc = await storeMod.upsertConnectedAccount({ userId: "u1", channel: "gmail", externalAccountId: "an@gmail.com" });
  const jiraAcc = await storeMod.upsertConnectedAccount({ userId: "u1", channel: "jira", externalAccountId: "acme" });

  const sampleJiraMsg = {
    id: "jira:MOMO-99",
    userId: "u1",
    channel: "jira",
    externalId: "MOMO-99",
    threadId: "MOMO-99",
    threadTitle: "[MOMO-99] Test dedup",
    layout: "work-item",
    senderName: "An",
    bodyText: "Body v1",
    sentAt: "2026-11-30T07:00:00.000Z",
    isRead: false,
  };

  // Run sync where Gmail fails and Jira succeeds: Gmail error must NOT block Jira
  const outcomes = await syncMod.syncUserChannels("u1", {
    connectorsMap: {
      gmail: { id: "gmail", mode: "oauth", async sync() { throw new Error("Gmail API 503"); } },
      jira: { id: "jira", mode: "oauth", async sync() { return { messages: [sampleJiraMsg], nextCursor: "cur-1" }; } },
    },
  });

  assert.equal(outcomes.find((o) => o.channel === "gmail")?.ok, false);
  assert.equal(outcomes.find((o) => o.channel === "jira")?.ok, true);
  assert.match((await storeMod.getSyncState(gmailAcc.id)).lastError, /Gmail API 503/);
  assert.equal((await storeMod.getSyncState(jiraAcc.id)).cursor, "cur-1");

  // Mark Jira message read locally, then re-sync the same message -> no duplicate & stays read
  await storeMod.markMessageRead("u1", "jira:MOMO-99", true);
  await syncMod.syncUserChannels("u1", {
    connectorsMap: {
      jira: { id: "jira", mode: "oauth", async sync() { return { messages: [sampleJiraMsg], nextCursor: "cur-2" }; } },
    },
    channels: ["jira"],
  });

  const saved = await storeMod.listUserMessages("u1", { channels: ["jira"] });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].isRead, true);

  dbMod.getDb().prepare(
    "INSERT INTO users (id, name, email, salt, password_hash) VALUES (?, ?, ?, ?, ?)",
  ).run("u2", "User Two", "two@example.com", "salt", "hash");
  await storeMod.upsertMessages([{ ...sampleJiraMsg, userId: "u2", bodyText: "Second user's copy" }]);
  const secondUserMessages = await storeMod.listUserMessages("u2", { channels: ["jira"] });
  assert.equal(secondUserMessages[0].id, saved[0].id);
  assert.equal(secondUserMessages[0].bodyText, "Second user's copy");
  assert.equal(secondUserMessages[0].isRead, false);
  assert.equal((await storeMod.listUserMessages("u1", { channels: ["jira"] }))[0].bodyText, saved[0].bodyText);
});

test("Token manager refreshes when <60s remain and marks needsReconnect on rejected refresh token", async () => {
  const now = Date.now();
  const acc = await storeMod.upsertConnectedAccount({
    userId: "u1",
    channel: "gmail",
    accessTokenEnc: cryptoMod.encryptSecret("old-access", tokenMod.tokenAad("u1", "gmail", "access")),
    refreshTokenEnc: cryptoMod.encryptSecret("bad-refresh", tokenMod.tokenAad("u1", "gmail", "refresh")),
    expiresAt: now + 30_000, // < 60s remaining -> must refresh
  });

  await assert.rejects(
    () =>
      tokenMod.ensureFreshAccessToken(acc, {
        nowMs: now,
        fetchImpl: async () => new Response("invalid_grant", { status: 400 }),
      }),
    tokenMod.ReconnectRequiredError,
  );
  assert.equal((await storeMod.getConnectedAccount("u1", "gmail")).needsReconnect, true);
});


test("Slack mapper cleans mrkdwn, computes read state/permalink, and verifies X-Slack-Signature", () => {
  const users = new Map([
    ["U1", "Minh Anh"],
    ["U2", "An Nguyễn"],
  ]);
  const channel = { id: "C100", name: "product-demo", last_read: "1764470000.000000" };
  assert.equal(
    slackMod.mapSlackMessage("u1", channel, { ts: "1764470001.000000", subtype: "channel_join", user: "U1", text: "joined" }),
    null,
  );
  const msg = slackMod.mapSlackMessage(
    "u1",
    channel,
    { ts: "1764470005.123456", user: "U1", text: "Chào <@U2>, xem <https://example.com/spec|Spec> trong <#C100|product-demo> nhé!" },
    { currentSlackUserId: "U2", workspaceUrl: "https://momo.slack.com/", resolveUser: (id) => users.get(id) },
  );
  assert.ok(msg);
  assert.equal(msg.id, "slack:C100:1764470005.123456");
  assert.equal(msg.threadTitle, "#product-demo");
  assert.equal(msg.senderName, "Minh Anh");
  assert.equal(msg.isRead, false);
  assert.equal(msg.bodyText, "Chào @An Nguyễn, xem Spec (https://example.com/spec) trong #product-demo nhé!");
  assert.equal(msg.sourceUrl, "https://momo.slack.com/archives/C100/p1764470005123456");

  const nowSec = 1764470500;
  const rawBody = JSON.stringify({
    type: "event_callback",
    team_id: "T1",
    event: { type: "message", channel: "C100", user: "U1", text: "Ping realtime", ts: "1764470500.000100" },
  });
  const sig = "v0=" + createHmac("sha256", "slack-sign-secret").update(`v0:${nowSec}:${rawBody}`).digest("hex");
  assert.equal(slackMod.verifySlackSignature(rawBody, String(nowSec), sig, undefined, nowSec), true);
  assert.equal(slackMod.verifySlackSignature(rawBody, String(nowSec - 400), sig, undefined, nowSec), false);
  assert.equal(slackMod.mapSlackWebhookEvent("u1", JSON.parse(rawBody)).length, 1);
});

test("Atlassian token rotation syncs fresh access & refresh tokens between Jira and Confluence", async () => {
  const oauthAccMod = await import("../src/lib/connectors/oauth-accounts.ts");
  const typesMod = await import("../src/lib/connectors/types.ts");
  assert.equal(typesMod.isOAuthChannel("confluence"), true);
  assert.equal(oauthAccMod.oauthProviderForChannel("confluence"), "atlassian");

  process.env.LIFE_INBOX_ATLASSIAN_CLIENT_ID = "atl-id";
  process.env.LIFE_INBOX_ATLASSIAN_CLIENT_SECRET = "atl-secret";

  const now = Date.now();
  const jiraAcc = await storeMod.upsertConnectedAccount({
    userId: "u1",
    channel: "jira",
    externalAccountId: "acme.atlassian.net",
    accessTokenEnc: cryptoMod.encryptSecret("old-atl-access", tokenMod.tokenAad("u1", "jira", "access")),
    refreshTokenEnc: cryptoMod.encryptSecret("old-atl-refresh", tokenMod.tokenAad("u1", "jira", "refresh")),
    expiresAt: now + 10_000,
    metaJson: JSON.stringify({ oauthClientId: "atl-id", cloudId: "cid-1", siteUrl: "https://acme.atlassian.net" }),
  });
  await storeMod.upsertConnectedAccount({
    userId: "u1",
    channel: "confluence",
    externalAccountId: "acme.atlassian.net",
    accessTokenEnc: cryptoMod.encryptSecret("old-atl-access", tokenMod.tokenAad("u1", "confluence", "access")),
    refreshTokenEnc: cryptoMod.encryptSecret("old-atl-refresh", tokenMod.tokenAad("u1", "confluence", "refresh")),
    expiresAt: now + 10_000,
    metaJson: JSON.stringify({ oauthClientId: "atl-id", cloudId: "cid-1", siteUrl: "https://acme.atlassian.net" }),
  });

  const freshToken = await tokenMod.ensureFreshAccessToken(jiraAcc, {
    nowMs: now,
    fetchImpl: async () => Response.json({ access_token: "new-atl-access", refresh_token: "new-atl-refresh", expires_in: 3600 }),
  });
  assert.equal(freshToken, "new-atl-access");

  const updatedConf = await storeMod.getConnectedAccount("u1", "confluence");
  assert.equal(cryptoMod.decryptSecret(updatedConf.accessTokenEnc, tokenMod.tokenAad("u1", "confluence", "access")), "new-atl-access");
  assert.equal(cryptoMod.decryptSecret(updatedConf.refreshTokenEnc, tokenMod.tokenAad("u1", "confluence", "refresh")), "new-atl-refresh");
});
