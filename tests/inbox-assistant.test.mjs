import { test } from "node:test";
import assert from "node:assert/strict";
import { answerFromInbox } from "../src/lib/inbox-assistant.ts";
import { mockInbox } from "../src/app/inbox-data.ts";
test("finds the appointment and cites only Linh's conversation", () => {
  const result = answerFromInbox("Linh hẹn mình lúc mấy giờ?", mockInbox);
  assert.deepEqual(result.sourceIds, ["mock-6"]);
  assert.match(result.answer, /16:30/);
});
test("read items disappear from unread answers", () => {
  const result = answerFromInbox("Có những tin nhắn nào chưa đọc?", mockInbox, ["mock-6"]);
  assert.equal(result.sourceIds.length, 3);
  assert.ok(!result.sourceIds.includes("mock-6"));
  assert.ok(!result.sourceIds.includes("mock-4"));
});
test("app questions cite only that app", () => {
  const result = answerFromInbox("Gmail có nội dung gì?", mockInbox);
  assert.equal(result.sourceIds.length, 2);
  assert.ok(result.sourceIds.every(id => mockInbox.messages.find(m => m.id === id)?.appId === "gmail"));
});
test("does not fabricate an answer for absent information", () => {
  const result = answerFromInbox("xylophonicquantum", mockInbox);
  assert.deepEqual(result.sourceIds, []);
  assert.match(result.answer, /chưa tìm thấy/);
});
test("named sender questions remain specific despite shared keywords", () => {
  assert.deepEqual(answerFromInbox("Bảo Trần cập nhật gì?", mockInbox).sourceIds, ["mock-4"]);
});
