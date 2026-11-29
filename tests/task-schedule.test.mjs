import { test } from "node:test";
import assert from "node:assert/strict";
import { conflictingTasks, deadlineState, formatTaskTime, scheduleInputValue, taskTime } from "../src/lib/task-schedule.ts";

const task = (id, time, scheduleType = "appointment") => ({ id, title: id, from: "Zalo", detail: "", due: "", scheduledAt: time, scheduleType });
test("flags both 16:45 and 17:00 appointments, across apps", () => {
  const huy = task("huy", "2026-11-29T16:45:00+07:00");
  const linh = { ...task("linh", "2026-11-29T17:00:00+07:00"), from: "Messenger" };
  assert.deepEqual(conflictingTasks(huy, [huy, linh]), [linh]);
  assert.deepEqual(conflictingTasks(linh, [huy, linh]), [huy]);
  assert.deepEqual(conflictingTasks(linh, [linh]), []);
});
test("does not invent dates for vague deadlines or partial timestamps", () => {
  for (const time of [undefined, "17:00", "Hôm nay", "invalid", "2026-11-29", "2026-11-29T17:00"]) {
    const vague = task("vague", time, "deadline");
    assert.equal(taskTime(vague), null);
    assert.equal(formatTaskTime(vague), null);
    assert.equal(deadlineState(vague, Date.now()), null);
    assert.deepEqual(conflictingTasks(vague, []), []);
  }
});
test("warns within 24 hours, distinguishes overdue, and excludes appointments", () => {
  const due = task("due", "2026-11-29T17:00:00+07:00", "deadline");
  const time = taskTime(due);
  assert.equal(deadlineState(due, time - 24 * 3600_000), "soon");
  assert.equal(deadlineState(due, time - 24 * 3600_000 - 1), null);
  assert.equal(deadlineState(due, time + 1), "overdue");
  assert.equal(deadlineState({ ...due, scheduleType: "appointment" }, time - 1), null);
});
test("rescheduling, different dates, and deadlines do not cause false conflicts", () => {
  const base = task("base", "2026-11-29T17:00:00+07:00");
  for (const other of [task("later", "2026-11-29T17:30:00+07:00"), task("tomorrow", "2026-11-30T17:00:00+07:00"), task("deadline", base.scheduledAt, "deadline")]) {
    assert.deepEqual(conflictingTasks(base, [base, other]), []);
  }
});
test("Vietnamese times keep their timezone when edited", () => {
  const dated = task("dated", "2026-11-29T10:00:00Z");
  assert.equal(scheduleInputValue(dated), "2026-11-29T17:00");
  assert.match(formatTaskTime(dated), /17:00/);
  assert.match(formatTaskTime(dated), /29\/11\/2026/);
});
