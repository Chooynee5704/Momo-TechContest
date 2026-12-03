"use client";

import {
  AlertTriangle, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Bell,
  Check, ChevronRight, CircleCheck,
  Inbox, ChartNoAxesCombined, ListTodo, LogOut,
  Plug, Plus, Search, Sparkles, X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import type { LiveWorkspacePayload } from "@/lib/connectors/sync";
import type { ChannelId, JiraTaskSuggestion } from "@/lib/connectors/types";
import { UnifiedInbox } from "./unified-inbox";
import type { InboxMessage } from "./inbox-data";
import { MessageAnalytics } from "./message-analytics";
import { EmailBody } from "./email-body";
import { EmailDraft } from "./email-draft";
import { BrandMark } from "./brand-mark";
import { logOut } from "./account-actions";
import { PROVIDER_GROUPS, providers, type ProviderId } from "./connect/providers";
import { AppIcon } from "./app-icon";
import { Platform } from "./platform";
import { HeroVisual } from "./hero-visual";
import { channels, type Channel, type Message, type Task } from "./workspace-data";
import { taskTime, type TaskPlanEntry } from "../lib/task-schedule";
import { TaskWorkspace, TaskDetail, TaskSchedulePreview } from "./task-workspace";
import "./task-workspace.css";

type View = "inbox" | "stats" | "tasks" | "sources";
type Overlay =
  | { type: "brief" }
  | { type: "search" }
  | { type: "new" }
  | { type: "schedule"; openedAt: number }
  | { type: "notifications" }
  | { type: "message"; message: Message }
  | { type: "task"; task: Task };

type WorkspaceState = { version?: number; tasks: Task[]; completed: string[]; read: string[]; scannedMessageIds?: string[]; allowedLiveAi?: ChannelId[] };
const emptyWorkspace: WorkspaceState = { version: 4, tasks: [], completed: [], read: [] };
const emptySnapshot = JSON.stringify(emptyWorkspace);
const legacySampleTaskIds = new Set(["t1", "t2", "t3", "handover-deadline", "meal-linh", "meal-huy"]);
const isSampleMessage = (id: string) => /^(?:mock-\d+|m[1-5]|handover-deadline|meal-linh|meal-huy)$/.test(id);
const channelList = Object.keys(channels) as Channel[];
const sourceId = (source: string) => source.toLowerCase() === "email" ? "gmail" : source.toLowerCase();

function getSnapshot(storageKey: string) {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return emptySnapshot;
    const parsed: WorkspaceState = JSON.parse(stored);
    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.completed) || !Array.isArray(parsed.read)) return emptySnapshot;
    if (parsed.version === 4) return stored;
    const sampleTaskIds = new Set(parsed.tasks.filter(task =>
      legacySampleTaskIds.has(task.id) || [task.messageId, ...(task.messageIds ?? [])].some(id => id && isSampleMessage(id)),
    ).map(task => task.id));
    return JSON.stringify({
      ...parsed,
      version: 4,
      tasks: parsed.tasks.filter(task => !sampleTaskIds.has(task.id)),
      completed: parsed.completed.filter(id => !sampleTaskIds.has(id)),
      read: parsed.read.filter(id => !isSampleMessage(id)),
      scannedMessageIds: parsed.scannedMessageIds?.filter(id => !isSampleMessage(id)),
    });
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

export function Workspace({
  accountId,
  accountName,
  selection,
  connectedProviders,
  visibleProviders,
  initialLive,
}: {
  accountId: string;
  accountName: string;
  selection: Channel[];
  connectedProviders: ProviderId[];
  visibleProviders: ProviderId[];
  initialLive?: LiveWorkspacePayload;
}) {
  const storageKey = "life-inbox-workspace-v1:" + accountId;
  const enabledChannels = selection.length ? selection : channelList;
  const hasConnectedAccounts = connectedProviders.length > 0 || (initialLive?.accounts.length ?? 0) > 0;
  const [livePayload, setLivePayload] = useState<LiveWorkspacePayload>(
    initialLive ?? { inbox: { apps: [], messages: [], loading: false, error: "" }, jiraSuggestions: [], accounts: [] },
  );
  const [refreshing, setRefreshing] = useState(false);

  const inboxData = livePayload.inbox;
  const messages: Message[] = inboxData.messages.map((message) => ({
    ...message,
    appId: message.appId,
    channel: (Object.hasOwn(channels, message.appId) ? message.appId : message.appId === "gmail" ? "Email" : message.appId === "outlook" ? "Outlook" : message.appId === "slack" ? "Slack" : message.appId === "jira" || message.appId === "confluence" ? "Jira" : "Teams") as Channel,
  }));
  const firstName = accountName.split(/\s+/).at(-1);
  const initials = accountName.split(/\s+/).slice(-2).map((word) => word[0]).join("").toLocaleUpperCase("vi");
  const [view, setView] = useState<View>("inbox");
  const [taskFilter, setTaskFilter] = useState<"open" | "done">("open");
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [importingTasks, setImportingTasks] = useState(false);
  const [taskImportFeedback, setTaskImportFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const taskImport = useRef<AbortController | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const snapshot = useSyncExternalStore(subscribe, () => getSnapshot(storageKey), () => emptySnapshot);
  let workspace: WorkspaceState;
  try { workspace = JSON.parse(snapshot); } catch { workspace = emptyWorkspace; }
  const { tasks: allTasks, completed, read } = workspace;
  const allowedLiveAiChannels = workspace.allowedLiveAi ?? [];
  const tasks = allTasks.filter((task) => task.from === "Cá nhân" || task.from === "Jira Cloud" || (task.messageId && workspace.scannedMessageIds?.includes(task.messageId)) || enabledChannels.some((channel) => sourceId(channel) === sourceId(task.from)) || inboxData.apps.some((app) => app.id === sourceId(task.from)));
  const openTasks = tasks.filter((task) => !completed.includes(task.id));
  const deadlineCount = openTasks.filter((task) => task.scheduleType === "deadline" && taskTime(task) !== null).length;
  const unread = messages.filter((message) => message.unread === true && !read.includes(message.id));

  async function refreshLiveInbox() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/messages?sync=1", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const payload = (await response.json()) as {
        inbox?: LiveWorkspacePayload["inbox"];
        accounts?: LiveWorkspacePayload["accounts"];
        jiraSuggestions?: JiraTaskSuggestion[];
      };
      if (payload.inbox) {
        setLivePayload({
          inbox: payload.inbox,
          accounts: payload.accounts ?? [],
          jiraSuggestions: payload.jiraSuggestions ?? [],
        });
      }
    } catch {
      setNotice("Không thể đồng bộ lúc này. Bạn có thể thử làm mới.");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (hasConnectedAccounts) {
      void Promise.resolve().then(() => refreshLiveInbox());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => taskImport.current?.abort(), []);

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

  function save(next: WorkspaceState) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event("mach-change"));
      return true;
    } catch {
      setNotice("Không thể lưu trên trình duyệt này.");
      return false;
    }
  }

  function markRead(id: string) {
    if (!read.includes(id)) save({ ...workspace, read: [...read, id] });
    setLivePayload((prev) => ({
      ...prev,
      inbox: {
        ...prev.inbox,
        messages: prev.inbox.messages.map((m) => (m.id === id ? { ...m, unread: false } : m)),
      },
    }));
    void fetch("/api/messages/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: id, isRead: true }),
    }).catch(() => {});
  }

  function toggleAiChannel(channel: ChannelId) {
    const next = allowedLiveAiChannels.includes(channel)
      ? allowedLiveAiChannels.filter((item) => item !== channel)
      : [...allowedLiveAiChannels, channel];
    save({ ...workspace, allowedLiveAi: next });
  }

  function navigate(next: View) {
    setView(next);
    if (next === "tasks") setTaskFilter("open");
    setOverlay(null);
    window.scrollTo(0, 0);
  }

  function openMessage(message: Message) {
    markRead(message.id);
    setOverlay({ type: "message", message });
  }

  function addTask(title: string, from: string, detail: string, messageId?: string, scheduledAt?: string, scheduleType: Task["scheduleType"] = "deadline") {
    const task = { id: crypto.randomUUID(), title, from, detail, due: "", messageId, scheduledAt, scheduleType };
    if (!save({ ...workspace, tasks: [...allTasks, task] })) return;
    setOverlay(null);
    setNotice("Đã thêm tác vụ vào danh sách.");
  }

  function confirmJiraSuggestion(suggestion: JiraTaskSuggestion) {
    if (suggestion.action === "create") {
      if (allTasks.some((t) => t.messageId === suggestion.messageId)) {
        setNotice("Tác vụ cho issue Jira này đã tồn tại.");
        return;
      }
      addTask(
        suggestion.title,
        "Jira Cloud",
        `Issue ${suggestion.issueKey} (${suggestion.status})${suggestion.sourceUrl ? ` · ${suggestion.sourceUrl}` : ""}`,
        suggestion.messageId,
        suggestion.dueDate,
        "deadline",
      );
    } else {
      const target = allTasks.find((t) => t.messageId === suggestion.messageId);
      if (target && !completed.includes(target.id)) {
        toggleTask(target);
      }
    }
  }

  function createTaskFromWorkItem(message: InboxMessage) {
    const dueIso = message.meta?.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(message.meta.dueDate)
      ? `${message.meta.dueDate}T17:00:00+07:00`
      : undefined;
    addTask(
      message.title,
      "Jira Cloud",
      `${message.context}${message.sourceUrl ? ` · ${message.sourceUrl}` : ""}`,
      message.id,
      dueIso,
      "deadline",
    );
  }


  async function importInboxTasks() {
    if (taskImport.current) return;
    const controller = new AbortController();
    taskImport.current = controller;
    setImportingTasks(true);
    setTaskImportFeedback(null);
    try {
      const response = await fetch("/api/tasks/from-inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scannedMessageIds: workspace.scannedMessageIds ?? [], allowedLiveChannels: allowedLiveAiChannels }),
        signal: controller.signal,
      });
      const result: { tasks: Task[]; scannedMessageIds: string[]; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Không thể tạo tác vụ từ hộp thư.");
      if (controller.signal.aborted) return;

      // Re-read storage after Gemini responds so concurrent manual edits are kept.
      const latest: WorkspaceState = JSON.parse(getSnapshot(storageKey));
      const scanned = new Set(latest.scannedMessageIds);
      const taskKey = (task: Task) => JSON.stringify([task.messageId, task.title.normalize("NFC").toLocaleLowerCase("vi")]);
      const existingKeys = new Set(latest.tasks.map(taskKey));
      const added = result.tasks.filter(task => {
        if (!task.messageId || scanned.has(task.messageId)) return false;
        const key = taskKey(task);
        if (existingKeys.has(key)) return false;
        existingKeys.add(key);
        return true;
      });
      if (result.scannedMessageIds.length && !save({
        ...latest,
        tasks: [...latest.tasks, ...added],
        scannedMessageIds: [...new Set([...scanned, ...result.scannedMessageIds])],
      })) {
        setTaskImportFeedback({ text: "Không thể lưu tác vụ. Bạn thử lại nhé.", error: true });
        return;
      }
      if (added.length) setTaskFilter("open");
      setTaskImportFeedback({ text: added.length ? `Đã tạo ${added.length} tác vụ từ hộp thư.` : "Không tìm thấy tác vụ mới trong hộp thư." });
    } catch (error) {
      if (!controller.signal.aborted) setTaskImportFeedback({ text: error instanceof Error ? error.message : "Life AI chưa tạo được tác vụ. Bạn thử lại nhé.", error: true });
    } finally {
      taskImport.current = null;
      if (!controller.signal.aborted) setImportingTasks(false);
    }
  }

  function toggleTask(task: Task) {
    const isDone = completed.includes(task.id);
    if (!save({ ...workspace, completed: isDone ? completed.filter((id) => id !== task.id) : [...completed, task.id] })) return;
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

  function applySchedule(entries: TaskPlanEntry[]) {
    if (getSnapshot(storageKey) !== snapshot) return false;
    const slots = new Map(entries.map(({ task, slot }) => [task.id, slot]));
    const scheduledTasks = allTasks.map(task => {
      const workSlot = slots.get(task.id);
      return workSlot ? { ...task, workSlot } : task;
    });
    if (!save({ ...workspace, tasks: scheduledTasks })) return false;
    setOverlay(null);
    setNotice(`Đã xếp lịch cho ${slots.size} tác vụ.`);
    return true;
  }

  function approveTask(task: Task, draft: string) {
    if (!save({ ...workspace, tasks: allTasks.map((item) => item.id === task.id ? { ...item, draft } : item), completed: completed.includes(task.id) ? completed : [...completed, task.id] })) return;
    setOverlay(null);
    setNotice("Đã lưu bản nháp. Tin nhắn chưa được gửi.");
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

  const actionableJiraSuggestions = livePayload.jiraSuggestions.filter((s) => {
    const existing = allTasks.find((t) => t.messageId === s.messageId);
    if (s.action === "create") return !existing;
    return Boolean(existing && !completed.includes(existing.id));
  });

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
          <UnifiedInbox
            storageKey={storageKey + ":ai-sessions:" + livePayload.accounts.filter(account => allowedLiveAiChannels.includes(account.channel))
              .map(account => account.connectionId).sort().join(",")}
            data={inboxData}
            read={read}
            onRead={markRead}
            onRefresh={refreshLiveInbox}
            refreshing={refreshing}
            allowedLiveAiChannels={allowedLiveAiChannels}
            onToggleAiChannel={toggleAiChannel}
            onCreateTaskFromMessage={createTaskFromWorkItem}
          />
        </> : view === "tasks" ? <>
          {actionableJiraSuggestions.length > 0 && (
            <section className="jira-suggestions-banner" aria-label="Gợi ý tác vụ từ Jira">
              <div className="jira-suggestions-head">
                <Sparkles size={16} />
                <strong>Gợi ý từ Jira ({actionableJiraSuggestions.length})</strong>
                <span>Xác nhận từng mục để thêm — đồng bộ một chiều, không ghi ngược về Jira.</span>
              </div>
              <ul>
                {actionableJiraSuggestions.map((s) => (
                  <li key={s.issueKey}>
                    <div>
                      <strong>{s.title}</strong>
                      <small>Trạng thái: {s.status} · Hạn: {s.dueDate.slice(0, 10)}</small>
                    </div>
                    <button type="button" className="primary-button" onClick={() => confirmJiraSuggestion(s)}>
                      {s.action === "create" ? "Xác nhận tạo Deadline" : "Đánh dấu hoàn thành"}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <TaskWorkspace tasks={tasks} liveMessages={livePayload.inbox.messages} completed={completed} now={now} filter={taskFilter} onFilter={setTaskFilter} onNew={() => setOverlay({ type: "new" })} onImport={importInboxTasks} onSchedule={() => setOverlay({ type: "schedule", openedAt: Date.now() })} importing={importingTasks} feedback={taskImportFeedback} onToggle={toggleTask} onApprove={approveTask} />
        </> : <>
          <button className="text-button back" onClick={() => navigate("inbox")}><ArrowLeft size={16} /> Hộp thư</button>
          <div className="view-heading">
            <h1>{activeLabel}</h1>
            {view === "stats" && <p>Theo dõi tin nhắn và kết nối theo từng ứng dụng.</p>}
            {view === "sources" && <p>Kết nối tài khoản để đồng bộ thư, tin nhắn và issue. Mỗi kênh cấp quyền đọc riêng.</p>}
          </div>
          {view === "sources" && (
            <div className="sources-groups">
              {PROVIDER_GROUPS.map((group) => {
                const items = visibleProviders.filter((id) => providers[id].group === group.id);
                return (
                  <section key={group.id} className="panel sources-panel" aria-label={group.title}>
                    <div className="sources-group-header">
                      <h2>{group.title}</h2>
                      <p>{group.subtitle}</p>
                    </div>
                    {items.map((id) => {
                      const provider = providers[id];
                      const providerChannels: readonly ChannelId[] = provider.channels;
                      const accStates = livePayload.accounts.filter((a) => providerChannels.includes(a.channel));
                      const isConnected = connectedProviders.includes(id) || accStates.length > 0;
                      const needsReconnect = accStates.some((a) => a.needsReconnect);
                      const lastError = accStates.find((a) => a.lastError)?.lastError;
                      return (
                        <a href={id === "atlassian" ? "/connect/atlassian" : `/api/oauth/${id}/start`} className="source-row-link" key={id}>
                          <span className="platform">
                            <AppIcon app={{ id: provider.channels[0], name: provider.label, logo: provider.logo }} />
                          </span>
                          <span>
                            <strong>{provider.label}</strong>
                            <small>{lastError ? `Lỗi gần nhất: ${lastError}` : provider.details}</small>
                          </span>
                          {needsReconnect ? (
                            <span className="source-reconnect"><AlertTriangle size={14} /> Cần kết nối lại</span>
                          ) : isConnected ? (
                            <span className="source-connected"><Check size={15} /> Đã kết nối</span>
                          ) : (
                            <ArrowUpRight size={17} aria-hidden="true" />
                          )}
                        </a>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          )}
        </>}
        {view === "stats" && <MessageAnalytics allowedLiveAiChannels={allowedLiveAiChannels} visibleChannels={visibleProviders.map(id => providers[id].channel)} />}
      </main>
    </div>
    {notice && <div className="toast" role="status"><CircleCheck size={17} />{notice}<button className="subtle-icon" aria-label="Ẩn thông báo" onClick={() => setNotice("")}><X size={16} /></button></div>}
    {overlay && <Dialog key={overlay.type + (overlay.type === "message" ? overlay.message.id : overlay.type === "task" ? overlay.task.id : "")}
      close={() => setOverlay(null)}
      title={overlay.type === "brief" ? "Tóm tắt hôm nay" : overlay.type === "search" ? "Tìm kiếm" : overlay.type === "new" ? "Thêm tác vụ" : overlay.type === "schedule" ? "Soạn lịch" : overlay.type === "notifications" ? "Tin nhắn chưa đọc" : overlay.type === "message" ? overlay.message.title : overlay.task.title}>
      {overlay.type === "brief" && <>
        <p className="dialog-copy">Bản tóm tắt từ {inboxData.apps.length} ứng dụng. Mở nguồn để kiểm tra nội dung gốc.</p>
        <div className="dialog-list">{unread.map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} appId={message.appId} /><span><strong>{message.title}</strong><small>{message.summary}</small></span><ArrowDownRight size={17} /></button>)}</div>
        <button className="primary-button dialog-action" onClick={() => navigate("tasks")}>Xem {openTasks.length} tác vụ <ArrowRight size={16} /></button>
      </>}
      {overlay.type === "search" && <>
        <label className="form-label" htmlFor="search-query">Tin nhắn hoặc tác vụ</label>
        <input id="search-query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên người gửi, tiêu đề hoặc từ khóa" />
        <div className="dialog-list search-results">
          {messages.filter((item) => [item.title, item.sender, item.appId, item.channel, (channels[item.channel]?.label ?? inboxData.apps.find(app => app.id === item.appId)?.name ?? item.channel), item.body].join(" ").toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))).map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} appId={message.appId} /><span><strong>{message.title}</strong><small>{message.sender}</small></span><ChevronRight size={16} /></button>)}
          {query.trim() && tasks.filter((task) => task.title.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))).map((task) => <button key={task.id} onClick={() => setOverlay({ type: "task", task })}><ListTodo size={18} /><span><strong>{task.title}</strong><small>Tác vụ</small></span><ChevronRight size={16} /></button>)}
          <p className="empty search-empty">Không tìm thấy kết quả.</p>
        </div>
      </>}
      {overlay.type === "notifications" && <div className="dialog-list">
        {unread.map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} appId={message.appId} /><span><strong>{message.title}</strong><small>{message.sender}</small></span><ChevronRight size={16} /></button>)}
        {!unread.length && <p className="empty">Bạn đã đọc hết tin nhắn.</p>}
      </div>}
      {overlay.type === "message" && <>
        <div className="dialog-byline"><Platform channel={overlay.message.channel} appId={overlay.message.appId} /><span>{overlay.message.sender} / {overlay.message.context}</span><time>{overlay.message.time}</time></div>
        {overlay.message.channel === "Email" || overlay.message.channel === "Outlook" ? (
          <EmailBody key={`dlg:${overlay.message.id}`} messageId={overlay.message.id} body={overlay.message.body} canFetchHtml />
        ) : (
          <p className="dialog-copy">{overlay.message.body}</p>
        )}
        {(overlay.message.channel === "Email" || overlay.message.channel === "Outlook") && (
          <EmailDraft key={overlay.message.id} messageId={overlay.message.id} allowedLiveChannels={allowedLiveAiChannels} />
        )}
        {linkedTask ?
          <button className="primary-button dialog-action" onClick={() => setOverlay({ type: "task", task: linkedTask })}>Mở tác vụ <ArrowRight size={16} /></button> :
          <button className="primary-button dialog-action" onClick={() => addTask(overlay.message.title, overlay.message.channel, overlay.message.summary, overlay.message.id)}><Plus size={16} /> Tạo tác vụ</button>}
      </>}
      {overlay.type === "new" && <form onSubmit={submitTask}>
        <label className="form-label" htmlFor="task-title">Tên tác vụ</label><input id="task-title" name="title" required maxLength={110} pattern={".*\\S.*"} />
        <label className="form-label" htmlFor="task-detail">Ghi chú</label><textarea id="task-detail" name="detail" rows={3} maxLength={700} />
        {scheduleFields()}
        <button className="primary-button dialog-action" type="submit"><Plus size={16} /> Thêm tác vụ</button>
      </form>}
      {overlay.type === "schedule" && <TaskSchedulePreview tasks={openTasks} allowedAiChannels={allowedLiveAiChannels} initialNow={overlay.openedAt} onApply={applySchedule} />}
      {overlay.type === "task" && <TaskDetail task={overlay.task} liveMessages={livePayload.inbox.messages} done={completed.includes(overlay.task.id)} now={now} onToggle={toggleTask} onApprove={approveTask} showTitle={false} />}
    </Dialog>}
  </div>;
}
