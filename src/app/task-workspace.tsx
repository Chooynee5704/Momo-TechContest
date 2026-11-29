"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, Check, CheckCheck, ChevronRight, Clock3, ListTodo, Plus, Sparkles, TriangleAlert } from "lucide-react";
import { AppIcon } from "./app-icon";
import { mockInbox, type ChatTurn } from "./inbox-data";
import { channels, messages, type Channel, type Task } from "./workspace-data";
import { conflictingTasks, deadlineState, formatTaskTime, taskTime } from "../lib/task-schedule";

export const taskSourceName = (source: string) => channels[source as Channel]?.label ?? mockInbox.apps.find((app) => app.id === (source.toLowerCase() === "email" ? "gmail" : source.toLowerCase()))?.name ?? source;

type Evidence = { id: string; channel: string; sender: string; context: string; time: string; body: string; conversation?: ChatTurn[] };
function taskEvidence(task: Task): Evidence[] {
  const ids = new Set([task.messageId, ...(task.messageIds ?? [])]);
  const sources: Evidence[] = [...mockInbox.messages.map(({ appId, ...message }) => ({ ...message, channel: appId })), ...messages];
  return sources.filter((message, index) => ids.has(message.id) && sources.findIndex((source) => source.id === message.id) === index);
}

type DetailProps = {
  task: Task;
  done: boolean;
  now: number | null;
  onToggle: (task: Task) => void;
  onApprove: (task: Task, draft: string) => void;
  showTitle?: boolean;
};

export function TaskDetail({ task, done, now, onToggle, onApprove, showTitle = true }: DetailProps) {
  const deadline = !done && now !== null ? deadlineState(task, now) : null;
  const evidence = taskEvidence(task);
  function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = String(new FormData(event.currentTarget).get("draft") ?? "").trim();
    if (draft) onApprove(task, draft);
  }
  return <div className="task-reader" key={task.id}>
    <div className="task-reader-source"><AppIcon app={{ id: task.from, name: taskSourceName(task.from) }} /><span>{taskSourceName(task.from)}</span>{done && <span className="task-status complete"><CheckCheck size={14} />Đã hoàn thành</span>}</div>
    {showTitle && <h2>{task.title}</h2>}
    {formatTaskTime(task) && <div className={"task-reader-schedule" + (deadline ? " is-urgent" : "")}><CalendarDays size={19} /><div><time dateTime={task.scheduledAt}>{formatTaskTime(task)}</time><span>{task.scheduleType === "appointment" ? "Lịch hẹn" : "Hạn hoàn thành"} · Giờ Việt Nam</span></div>{deadline && <span className="task-status urgent"><Clock3 size={13} />{deadline === "overdue" ? "Quá hạn" : "Sắp đến hạn"}</span>}</div>}
    {task.detail && <p className="task-reader-description">{task.detail}</p>}
    <div className="task-reader-messages" aria-label="Tin nhắn nguồn">{evidence.map((message) => <article key={message.id}>
      <div className="task-message-author"><span className="task-sender-avatar">{message.sender.split(/\s+/).slice(-2).map((word) => word[0]).join("")}</span><div><strong>{message.sender}</strong><span><AppIcon app={{ id: message.channel, name: taskSourceName(message.channel) }} />{taskSourceName(message.channel)}<span>· {message.context}</span></span></div><time>{message.time}</time></div>
      {message.conversation?.length ? message.conversation.map((turn) => <blockquote className={turn.outgoing ? "is-outgoing" : ""} key={turn.id}><span>{turn.sender} · {turn.time}</span><p>{turn.text}</p></blockquote>) : <blockquote><p>{message.body}</p></blockquote>}
    </article>)}</div>
    {task.draft && !done && <form className="task-reader-draft" onSubmit={approve}><label htmlFor={"task-draft-" + task.id}><Sparkles size={15} />Bản nháp phản hồi</label><textarea id={"task-draft-" + task.id} name="draft" rows={4} required defaultValue={task.draft} /><p className="form-hint">Duyệt bản nháp sẽ hoàn thành tác vụ. Tin nhắn chưa được gửi.</p><button className="task-complete-button" type="submit"><Check size={17} />Duyệt và hoàn thành</button></form>}
    {(!task.draft || done) && <button className="task-complete-button" onClick={() => onToggle(task)}><Check size={17} />{done ? "Mở lại tác vụ" : "Đánh dấu hoàn thành"}</button>}
  </div>;
}

type Props = {
  tasks: Task[];
  completed: string[];
  now: number | null;
  filter: "open" | "done";
  onFilter: (filter: "open" | "done") => void;
  onNew: () => void;
  onToggle: (task: Task) => void;
  onApprove: (task: Task, draft: string) => void;
};

export function TaskWorkspace({ tasks, completed, now, filter, onFilter, onNew, onToggle, onApprove }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const openTasks = tasks.filter((task) => !completed.includes(task.id));
  const states = new Map(tasks.map((task) => [task.id, {
    conflict: !completed.includes(task.id) && conflictingTasks(task, openTasks).length > 0,
    deadline: !completed.includes(task.id) && now !== null ? deadlineState(task, now) : null,
  }]));
  const rank = (task: Task) => states.get(task.id)?.conflict ? 0 : states.get(task.id)?.deadline ? 1 : 2;
  const list = tasks.filter((task) => completed.includes(task.id) === (filter === "done")).sort((a, b) => rank(a) - rank(b) || (taskTime(a) ?? Infinity) - (taskTime(b) ?? Infinity));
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
      <h1 id="task-page-title">Tác vụ</h1>
      <button className="primary-button" onClick={onNew}><Plus size={17} />Thêm tác vụ</button>
    </header>
    <div className="unified-inbox task-desk">
      <section className="task-index" aria-label="Danh sách tác vụ">
        <div className="task-index-toolbar"><div className="unified-tabs task-tabs" role="group" aria-label="Lọc tác vụ"><button aria-pressed={filter === "open"} onClick={() => { onFilter("open"); setMobileDetail(false); }}>Cần làm<span>{openTasks.length}</span></button><button aria-pressed={filter === "done"} onClick={() => { onFilter("done"); setMobileDetail(false); }}>Đã hoàn thành<span>{doneCount}</span></button></div></div>
        <ul className="task-rows">{list.map((task) => {
          const state = states.get(task.id)!;
          const done = completed.includes(task.id);
          const time = taskTime(task);
          const hour = time === null ? null : new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }).format(time);
          const date = time === null ? null : new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" }).format(time);
          const rowClass = `task-row${selected?.id === task.id ? " is-selected" : ""}${done ? " is-done" : ""}`;
          return <li key={task.id} className={rowClass}>
            <button className="task-checkbox" aria-label={(done ? "Mở lại " : "Hoàn thành ") + task.title} onClick={() => toggle(task)}>{done && <Check size={14} />}</button>
            <button className="task-row-open" aria-pressed={selected?.id === task.id} onClick={() => selectTask(task)}>
              <span className="task-row-body"><strong>{task.title}</strong><span className="task-row-meta"><AppIcon app={{ id: task.from, name: taskSourceName(task.from) }} />{taskSourceName(task.from)}{state.conflict && <span className="task-status conflict"><TriangleAlert size={12} />Trùng lịch</span>}{state.deadline && <span className="task-status urgent"><Clock3 size={12} />{state.deadline === "overdue" ? "Quá hạn" : "Sắp đến hạn"}</span>}{task.draft && <Sparkles size={12} aria-label="Có bản nháp" />}</span></span>
              {hour && <span className="task-row-time"><time dateTime={task.scheduledAt}>{hour}</time><span>{date}</span></span>}
              <ChevronRight size={16} className="task-row-chevron" />
            </button>
          </li>;
        })}</ul>
        {!list.length && <div className="task-empty"><CheckCheck size={32} /><h2>{filter === "done" ? "Chưa có việc hoàn thành" : "Mọi việc đã xong"}</h2><p>{filter === "done" ? "Tác vụ hoàn thành sẽ được lưu ở đây." : "Bạn đã có thể dành thời gian cho điều tiếp theo."}</p>{filter === "open" && <button className="task-complete-button" onClick={onNew}><Plus size={16} />Thêm tác vụ</button>}</div>}
        <div className="task-index-footer"><span>{list.length} tác vụ</span><span><CheckCheck size={14} />{percent}% hoàn thành</span></div>
      </section>
      <aside className="task-inspector" aria-label="Chi tiết tác vụ"><button className="task-mobile-back" onClick={() => setMobileDetail(false)}><ArrowLeft size={16} />Danh sách tác vụ</button>{selected ? <TaskDetail task={selected} done={completed.includes(selected.id)} now={now} onToggle={toggle} onApprove={(task, draft) => { onApprove(task, draft); setMobileDetail(false); }} /> : <div className="task-inspector-empty"><ListTodo size={34} /><p>Chi tiết tác vụ sẽ hiện ở đây.</p></div>}</aside>
    </div>
  </section>;
}
