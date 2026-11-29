"use client";

import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Bell,
  Check, ChevronRight, CircleCheck,
  Inbox, ChartNoAxesCombined, ListTodo, LogOut,
  Plug, Plus, Search, Sparkles, X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { UnifiedInbox } from "./unified-inbox";
import { mockInbox } from "./inbox-data";
import { MessageAnalytics } from "./message-analytics";
import { BrandMark } from "./brand-mark";
import { logOut, startProvider } from "./account-actions";
import { providerIds, providers, type ProviderId } from "./connect/providers";
import { Platform } from "./platform";
import { HeroVisual } from "./hero-visual";
import { channels, initialTasks, type Channel, type Message, type Task } from "./workspace-data";
import { taskTime } from "../lib/task-schedule";
import { TaskWorkspace, TaskDetail } from "./task-workspace";
import "./task-workspace.css";

type View = "inbox" | "stats" | "tasks" | "sources";
type Overlay =
  | { type: "brief" }
  | { type: "search" }
  | { type: "new" }
  | { type: "notifications" }
  | { type: "message"; message: Message }
  | { type: "task"; task: Task };

type DemoState = { version?: number; tasks: Task[]; completed: string[]; read: string[] };
const emptyDemo: DemoState = { version: 2, tasks: initialTasks, completed: [], read: [] };
const emptySnapshot = JSON.stringify(emptyDemo);
const channelList = Object.keys(channels) as Channel[];
const sourceId = (source: string) => source.toLowerCase() === "email" ? "gmail" : source.toLowerCase();

function getSnapshot(storageKey: string) {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return emptySnapshot;
    const parsed: DemoState = JSON.parse(stored);
    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.completed) || !Array.isArray(parsed.read)) return emptySnapshot;
    if (parsed.version === 2) return stored;
    return JSON.stringify({ ...parsed, version: 2, tasks: [...parsed.tasks, ...initialTasks.filter((task) => !parsed.tasks.some((saved) => saved.id === task.id))] });
  }
  catch { return emptySnapshot; }
}
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("mach-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("mach-change", listener);
  };
}

const navigation = [
  { id: "inbox", label: "Hộp thư", icon: Inbox },
  { id: "stats", label: "Thống kê", icon: ChartNoAxesCombined },
  { id: "tasks", label: "Tác vụ", icon: ListTodo },
  { id: "sources", label: "Kênh", icon: Plug },
] as const;

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLInputElement>("#search-query")?.focus();
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = prior;
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-inner">
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label="Đóng" onClick={close}><X size={20} /></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Workspace({ accountId, accountName, selection, connectedProviders }: { accountId: string; accountName: string; selection: Channel[]; connectedProviders: ProviderId[] }) {
  const storageKey = "life-inbox-workspace-v1:" + accountId;
  const enabledChannels = selection.length ? selection : channelList;
  const messages: Message[] = mockInbox.messages.map(({ appId, ...message }) => ({ ...message, channel: appId as Channel }));
  const inboxData = mockInbox;
  const firstName = accountName.split(/\s+/).at(-1);
  const initials = accountName.split(/\s+/).slice(-2).map((word) => word[0]).join("").toLocaleUpperCase("vi");
  const [view, setView] = useState<View>("inbox");
  const [taskFilter, setTaskFilter] = useState<"open" | "done">("open");
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const snapshot = useSyncExternalStore(subscribe, () => getSnapshot(storageKey), () => emptySnapshot);
  let demo: DemoState;
  try { demo = JSON.parse(snapshot); } catch { demo = emptyDemo; }
  const { tasks: allTasks, completed, read } = demo;
  const tasks = allTasks.filter((task) => task.from === "Cá nhân" || enabledChannels.some((channel) => sourceId(channel) === sourceId(task.from)) || inboxData.apps.some((app) => app.id === sourceId(task.from)));
  const openTasks = tasks.filter((task) => !completed.includes(task.id));
  const deadlineCount = openTasks.filter((task) => task.scheduleType === "deadline" && taskTime(task) !== null).length;
  const unread = messages.filter((message) => message.unread === true && !read.includes(message.id));


  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initialTick = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60_000);
    return () => { window.clearTimeout(initialTick); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setOverlay({ type: "search" });
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  function save(next: DemoState) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event("mach-change"));
      return true;
    } catch {
      setNotice("Không thể lưu trên trình duyệt này.");
      return false;
    }
  }

  function navigate(next: View) {
    setView(next);
    if (next === "tasks") setTaskFilter("open");
    setOverlay(null);
    window.scrollTo(0, 0);
  }

  function openMessage(message: Message) {
    if (!read.includes(message.id)) save({ ...demo, read: [...read, message.id] });
    setOverlay({ type: "message", message });
  }

  function addTask(title: string, from: string, detail: string, messageId?: string, scheduledAt?: string, scheduleType: Task["scheduleType"] = "deadline") {
    const task = { id: crypto.randomUUID(), title, from, detail, due: "", messageId, scheduledAt, scheduleType };
    if (!save({ ...demo, tasks: [...allTasks, task] })) return;
    setOverlay(null);
    setNotice("Đã thêm tác vụ vào danh sách.");
  }

  function toggleTask(task: Task) {
    const isDone = completed.includes(task.id);
    if (!save({ ...demo, completed: isDone ? completed.filter((id) => id !== task.id) : [...completed, task.id] })) return;
    setOverlay(null);
    setNotice(isDone ? "Đã mở lại tác vụ." : "Đã hoàn thành tác vụ.");
  }

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const time = String(data.get("scheduledAt") ?? "");
    if (title) addTask(title, "Cá nhân", String(data.get("detail") ?? "").trim(), undefined, time ? time + ":00+07:00" : undefined, data.get("scheduleType") === "appointment" ? "appointment" : "deadline");
  }

  function approveTask(task: Task, draft: string) {
    if (!save({ ...demo, tasks: allTasks.map((item) => item.id === task.id ? { ...item, draft } : item), completed: completed.includes(task.id) ? completed : [...completed, task.id] })) return;
    setOverlay(null);
    setNotice("Đã duyệt bản nháp trong demo. Tin nhắn chưa được gửi.");
  }

  function scheduleFields() {
    return <div className="task-schedule-fields">
      <label className="form-label" htmlFor="schedule-type">Loại thời gian</label>
      <select id="schedule-type" name="scheduleType" defaultValue="deadline"><option value="deadline">Hạn hoàn thành</option><option value="appointment">Lịch hẹn</option></select>
      <label className="form-label" htmlFor="task-time">Ngày và giờ <span>(không bắt buộc)</span></label>
      <input id="task-time" name="scheduledAt" type="datetime-local" defaultValue="" />
      <p className="form-hint">Giờ Việt Nam (UTC+7). Để trống nếu chưa xác định.</p>
    </div>;
  }

  const linkedTask = overlay?.type === "message" ? tasks.find((task) => task.messageId === overlay.message.id) : undefined;
  const activeLabel = navigation.find((item) => item.id === view)?.label;
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Chuyển đến nội dung</a>
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate("inbox")} aria-label="Life inbox, về hộp thư">
        <BrandMark /><span>Life inbox<small>Trợ lý AI cá nhân</small></span>
      </button>
      <div className="sidebar-tools" role="group" aria-label="Công cụ">
        <button className="sidebar-tool search-trigger" aria-label="Tìm kiếm" title="Tìm kiếm" aria-keyshortcuts="Control+K Meta+K" onClick={() => { setQuery(""); setOverlay({ type: "search" }); }}>
          <Search size={18} /><span className="sidebar-tool-label">Tìm kiếm</span><kbd aria-hidden="true">Ctrl K</kbd>
        </button>
        <button className="sidebar-tool" aria-label={unread.length ? `Thông báo, ${unread.length} tin nhắn chưa đọc` : "Thông báo"} title="Thông báo" onClick={() => setOverlay({ type: "notifications" })}>
          <Bell size={18} /><span className="sidebar-tool-label">Thông báo</span>{unread.length > 0 && <span className="sidebar-unread-dot" aria-hidden="true" />}
        </button>
      </div>
      <nav aria-label="Điều hướng chính" className="nav">
        {navigation.map(({ id, label, icon: Icon }) =>
          <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}><Icon size={19} /><span>{label}</span>{id === "inbox" && unread.length > 0 && <span className="nav-count">{unread.length}</span>}{id === "tasks" && deadlineCount > 0 && <span className="nav-count task-notification" aria-label={`${deadlineCount} tác vụ có deadline`}>{deadlineCount}</span>}</button>)}
      </nav>
      <div className="profile">
        <span className="avatar" title={accountName} aria-hidden="true">{initials}</span>
        <span className="profile-name"><strong title={accountName}>{accountName}</strong><small>Tài khoản cá nhân</small></span>
        <form action={logOut} className="logout-form"><button type="submit" className="icon-button" aria-label="Đăng xuất" title="Đăng xuất"><LogOut size={18} /></button></form>
      </div>
    </aside>
    <div className="work-area">
      <main id="main-content" className="main-content">
        {view === "inbox" ? <>
          <section className="hero" aria-labelledby="hero-title">
            <HeroVisual />
            <div className="hero-inner">
              <h1 id="hero-title">Chào {firstName},<br /> mở ngày mới.</h1>
              <p className="hero-description">Bạn có <strong>{unread.length} tin nhắn chưa đọc</strong> cần xem.</p>
              <button className="primary-button" onClick={() => setOverlay({ type: "brief" })}>Mở tóm tắt <ArrowUpRight size={16} /></button>
            </div>
          </section>
          <UnifiedInbox storageKey={storageKey + ":ai-sessions"} data={inboxData} read={read} onRead={(id) => { if (!read.includes(id)) save({ ...demo, read: [...read, id] }); }} />

        </> : view === "tasks" ? <TaskWorkspace tasks={tasks} completed={completed} now={now} filter={taskFilter} onFilter={setTaskFilter} onNew={() => setOverlay({ type: "new" })} onToggle={toggleTask} onApprove={approveTask} /> : <>
          <button className="text-button back" onClick={() => navigate("inbox")}><ArrowLeft size={16} /> Hộp thư</button>
          <div className="view-heading"><h1>{activeLabel}</h1>{view === "stats" && <p>Theo dõi tin nhắn và kết nối theo từng ứng dụng.</p>}</div>
          {view === "sources" && <section className="panel sources-panel" aria-label="Các kênh tin nhắn">
            {providerIds.map((id) => {
              const { channel } = providers[id];
              return <form action={startProvider.bind(null, id)} key={id}>
                <button type="submit">
                  <Platform channel={channel} />
                  <span><strong>{channels[channel].label}</strong><small>{connectedProviders.includes(id) ? "Đăng nhập lại" : "Đăng nhập và kết nối"}</small></span>
                  {connectedProviders.includes(id) ? <span className="source-connected"><Check size={15} />Đã kết nối</span> : <ArrowUpRight size={17} aria-hidden="true" />}
                </button>
              </form>;
            })}
          </section>}
        </>}
        {view === "stats" && <MessageAnalytics />}
      </main>
    </div>
    {notice && <div className="toast" role="status"><CircleCheck size={17} />{notice}<button className="subtle-icon" aria-label="Ẩn thông báo" onClick={() => setNotice("")}><X size={16} /></button></div>}
    {overlay && <Dialog key={overlay.type + (overlay.type === "message" ? overlay.message.id : overlay.type === "task" ? overlay.task.id : "")}
      close={() => setOverlay(null)}
      title={overlay.type === "brief" ? "Tóm tắt hôm nay" : overlay.type === "search" ? "Tìm kiếm" : overlay.type === "new" ? "Thêm tác vụ" : overlay.type === "notifications" ? "Tin nhắn chưa đọc" : overlay.type === "message" ? overlay.message.title : overlay.task.title}>
      {overlay.type === "brief" && <>
        <p className="dialog-copy">Bản tóm tắt từ {inboxData.apps.length} ứng dụng. Mở nguồn để kiểm tra nội dung gốc.</p>
        <div className="dialog-list">{unread.map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} /><span><strong>{message.title}</strong><small>{message.summary}</small></span><ArrowDownRight size={17} /></button>)}</div>
        <button className="primary-button dialog-action" onClick={() => navigate("tasks")}>Xem {openTasks.length} tác vụ <ArrowRight size={16} /></button>
      </>}
      {overlay.type === "search" && <>
        <label className="form-label" htmlFor="search-query">Tin nhắn hoặc tác vụ</label>
        <input id="search-query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ví dụ: demo, Minh Anh, Zalo…" />
        <div className="dialog-list search-results">
          {messages.filter((item) => [item.title, item.sender, item.channel, (channels[item.channel]?.label ?? inboxData.apps.find(app => app.id === item.channel)?.name ?? item.channel), item.body].join(" ").toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))).map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} /><span><strong>{message.title}</strong><small>{message.sender}</small></span><ChevronRight size={16} /></button>)}
          {query.trim() && tasks.filter((task) => task.title.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))).map((task) => <button key={task.id} onClick={() => setOverlay({ type: "task", task })}><ListTodo size={18} /><span><strong>{task.title}</strong><small>Tác vụ</small></span><ChevronRight size={16} /></button>)}
          <p className="empty search-empty">Không tìm thấy kết quả.</p>
        </div>
      </>}
      {overlay.type === "notifications" && <div className="dialog-list">
        {unread.map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} /><span><strong>{message.title}</strong><small>{message.sender}</small></span><ChevronRight size={16} /></button>)}
        {!unread.length && <p className="empty">Bạn đã đọc hết tin nhắn.</p>}
      </div>}
      {overlay.type === "message" && <>
        <div className="dialog-byline"><Platform channel={overlay.message.channel} /><span>{overlay.message.sender} / {overlay.message.context}</span><time>{overlay.message.time}</time></div>
        <p className="dialog-copy">{overlay.message.body}</p>
        <div className="dialog-summary"><h3><Sparkles size={16} /> Tóm tắt mẫu</h3><p>{overlay.message.summary}</p></div>
        {linkedTask ?
          <button className="primary-button dialog-action" onClick={() => setOverlay({ type: "task", task: linkedTask })}>Mở tác vụ <ArrowRight size={16} /></button> :
          <button className="primary-button dialog-action" onClick={() => addTask(overlay.message.title, overlay.message.channel, overlay.message.summary, overlay.message.id)}><Plus size={16} /> Tạo tác vụ</button>}
      </>}
      {overlay.type === "new" && <form onSubmit={submitTask}>
        <label className="form-label" htmlFor="task-title">Tên tác vụ</label><input id="task-title" name="title" required maxLength={110} placeholder="Ví dụ: Chuẩn bị bản demo" pattern={".*\\S.*"} />
        <label className="form-label" htmlFor="task-detail">Ghi chú</label><textarea id="task-detail" name="detail" rows={3} maxLength={700} />
        {scheduleFields()}
        <button className="primary-button dialog-action" type="submit"><Plus size={16} /> Thêm tác vụ</button>
      </form>}
      {overlay.type === "task" && <TaskDetail task={overlay.task} done={completed.includes(overlay.task.id)} now={now} onToggle={toggleTask} onApprove={approveTask} showTitle={false} />}
    </Dialog>}
  </div>;
}
