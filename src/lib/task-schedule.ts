import type { Task, WorkSlot } from "../app/workspace-data.ts";

export function taskTime(task: Task): number | null {
  // A full date, time and timezone are required before showing time warnings.
  if (!task.scheduledAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(task.scheduledAt)) return null;
  const value = Date.parse(task.scheduledAt);
  return Number.isFinite(value) ? value : null;
}

export function deadlineState(task: Task, now: number): "soon" | "overdue" | null {
  const time = taskTime(task);
  if (time === null || task.scheduleType !== "deadline") return null;
  if (time < now) return "overdue";
  return time - now <= 24 * 60 * 60 * 1000 ? "soon" : null;
}

export function conflictingTasks(task: Task, openTasks: Task[]): Task[] {
  const time = taskTime(task);
  if (time === null || task.scheduleType !== "appointment") return [];
  const slot = { start: time, end: time + taskDuration(task) * minute };
  return openTasks.filter((other) => {
    const otherTime = taskTime(other);
    return other.id !== task.id && other.scheduleType === "appointment" && otherTime !== null &&
      overlaps(slot, { start: otherTime, end: otherTime + taskDuration(other) * minute });
  });
}

export function formatTaskTime(task: Task, intlLocale: string): string | null {
  const time = taskTime(task);
  return time === null ? null : new Intl.DateTimeFormat(intlLocale, { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }).format(time);
}

export function scheduleInputValue(task: Task): string {
  const time = taskTime(task);
  return time === null ? "" : new Date(time + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

const minute = 60_000;
const day = 1440 * minute;
const vietnamOffset = 420 * minute;
const step = 15 * minute;
export const planningDays = 14;
export const maxAiScheduleTasks = 60;

export function formatWorkSlot(slot: WorkSlot, intlLocale: string) {
  const vietnamDate = new Intl.DateTimeFormat(intlLocale, { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" });
  const vietnamTime = new Intl.DateTimeFormat(intlLocale, { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const start = new Date(slot.startsAt);
  return `${vietnamDate.format(start)} · ${vietnamTime.format(start)}–${vietnamTime.format(new Date(slot.endsAt))}`;
}

export function taskDuration(task: Task): number {
  const text = `${task.title} ${task.detail}`.toLocaleLowerCase("vi");
  const stated = text.match(/(?:mất|khoảng|thời lượng|ước lượng|dự kiến|duration|takes|about|around|estimated)\s*:?\s*(\d{1,3})\s*(phút|giờ|minutes?|mins?|hours?|hrs?)(?!\p{L}|\s+(?:sáng|trưa|chiều|tối))/u);
  const explicitMinutes = stated ? Number(stated[1]) * (/giờ|hour|hr/.test(stated[2]) ? 60 : 1) : 0;
  if (explicitMinutes > 0) return Math.min(180, Math.max(15, explicitMinutes));
  const estimate = task.estimatedMinutes;
  if (typeof estimate === "number" && Number.isInteger(estimate) && estimate >= 15 && estimate <= 180) return estimate;
  if (task.scheduleType === "appointment") return 30;
  if (/(triển khai|phân tích|thiết kế|lập kế hoạch|viết báo cáo|nghiên cứu|implement|deploy|analy[sz]e|design|plan|write (?:a |the )?report|research)/.test(text)) return 90;
  if (/(xác nhận|trả lời|phản hồi|đặt lịch|confirm|reply|respond|schedule)/.test(text)) return 15;
  return 45;
}

type Interval = { start: number; end: number };
type PlanKind = "appointment" | "saved" | "proposed";
export type TaskPlanEntry = { task: Task; slot: WorkSlot; kind: PlanKind; late: boolean; conflict: boolean };
export type TaskScheduleAdvice = { id: string; estimatedMinutes: number };

function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && b.start < a.end;
}

export function planTasks(openTasks: Task[], now: number, hours: { start: string; end: string }, advice: TaskScheduleAdvice[] = []) {
  const toMinutes = (clock: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return NaN;
    const [hour, mins] = clock.split(":").map(Number);
    return 60 * hour + mins;
  };
  const startOffset = toMinutes(hours.start) * minute;
  const endOffset = toMinutes(hours.end) * minute;
  const validHours = endOffset - startOffset >= step;
  const startOfToday = Math.floor((now + vietnamOffset) / day) * day - vietnamOffset;
  const horizon = startOfToday + planningDays * day;
  const suggestions = new Map(advice.map(({ id, estimatedMinutes }, rank) => [id, { rank, estimatedMinutes }]));
  const tasks = openTasks.map(task => {
    const time = taskTime(task);
    const suggestion = suggestions.get(task.id);
    const estimatedMinutes = task.estimatedMinutes ?? (time !== null && task.scheduleType === "appointment" ? undefined : suggestion?.estimatedMinutes);
    const duration = taskDuration({ ...task, estimatedMinutes }) * minute;
    return { task, time, duration, rank: suggestion?.rank ?? Infinity };
  });
  const busy: Array<Interval & { task: Task; kind: PlanKind; late: boolean }> = [];
  for (const { task, time, duration } of tasks) {
    if (task.scheduleType === "appointment" && time !== null && time + duration > now && time < horizon) {
      busy.push({ task, start: time, end: time + duration, kind: "appointment", late: false });
    }
  }

  const candidates = tasks.filter(({ task, time }) => task.scheduleType !== "appointment" || time === null)
    .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || Number(!!b.task.priority) - Number(!!a.task.priority) || a.rank - b.rank);
  const unplanned = candidates.filter(({ task, time }) => {
    const slot = task.workSlot;
    if (!slot) return true;
    const start = Date.parse(slot.startsAt);
    const end = Date.parse(slot.endsAt);
    if (!(end > start && end > now) || busy.some(item => overlaps(item, { start, end }))) return true;
    busy.push({ task, start, end, kind: "saved", late: time !== null && end > time });
    return false;
  });

  const unscheduled: Task[] = [];
  for (const { task, time, duration } of unplanned) {
    busy.sort((a, b) => a.start - b.start);
    let slot: Interval | undefined;
    for (let date = startOfToday; validHours && date < horizon && !slot; date += day) {
      let start = Math.ceil(Math.max(now, date + startOffset) / step) * step;
      const endOfHours = date + endOffset;
      for (const item of busy) {
        if (start + duration <= item.start || start + duration > endOfHours) break;
        if (item.end > start) start = Math.ceil(item.end / step) * step;
      }
      if (start + duration <= endOfHours) slot = { start, end: start + duration };
    }
    if (slot) busy.push({ ...slot, task, kind: "proposed", late: time !== null && slot.end > time });
    else unscheduled.push(task);
  }

  const entries: TaskPlanEntry[] = busy.filter(item => item.start < horizon)
    .sort((a, b) => a.start - b.start)
    .map(item => ({
      task: item.task,
      slot: { startsAt: new Date(item.start).toISOString(), endsAt: new Date(item.end).toISOString() },
      kind: item.kind,
      late: item.late,
      conflict: item.kind === "appointment" && busy.some(other => other !== item && overlaps(item, other)),
    }));
  return { entries, unscheduled, validHours };
}
