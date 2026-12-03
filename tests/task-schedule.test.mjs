import { test } from "node:test";
import assert from "node:assert/strict";
import { conflictingTasks, deadlineState, formatTaskTime, formatWorkSlot, planTasks, scheduleInputValue, taskDuration, taskTime } from "../src/lib/task-schedule.ts";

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
    assert.equal(formatTaskTime(vague, "vi-VN"), null);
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
  assert.match(formatTaskTime(dated, "vi-VN"), /17:00/);
  assert.match(formatTaskTime(dated, "vi-VN"), /29\/11\/2026/);
  assert.match(formatTaskTime(dated, "en-GB"), /29\/11\/2026/);
  assert.match(formatTaskTime(dated, "en-GB"), /17:00/);
});

const at = clock => `2026-11-29T${clock}:00+07:00`;
const workHours = { start: "08:00", end: "18:00" };

test("places untimed tasks around fixed appointments and preserves deadline times", () => {
  const meeting = task("meeting", at("08:30"));
  const deadline = { ...task("deadline", at("09:30"), "deadline"), estimatedMinutes: 30 };
  const untimed = { ...task("untimed", undefined, "deadline"), title: "Phân tích hồ sơ" };
  const { entries, unscheduled } = planTasks([untimed, meeting, deadline], Date.parse(at("07:00")), workHours);

  assert.deepEqual(unscheduled, []);
  assert.deepEqual(entries.map(({ task, slot, kind }) => [task.id, Date.parse(slot.startsAt), Date.parse(slot.endsAt), kind]), [
    ["deadline", Date.parse(at("08:00")), Date.parse(at("08:30")), "proposed"],
    ["meeting", Date.parse(at("08:30")), Date.parse(at("09:00")), "appointment"],
    ["untimed", Date.parse(at("09:00")), Date.parse(at("10:30")), "proposed"],
  ]);
  assert.match(formatWorkSlot(entries[2].slot, "vi-VN"), /09:00–10:30$/);
  assert.equal(deadline.scheduledAt, at("09:30"));
  assert.equal(taskDuration(untimed), 90);
  assert.equal(taskDuration({ ...untimed, detail: "Mất khoảng 60 phút" }), 60);
});

test("uses AI order and duration for untimed tasks within working hours", () => {
  const first = task("first", undefined, "deadline");
  const second = task("second", undefined, "deadline");
  const due = { ...task("due", at("10:00"), "deadline"), detail: "Ước lượng 15 phút" };
  const meeting = task("meeting", at("09:00"));
  const advice = [
    { id: "second", estimatedMinutes: 60 },
    { id: "first", estimatedMinutes: 50 },
    { id: "due", estimatedMinutes: 120 },
    { id: "meeting", estimatedMinutes: 180 },
  ];
  const { entries } = planTasks([first, meeting, second, due], Date.parse(at("07:00")), workHours, advice);
  assert.deepEqual(entries.map(({ task, slot, kind }) => [task.id, formatWorkSlot(slot, "vi-VN").split(" · ")[1], kind]), [
    ["due", "08:00–08:15", "proposed"],
    ["meeting", "09:00–09:30", "appointment"],
    ["second", "09:30–10:30", "proposed"],
    ["first", "10:30–11:20", "proposed"],
  ]);
});

test("keeps saved slots, flags late work, and moves a slot after a new appointment", () => {
  const saved = { ...task("saved", undefined, "deadline"), workSlot: { startsAt: at("08:00"), endsAt: at("08:30") }, estimatedMinutes: 30 };
  const due = { ...task("due", at("08:25"), "deadline"), estimatedMinutes: 15 };
  const start = Date.parse(at("07:59"));
  const initial = planTasks([saved, due], start, workHours);
  assert.equal(initial.entries[0].kind, "saved");
  assert.equal(initial.entries[1].late, true);

  const updated = planTasks([saved, due, task("new meeting", at("08:00"))], start, workHours);
  assert.deepEqual(updated.entries.map(({ task, kind }) => [task.id, kind]), [
    ["new meeting", "appointment"], ["due", "proposed"], ["saved", "proposed"],
  ]);
});

test("moves work to the next day and reports estimates that cannot fit", () => {
  const small = { ...task("small", undefined), estimatedMinutes: 15 };
  const large = { ...task("large", undefined), estimatedMinutes: 90 };
  const now = Date.parse(at("18:10"));
  const plan = planTasks([large, small], now, { start: "08:00", end: "08:45" });
  assert.equal(Date.parse(plan.entries[0].slot.startsAt), Date.parse("2026-11-30T08:00:00+07:00"));
  assert.deepEqual(plan.unscheduled, [large]);
  assert.equal(planTasks([large], now, { start: "18:00", end: "08:00" }).validHours, false);
});
