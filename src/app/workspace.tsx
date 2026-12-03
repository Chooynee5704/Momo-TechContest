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
import { useI18n } from "@/lib/i18n/client";
import { fmt, plural } from "@/lib/i18n/format";
import { rich } from "@/lib/i18n/rich";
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
import { LanguageSwitcher } from "./language-switcher";
import { channels, personalTaskSource, type Channel, type Message, type Task } from "./workspace-data";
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

type WorkspaceState = {
  version?: number;
  tasks: Task[];
  completed: string[];
  read: string[];
  scannedMessageIds?: string[];
  disabledLiveAi?: ChannelId[];
};
const emptyWorkspace: WorkspaceState = { version: 5, tasks: [], completed: [], read: [], disabledLiveAi: [] };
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
    if (parsed.version === 5) return stored;
    const sampleTaskIds = new Set(parsed.tasks.filter(task =>
      legacySampleTaskIds.has(task.id) || [task.messageId, ...(task.messageIds ?? [])].some(id => id && isSampleMessage(id)),
    ).map(task => task.id));
    return JSON.stringify({
      version: 5,
      tasks: parsed.tasks.filter(task => !sampleTaskIds.has(task.id)),
      completed: parsed.completed.filter(id => !sampleTaskIds.has(id)),
      read: parsed.read.filter(id => !isSampleMessage(id)),
      scannedMessageIds: parsed.scannedMessageIds?.filter(id => !isSampleMessage(id)),
      disabledLiveAi: [],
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
  { id: "inbox", icon: Inbox },
  { id: "stats", icon: ChartNoAxesCombined },
  { id: "tasks", icon: ListTodo },
  { id: "sources", icon: Plug },
] as const;

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const { t } = useI18n();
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
        <button type="button" className="icon-button" aria-label={t.common.close} onClick={close}><X size={20} /></button>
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
  const { t, locale } = useI18n();
  const w = t.workspace;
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
  // After a language switch, take the server's freshly localized payload and drop messages written in the old language.
  const [shownLocale, setShownLocale] = useState(locale);
  if (shownLocale !== locale) {
    setShownLocale(locale);
    if (initialLive) setLivePayload(initialLive);
    setNotice("");
    setTaskImportFeedback(null);
  }
  const taskImport = useRef<AbortController | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const snapshot = useSyncExternalStore(subscribe, () => getSnapshot(storageKey), () => emptySnapshot);
  let workspace: WorkspaceState;
  try { workspace = JSON.parse(snapshot); } catch { workspace = emptyWorkspace; }
  const { tasks: allTasks, completed, read } = workspace;
  const connectedLiveChannels = Array.from(
    new Set<ChannelId>([
      ...livePayload.accounts.map((account) => account.channel),
      ...inboxData.apps.map((app) => app.id as ChannelId),
    ]),
  );
  const disabledLiveAi = new Set<ChannelId>(workspace.disabledLiveAi ?? []);
  const allowedLiveAiChannels = connectedLiveChannels.filter((channel) => !disabledLiveAi.has(channel));
  const tasks = allTasks.filter((task) => task.from === personalTaskSource || task.from === "Jira Cloud" || (task.messageId && workspace.scannedMessageIds?.includes(task.messageId)) || enabledChannels.some((channel) => sourceId(channel) === sourceId(task.from)) || inboxData.apps.some((app) => app.id === sourceId(task.from)));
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
      setNotice(w.syncFailed);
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
      setNotice(w.saveFailed);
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
    const nextDisabled = disabledLiveAi.has(channel)
      ? [...disabledLiveAi].filter((item) => item !== channel)
      : [...disabledLiveAi, channel];
    save({ ...workspace, version: 5, disabledLiveAi: nextDisabled });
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
    setNotice(w.taskAdded);
  }

  function confirmJiraSuggestion(suggestion: JiraTaskSuggestion) {
    if (suggestion.action === "create") {
      if (allTasks.some((t) => t.messageId === suggestion.messageId)) {
        setNotice(w.jiraTaskExists);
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
      if (!response.ok) throw new Error(result.error ?? w.importFailed);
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
        setTaskImportFeedback({ text: w.importSaveFailed, error: true });
        return;
      }
      if (added.length) setTaskFilter("open");
      setTaskImportFeedback({ text: added.length ? plural(w.importCreated, added.length) : w.importNone });
    } catch (error) {
      if (!controller.signal.aborted) setTaskImportFeedback({ text: error instanceof Error ? error.message : w.importError, error: true });
    } finally {
      taskImport.current = null;
      if (!controller.signal.aborted) setImportingTasks(false);
    }
  }

  function toggleTask(task: Task) {
    const isDone = completed.includes(task.id);
    if (!save({ ...workspace, completed: isDone ? completed.filter((id) => id !== task.id) : [...completed, task.id] })) return;
    setOverlay(null);
    setNotice(isDone ? w.taskReopened : w.taskCompleted);
  }

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const time = String(data.get("scheduledAt") ?? "");
    if (title) addTask(title, personalTaskSource, String(data.get("detail") ?? "").trim(), undefined, time ? time + ":00+07:00" : undefined, data.get("scheduleType") === "appointment" ? "appointment" : "deadline");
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
    setNotice(plural(w.scheduleApplied, slots.size));
    return true;
  }

  function approveTask(task: Task, draft: string) {
    if (!save({ ...workspace, tasks: allTasks.map((item) => item.id === task.id ? { ...item, draft } : item), completed: completed.includes(task.id) ? completed : [...completed, task.id] })) return;
    setOverlay(null);
    setNotice(w.draftSaved);
  }

  function scheduleFields() {
    return <div className="task-schedule-fields">
      <label className="form-label" htmlFor="schedule-type">{w.scheduleType}</label>
      <select id="schedule-type" name="scheduleType" defaultValue="deadline"><option value="deadline">{t.common.deadline}</option><option value="appointment">{t.common.appointment}</option></select>
      <label className="form-label" htmlFor="task-time">{w.dateTime} <span>{w.optional}</span></label>
      <input id="task-time" name="scheduledAt" type="datetime-local" defaultValue="" />
      <p className="form-hint">{w.timeHint}</p>
    </div>;
  }

  const actionableJiraSuggestions = livePayload.jiraSuggestions.filter((s) => {
    const existing = allTasks.find((t) => t.messageId === s.messageId);
    if (s.action === "create") return !existing;
    return Boolean(existing && !completed.includes(existing.id));
  });

  const linkedTask = overlay?.type === "message" ? tasks.find((task) => task.messageId === overlay.message.id) : undefined;
  const activeLabel = w.nav[view];

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">{w.skipLink}</a>
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate("inbox")} aria-label={w.brandLabel}>
        <BrandMark /><span>Life inbox<small>{w.brandTagline}</small></span>
      </button>
      <div className="sidebar-tools" role="group" aria-label={w.tools}>
        <button className="sidebar-tool search-trigger" aria-label={w.search} title={w.search} aria-keyshortcuts="Control+K Meta+K" onClick={() => { setQuery(""); setOverlay({ type: "search" }); }}>
          <Search size={18} /><span className="sidebar-tool-label">{w.search}</span><kbd aria-hidden="true">Ctrl K</kbd>
        </button>
        <button className="sidebar-tool" aria-label={unread.length ? plural(w.notificationsUnread, unread.length) : w.notifications} title={w.notifications} onClick={() => setOverlay({ type: "notifications" })}>
          <Bell size={18} /><span className="sidebar-tool-label">{w.notifications}</span>{unread.length > 0 && <span className="sidebar-unread-dot" aria-hidden="true" />}
        </button>
        <LanguageSwitcher className="sidebar-tool" labelClassName="sidebar-tool-label" />
      </div>
      <nav aria-label={w.mainNav} className="nav">
        {navigation.map(({ id, icon: Icon }) =>
          <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}><Icon size={19} /><span>{w.nav[id]}</span>{id === "inbox" && unread.length > 0 && <span className="nav-count">{unread.length}</span>}{id === "tasks" && deadlineCount > 0 && <span className="nav-count task-notification" aria-label={plural(w.deadlineCount, deadlineCount)}>{deadlineCount}</span>}</button>)}
      </nav>
      <div className="profile">
        <span className="avatar" title={accountName} aria-hidden="true">{initials}</span>
        <span className="profile-name"><strong title={accountName}>{accountName}</strong><small>{w.personalAccount}</small></span>
        <form action={logOut} className="logout-form"><button type="submit" className="icon-button" aria-label={t.common.logOut} title={t.common.logOut}><LogOut size={18} /></button></form>
      </div>
    </aside>
    <div className="work-area">
      <main id="main-content" className="main-content">
        {view === "inbox" ? <>
          <section className="hero" aria-labelledby="hero-title">
            <HeroVisual />
            <div className="hero-inner">
              <h1 id="hero-title">{fmt(w.heroGreeting, { name: firstName ?? "" })}<br /> {w.heroTagline}</h1>
              <p className="hero-description">{rich(plural(w.heroUnread, unread.length), { strong: (text) => <strong>{text}</strong> })}</p>
              <button className="primary-button" onClick={() => setOverlay({ type: "brief" })}>{w.openBrief} <ArrowUpRight size={16} /></button>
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
            <section className="jira-suggestions-banner" aria-label={w.jiraSuggestionsLabel}>
              <div className="jira-suggestions-head">
                <Sparkles size={16} />
                <strong>{fmt(w.jiraSuggestionsTitle, { count: actionableJiraSuggestions.length })}</strong>
                <span>{w.jiraSuggestionsHint}</span>
              </div>
              <ul>
                {actionableJiraSuggestions.map((s) => (
                  <li key={s.issueKey}>
                    <div>
                      <strong>{s.title}</strong>
                      <small>{fmt(w.jiraStatusLine, { status: s.status, due: s.dueDate.slice(0, 10) })}</small>
                    </div>
                    <button type="button" className="primary-button" onClick={() => confirmJiraSuggestion(s)}>
                      {s.action === "create" ? w.confirmCreateDeadline : t.common.markDone}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <TaskWorkspace tasks={tasks} liveMessages={livePayload.inbox.messages} completed={completed} now={now} filter={taskFilter} onFilter={setTaskFilter} onNew={() => setOverlay({ type: "new" })} onImport={importInboxTasks} onSchedule={() => setOverlay({ type: "schedule", openedAt: Date.now() })} importing={importingTasks} feedback={taskImportFeedback} onToggle={toggleTask} onApprove={approveTask} />
        </> : <>
          <button className="text-button back" onClick={() => navigate("inbox")}><ArrowLeft size={16} /> {t.common.inbox}</button>
          <div className="view-heading">
            <h1>{activeLabel}</h1>
            {view === "stats" && <p>{w.statsLead}</p>}
            {view === "sources" && <p>{w.sourcesLead}</p>}
          </div>
          {view === "sources" && (
            <div className="sources-groups">
              {PROVIDER_GROUPS.map((group) => {
                const items = visibleProviders.filter((id) => providers[id].group === group);
                return (
                  <section key={group} className="panel sources-panel" aria-label={t.providerGroups[group].title}>
                    <div className="sources-group-header">
                      <h2>{t.providerGroups[group].title}</h2>
                      <p>{t.providerGroups[group].subtitle}</p>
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
                            <small>{lastError ? fmt(w.lastError, { error: lastError }) : t.providers[id].details}</small>
                          </span>
                          {needsReconnect ? (
                            <span className="source-reconnect"><AlertTriangle size={14} /> {t.common.needsReconnect}</span>
                          ) : isConnected ? (
                            <span className="source-connected"><Check size={15} /> {t.common.connected}</span>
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
        {view === "stats" && <MessageAnalytics key={locale} allowedLiveAiChannels={allowedLiveAiChannels} visibleChannels={visibleProviders.map(id => providers[id].channel)} />}
      </main>
    </div>
    {notice && <div className="toast" role="status"><CircleCheck size={17} />{notice}<button className="subtle-icon" aria-label={w.hideNotice} onClick={() => setNotice("")}><X size={16} /></button></div>}
    {overlay && <Dialog key={overlay.type + (overlay.type === "message" ? overlay.message.id : overlay.type === "task" ? overlay.task.id : "")}
      close={() => setOverlay(null)}
      title={overlay.type === "brief" ? w.briefTitle : overlay.type === "search" ? w.search : overlay.type === "new" ? w.newTaskTitle : overlay.type === "schedule" ? w.scheduleTitle : overlay.type === "notifications" ? w.unreadTitle : overlay.type === "message" ? overlay.message.title : overlay.task.title}>
      {overlay.type === "brief" && <>
        <p className="dialog-copy">{plural(w.briefLead, inboxData.apps.length)}</p>
        <div className="dialog-list">{unread.map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} appId={message.appId} /><span><strong>{message.title}</strong><small>{message.summary}</small></span><ArrowDownRight size={17} /></button>)}</div>
        <button className="primary-button dialog-action" onClick={() => navigate("tasks")}>{plural(w.viewTasks, openTasks.length)} <ArrowRight size={16} /></button>
      </>}
      {overlay.type === "search" && <>
        <label className="form-label" htmlFor="search-query">{w.searchLabel}</label>
        <input id="search-query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={w.searchPlaceholder} />
        <div className="dialog-list search-results">
          {messages.filter((item) => [item.title, item.sender, item.appId, item.channel, (channels[item.channel]?.label ?? inboxData.apps.find(app => app.id === item.appId)?.name ?? item.channel), item.body].join(" ").toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))).map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} appId={message.appId} /><span><strong>{message.title}</strong><small>{message.sender}</small></span><ChevronRight size={16} /></button>)}
          {query.trim() && tasks.filter((task) => task.title.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))).map((task) => <button key={task.id} onClick={() => setOverlay({ type: "task", task })}><ListTodo size={18} /><span><strong>{task.title}</strong><small>{w.taskKind}</small></span><ChevronRight size={16} /></button>)}
          <p className="empty search-empty">{w.noResults}</p>
        </div>
      </>}
      {overlay.type === "notifications" && <div className="dialog-list">
        {unread.map((message) => <button key={message.id} onClick={() => openMessage(message)}><Platform channel={message.channel} appId={message.appId} /><span><strong>{message.title}</strong><small>{message.sender}</small></span><ChevronRight size={16} /></button>)}
        {!unread.length && <p className="empty">{w.allRead}</p>}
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
          <button className="primary-button dialog-action" onClick={() => setOverlay({ type: "task", task: linkedTask })}>{w.openTask} <ArrowRight size={16} /></button> :
          <button className="primary-button dialog-action" onClick={() => addTask(overlay.message.title, overlay.message.channel, overlay.message.summary, overlay.message.id)}><Plus size={16} /> {w.createTask}</button>}
      </>}
      {overlay.type === "new" && <form onSubmit={submitTask}>
        <label className="form-label" htmlFor="task-title">{w.taskName}</label><input id="task-title" name="title" required maxLength={110} pattern={".*\\S.*"} />
        <label className="form-label" htmlFor="task-detail">{w.taskNote}</label><textarea id="task-detail" name="detail" rows={3} maxLength={700} />
        {scheduleFields()}
        <button className="primary-button dialog-action" type="submit"><Plus size={16} /> {w.addTask}</button>
      </form>}
      {overlay.type === "schedule" && <TaskSchedulePreview tasks={openTasks} allowedAiChannels={allowedLiveAiChannels} initialNow={overlay.openedAt} onApply={applySchedule} />}
      {overlay.type === "task" && <TaskDetail task={overlay.task} liveMessages={livePayload.inbox.messages} done={completed.includes(overlay.task.id)} now={now} onToggle={toggleTask} onApprove={approveTask} showTitle={false} />}
    </Dialog>}
  </div>;
}
