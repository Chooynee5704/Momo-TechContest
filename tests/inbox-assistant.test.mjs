import { test } from "node:test";
import assert from "node:assert/strict";
import { answerFromInbox } from "../src/lib/inbox-assistant.ts";
import { mockInbox } from "../src/app/inbox-data.ts";
import { vi } from "../src/lib/i18n/server-dictionaries/vi.ts";
import { en } from "../src/lib/i18n/server-dictionaries/en.ts";
test("finds the appointment and cites only Linh's conversation", () => {
  const result = answerFromInbox("Linh hẹn mình lúc mấy giờ?", mockInbox, vi.localAnswer);
  assert.deepEqual(result.sourceIds, ["mock-6"]);
  assert.match(result.answer, /16:30/);
});
test("read items disappear from unread answers", () => {
  const result = answerFromInbox("Có những tin nhắn nào chưa đọc?", mockInbox, vi.localAnswer, ["mock-6"]);
  assert.equal(result.sourceIds.length, 3);
  assert.ok(!result.sourceIds.includes("mock-6"));
  assert.ok(!result.sourceIds.includes("mock-4"));
});
test("app questions cite only that app", () => {
  const result = answerFromInbox("Gmail có nội dung gì?", mockInbox, vi.localAnswer);
  assert.equal(result.sourceIds.length, 2);
  assert.ok(result.sourceIds.every(id => mockInbox.messages.find(m => m.id === id)?.appId === "gmail"));
});
test("does not fabricate an answer for absent information", () => {
  const result = answerFromInbox("xylophonicquantum", mockInbox, vi.localAnswer);
  assert.deepEqual(result.sourceIds, []);
  assert.match(result.answer, /chưa tìm thấy/);
});
test("named sender questions remain specific despite shared keywords", () => {
  assert.deepEqual(answerFromInbox("Bảo Trần cập nhật gì?", mockInbox, vi.localAnswer).sourceIds, ["mock-4"]);
});
test("English questions get English answers from the same inbox", () => {
  const unread = answerFromInbox("Which messages are unread?", mockInbox, en.localAnswer, ["mock-6"]);
  assert.equal(unread.sourceIds.length, 3);
  assert.match(unread.answer, /^Matching unread conversations \(3\):/);
  assert.deepEqual(answerFromInbox("What did Bảo Trần update?", mockInbox, en.localAnswer).sourceIds, ["mock-4"]);
  assert.match(answerFromInbox("xylophonicquantum", mockInbox, en.localAnswer).answer, /could not find/);
});
