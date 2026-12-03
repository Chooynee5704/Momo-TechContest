"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, Check, CheckCheck, ChevronRight, Clock3, ListTodo, LoaderCircle, Plus, Sparkles, TriangleAlert } from "lucide-react";
import { AppIcon } from "./app-icon";
import { CHANNEL_META, isOAuthChannel, type ChannelId } from "@/lib/connectors/types";
import { useI18n } from "@/lib/i18n/client";
import { intlLocales } from "@/lib/i18n/config";
import { fmt, plural } from "@/lib/i18n/format";
import type { ChatTurn, InboxMessage } from "./inbox-data";
import { channels, personalTaskSource, type Channel, type Task } from "./workspace-data";
import { conflictingTasks, deadlineState, formatTaskTime, formatWorkSlot, maxAiScheduleTasks, planningDays, planTasks, taskTime, type TaskPlanEntry, type TaskScheduleAdvice } from "../lib/task-schedule";

export function taskSourceName(source: string, personalLabel: string) {
  if (source === personalTaskSource) return personalLabel;
  const id = source.toLowerCase();
  return channels[source as Channel]?.label ?? (isOAuthChannel(id) ? CHANNEL_META[id].name : source);
}

type Evidence = { id: string; channel: string; sender: string; context: string; time: string; body: string; conversation?: ChatTurn[] };
function taskEvidence(task: Task, liveMessages: InboxMessage[]): Evidence[] {
  const ids = new Set([task.messageId, ...(task.messageIds ?? [])]);
  return liveMessages.filter(message => ids.has(message.id)).map(({ appId, ...message }) => ({ ...message, channel: appId }));
}

type DetailProps = {
  task: Task;
  liveMessages: InboxMessage[];
  done: boolean;
  now: number | null;
  onToggle: (task: Task) => void;
  onApprove: (task: Task, draft: string) => void;
  showTitle?: boolean;
};

export function TaskDetail({ task, liveMessages, done, now, onToggle, onApprove, showTitle = true }: DetailProps) {
  const { t, locale } = useI18n();
  const k = t.tasks;
  const sourceName = (source: string) => taskSourceName(source, k.personalSource);
  const deadline = !done && now !== null ? deadlineState(task, now) : null;
  const evidence = taskEvidence(task, liveMessages);
  function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = String(new FormData(event.currentTarget).get("draft") ?? "").trim();
    if (draft) onApprove(task, draft);
  }
  return <div className="task-reader" key={task.id}>
    <div className="task-reader-source"><AppIcon app={{ id: task.from, name: sourceName(task.from) }} /><span>{sourceName(task.from)}</span>{done && <span className="task-status complete"><CheckCheck size={14} />{k.completed}</span>}</div>
    {showTitle && <h2>{task.title}</h2>}
    {formatTaskTime(task, intlLocales[locale]) && <div className={"task-reader-schedule" + (deadline ? " is-urgent" : "")}><CalendarDays size={19} /><div><time dateTime={task.scheduledAt}>{formatTaskTime(task, intlLocales[locale])}</time><span>{task.scheduleType === "appointment" ? t.common.appointment : t.common.deadline} · {t.common.vietnamTime}</span></div>{deadline && <span className="task-status urgent"><Clock3 size={13} />{deadline === "overdue" ? k.overdue : k.dueSoon}</span>}</div>}
    {task.workSlot && <div className="task-reader-schedule"><Clock3 size={19} /><div><time dateTime={task.workSlot.startsAt}>{formatWorkSlot(task.workSlot, intlLocales[locale])}</time><span>{k.workSlot} · {t.common.vietnamTime}</span></div></div>}
    {task.detail && <p className="task-reader-description">{task.detail}</p>}
    <div className="task-reader-messages" aria-label={k.sourceMessages}>{evidence.map((message) => <article key={message.id}>
      <div className="task-message-author"><span className="task-sender-avatar">{message.sender.split(/\s+/).slice(-2).map((word) => word[0]).join("")}</span><div><strong>{message.sender}</strong><span><AppIcon app={{ id: message.channel, name: sourceName(message.channel) }} />{sourceName(message.channel)}<span>· {message.context}</span></span></div><time>{message.time}</time></div>
      {message.conversation?.length ? message.conversation.map((turn) => <blockquote className={turn.outgoing ? "is-outgoing" : ""} key={turn.id}><span>{turn.sender} · {turn.time}</span><p>{turn.text}</p></blockquote>) : <blockquote><p>{message.body}</p></blockquote>}
    </article>)}</div>
    {task.draft && !done && <form className="task-reader-draft" onSubmit={approve}><label htmlFor={"task-draft-" + task.id}><Sparkles size={15} />{k.draftLabel}</label><textarea id={"task-draft-" + task.id} name="draft" rows={4} required defaultValue={task.draft} /><p className="form-hint">{k.draftHint}</p><button className="task-complete-button" type="submit"><Check size={17} />{k.approveAndComplete}</button></form>}
    {(!task.draft || done) && <button className="task-complete-button" onClick={() => onToggle(task)}><Check size={17} />{done ? k.reopen : t.common.markDone}</button>}
  </div>;
}

export function TaskSchedulePreview({ tasks, allowedAiChannels, initialNow, onApply }: {
  tasks: Task[];
  allowedAiChannels: readonly ChannelId[];
  initialNow: number;
  onApply: (entries: TaskPlanEntry[]) => boolean;
}) {
  const { t, locale } = useI18n();
  const p = t.schedule;
  const [now, setNow] = useState(initialNow);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("18:00");
  const [feedback, setFeedback] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ request: string; attempt: number; advice?: TaskScheduleAdvice[]; error?: string }>();
  const aiTasks = tasks.filter(task => {
    if (task.scheduleType === "appointment" && taskTime(task) !== null) return false;
    if (task.from === personalTaskSource) return true;
    const source = task.from.toLowerCase();
    const channel = source === "email" ? "gmail" : source === "jira cloud" ? "jira" : source;
    return isOAuthChannel(channel) && allowedAiChannels.includes(channel);
  });
  const request = aiTasks.length ? JSON.stringify({ tasks: aiTasks.slice(0, maxAiScheduleTasks).map(task => ({
    id: task.id,
    title: task.title.slice(0, 120),
    detail: task.detail?.slice(0, 600) ?? "",
    deadline: task.scheduleType === "deadline" ? task.scheduledAt : undefined,
    priority: task.priority,
    estimatedMinutes: task.estimatedMinutes,
  })) }) : "";
  const ai = result?.request === request && result.attempt === attempt ? result : undefined;
  const pending = Boolean(request) && !ai;

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    async function requestAdvice() {
      try {
        const response = await fetch("/api/tasks/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: request,
          signal: controller.signal,
        });
        const payload: { advice?: TaskScheduleAdvice[]; error?: string } = await response.json();
        if (!response.ok || !Array.isArray(payload.advice) || !payload.advice.length) throw new Error(payload.error ?? "");
        if (!controller.signal.aborted) setResult({ request, attempt, advice: payload.advice });
      } catch (error) {
        // An empty error means the server gave no reason; the fallback text is chosen when rendering.
        if (!controller.signal.aborted) setResult({ request, attempt, error: error instanceof Error ? error.message : "" });
      }
    }
    void requestAdvice();
    return () => controller.abort();
  }, [request, attempt]);

  const plan = planTasks(tasks, now, { start, end }, ai?.advice);
  const proposed = plan.entries.filter(entry => entry.kind === "proposed");
  const displayedEntries = pending ? plan.entries.filter(entry => entry.kind !== "proposed") : plan.entries;

  function apply(currentTime: number) {
    if (proposed.some(entry => Date.parse(entry.slot.startsAt) < currentTime)) {
      setNow(currentTime);
      setFeedback(p.startPassed);
      return;
    }
    if (!onApply(proposed)) setFeedback(p.saveFailed);
  }

  return <section className="task-plan">
    <p className="dialog-copy">{fmt(p.lead, { days: planningDays })}</p>
    <div className="task-plan-hours" role="group" aria-label={p.hoursLabel}>
      <label>{p.startTime}<input type="time" value={start} onChange={event => { setStart(event.target.value); setFeedback(""); }} /></label>
      <label>{p.endTime}<input type="time" value={end} onChange={event => { setEnd(event.target.value); setFeedback(""); }} /></label>
      <span>{t.common.vietnamTime}</span>
    </div>
    {!plan.validHours && <p className="form-error" role="alert">{p.invalidHours}</p>}
    {pending && <p className="task-import-feedback" role="status"><LoaderCircle size={15} className="is-spinning" aria-hidden="true" /> {p.composing}</p>}
    {ai?.error !== undefined && <div className="task-import-feedback" role="status">
      {ai.error || p.aiFailed} {p.fallbackNote}
      <button className="text-button" type="button" onClick={() => setAttempt(attempt + 1)}>{p.retryWithAi}</button>
    </div>}
    {ai?.advice && <p className="form-hint" role="status">{plural(p.analyzed, ai.advice.length)}</p>}
    {!request && proposed.length > 0 && <p className="form-hint">{p.localOrder}</p>}
    {feedback && <p role="status" className="form-hint">{feedback}</p>}
    {displayedEntries.length > 0 && <ul className="task-plan-entries" aria-label={p.proposedLabel}>
      {displayedEntries.map(({ task, slot, kind, conflict, late }) => <li key={task.id}>
        <time dateTime={slot.startsAt}>{formatWorkSlot(slot, intlLocales[locale])}</time>
        <div><strong>{task.title}</strong><small>
          {kind === "appointment" ? p.fixedAppointment : kind === "saved" ? p.saved : fmt(p.proposed, { minutes: (Date.parse(slot.endsAt) - Date.parse(slot.startsAt)) / 60_000 })}
          {late && <span> · {p.late}</span>}{conflict && <span> · {p.conflict}</span>}
        </small></div>
      </li>)}
    </ul>}
    {!pending && plan.validHours && plan.unscheduled.length > 0 && <div className="task-plan-unplaced">
      <p>{plural(p.unplaced, plan.unscheduled.length)}</p>
      <ul>{plan.unscheduled.map(task => <li key={task.id}>{task.title}</li>)}</ul>
    </div>}
    {!pending && plan.validHours && !plan.entries.length && !plan.unscheduled.length && <p className="empty">{p.nothing}</p>}
    {!pending && plan.validHours && proposed.length > 0 && <button type="button" className="primary-button dialog-action" onClick={() => apply(Date.now())}><Check size={16} /> {p.apply}</button>}
  </section>;
}

type Props = {
  tasks: Task[];
  liveMessages: InboxMessage[];
  completed: string[];
  now: number | null;
  filter: "open" | "done";
  onFilter: (filter: "open" | "done") => void;
  onNew: () => void;
  onImport: () => void;
  onSchedule: () => void;
  importing: boolean;
  feedback: { text: string; error?: boolean } | null;
  onToggle: (task: Task) => void;
  onApprove: (task: Task, draft: string) => void;
};

export function TaskWorkspace({ tasks, liveMessages, completed, now, filter, onFilter, onNew, onImport, onSchedule, importing, feedback, onToggle, onApprove }: Props) {
  const { t, locale } = useI18n();
  const k = t.tasks;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const openTasks = tasks.filter((task) => !completed.includes(task.id));
  const states = new Map(tasks.map((task) => [task.id, {
    conflict: !completed.includes(task.id) && conflictingTasks(task, openTasks).length > 0,
    deadline: !completed.includes(task.id) && now !== null ? deadlineState(task, now) : null,
  }]));
  const rank = (task: Task) => states.get(task.id)?.conflict ? 0 : states.get(task.id)?.deadline ? 1 : 2;
  const displayedTime = (task: Task) => task.workSlot ? Date.parse(task.workSlot.startsAt) : taskTime(task);
  const list = tasks.filter((task) => completed.includes(task.id) === (filter === "done")).sort((a, b) => rank(a) - rank(b) || (displayedTime(a) ?? Infinity) - (displayedTime(b) ?? Infinity));
  const selected = list.find((task) => task.id === selectedId) ?? list[0];
  const doneCount = tasks.length - openTasks.length;
  const percent = tasks.length ? Math.round(doneCount / tasks.length * 100) : 0;
  function toggle(task: Task) { onToggle(task); setMobileDetail(false); }
  function selectTask(task: Task) {
    setSelectedId(task.id);
    setMobileDetail(true);
    if (window.matchMedia("(max-width: 900px)").matches) window.scrollTo(0, 0);
  }
  return <section className={"task-canvas" + (mobileDetail && selected ? " task-mobile-detail-open" : "")} aria-labelledby="task-page-title">
    <header className="view-heading task-page-heading">
      <h1 id="task-page-title">{k.title}</h1>
      <div className="task-page-actions">
        <button className="primary-button task-new-button" onClick={onNew}><Plus size={17} />{k.add}</button>
        <button className="primary-button task-new-button" onClick={onSchedule}><CalendarDays size={17} />{k.compose}</button>
        <button className="primary-button" onClick={onImport} disabled={importing}>
          {importing ? <LoaderCircle size={17} className="is-spinning" aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
          {k.importFromInbox}
        </button>
      </div>
    </header>
    {importing && <p className="task-import-feedback" role="status">{k.importing}</p>}
    {feedback && <p className={"task-import-feedback" + (feedback.error ? " is-error" : "")} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
    <div className="unified-inbox task-desk">
      <section className="task-index" aria-label={k.listLabel}>
        <div className="task-index-toolbar"><div className="unified-tabs task-tabs" role="group" aria-label={k.filterLabel}><button aria-pressed={filter === "open"} onClick={() => { onFilter("open"); setMobileDetail(false); }}>{k.open}<span>{openTasks.length}</span></button><button aria-pressed={filter === "done"} onClick={() => { onFilter("done"); setMobileDetail(false); }}>{k.completed}<span>{doneCount}</span></button></div></div>
        <ul className="task-rows">{list.map((task) => {
          const state = states.get(task.id)!;
          const done = completed.includes(task.id);
          const time = displayedTime(task);
          const hour = time === null ? null : new Intl.DateTimeFormat(intlLocales[locale], { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }).format(time);
          const date = time === null ? null : new Intl.DateTimeFormat(intlLocales[locale], { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" }).format(time);
          const rowClass = `task-row${selected?.id === task.id ? " is-selected" : ""}${done ? " is-done" : ""}`;
          return <li key={task.id} className={rowClass}>
            <button className="task-checkbox" aria-label={fmt(done ? k.reopenTask : k.completeTask, { title: task.title })} onClick={() => toggle(task)}>{done && <Check size={14} />}</button>
            <button className="task-row-open" aria-pressed={selected?.id === task.id} onClick={() => selectTask(task)}>
              <span className="task-row-body"><strong>{task.title}</strong><span className="task-row-meta"><AppIcon app={{ id: task.from, name: taskSourceName(task.from, k.personalSource) }} />{taskSourceName(task.from, k.personalSource)}{state.conflict && <span className="task-status conflict"><TriangleAlert size={12} />{k.conflict}</span>}{state.deadline && <span className="task-status urgent"><Clock3 size={12} />{state.deadline === "overdue" ? k.overdue : k.dueSoon}</span>}{task.draft && <Sparkles size={12} aria-label={k.hasDraft} />}</span></span>
              {hour && <span className="task-row-time"><time dateTime={task.workSlot?.startsAt ?? task.scheduledAt}>{hour}</time><span>{date}</span></span>}
              <ChevronRight size={16} className="task-row-chevron" />
            </button>
          </li>;
        })}</ul>
        {!list.length && <div className="task-empty">
          {tasks.length ? <CheckCheck size={32} aria-hidden="true" /> : <ListTodo size={32} aria-hidden="true" />}
          <h2>{filter === "done" ? k.emptyDoneTitle : tasks.length ? k.emptyAllDoneTitle : k.emptyNoneTitle}</h2>
          <p>{filter === "done" ? k.emptyDoneBody : tasks.length ? k.emptyAllDoneBody : k.emptyNoneBody}</p>
        </div>}
        <div className="task-index-footer"><span>{plural(k.count, list.length)}</span><span><CheckCheck size={14} />{fmt(k.percentDone, { percent })}</span></div>
      </section>
      <aside className="task-inspector" aria-label={k.detailLabel}><button className="task-mobile-back" onClick={() => setMobileDetail(false)}><ArrowLeft size={16} />{k.backToList}</button>{selected ? <TaskDetail task={selected} liveMessages={liveMessages} done={completed.includes(selected.id)} now={now} onToggle={toggle} onApprove={(task, draft) => { onApprove(task, draft); setMobileDetail(false); }} /> : <div className="task-inspector-empty"><ListTodo size={34} /><p>{k.detailEmpty}</p></div>}</aside>
    </div>
  </section>;
}
