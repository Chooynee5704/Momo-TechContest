import type { Task } from "../app/workspace-data.ts";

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
  return openTasks.filter((other) => {
    const otherTime = taskTime(other);
    return other.id !== task.id && other.scheduleType === "appointment" && otherTime !== null && Math.abs(time - otherTime) < 30 * 60 * 1000;
  });
}

export function formatTaskTime(task: Task): string | null {
  const time = taskTime(task);
  return time === null ? null : new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }).format(time);
}

export function scheduleInputValue(task: Task): string {
  const time = taskTime(task);
  return time === null ? "" : new Date(time + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}
