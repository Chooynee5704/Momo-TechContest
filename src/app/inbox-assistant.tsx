"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowUpRight, History, LoaderCircle, MessageSquare, Plus, Send, Sparkles, X } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { streamLines } from "@/lib/stream-lines";
import type { InboxStreamEvent } from "@/lib/gemini-inbox-stream";
import type { InboxData } from "./inbox-data";
import type { AssistantAnswer } from "@/lib/inbox-assistant";
import { maxAssistantRequestBytes } from "@/lib/inbox-assistant";
import type { ChannelId, ConfluenceCitation } from "@/lib/connectors/types";
import { AppIcon } from "./app-icon";

function createId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join("-");
}

type Turn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  sourceIds?: string[];
  confluenceCitations?: ConfluenceCitation[];
  mode?: string;
};
type Session = { id: string; title: string; updatedAt: number; turns: Turn[] };
type Sessions = { activeId: string | null; items: Session[] };
const empty = '{"activeId":null,"items":[]}';

const markdownPlugins = [remarkGfm];

function AnswerMarkdown({ text }: { text: string }) {
  return <div className="ai-markdown"><Markdown remarkPlugins={markdownPlugins} skipHtml disallowedElements={["img"]}>{text}</Markdown></div>;
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("life-ai-session", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("life-ai-session", listener);
  };
}
function snapshot(key: string) {
  try {
    return localStorage.getItem(key) ?? empty;
  } catch {
    return empty;
  }
}
function decode(value: string): Sessions {
  try {
    const parsed = JSON.parse(value);
    if (
      Array.isArray(parsed.items) &&
      parsed.items.every((s: Session) => typeof s.id === "string" && typeof s.title === "string" && Array.isArray(s.turns))
    ) {
      return parsed;
    }
  } catch {}
  return { activeId: null, items: [] };
}

export function InboxAssistant({
  data,
  readIds,
  onSource,
  storageKey,
  allowedLiveChannels = [],
}: {
  data: InboxData;
  readIds: string[];
  onSource: (id: string) => void;
  storageKey: string;
  allowedLiveChannels?: ChannelId[];
}) {
  const sessionKey = storageKey + ":live:" + [...allowedLiveChannels].sort().join(",");
  const saved = useSyncExternalStore(subscribe, () => snapshot(sessionKey), () => empty);
  const sessions = decode(saved);
  const session = sessions.items.find((s) => s.id === sessions.activeId);
  const turns = session?.turns ?? [];
  const [showHistory, setShowHistory] = useState(false);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [retryQuestion, setRetryQuestion] = useState("");
  const history = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const log = history.current;
    if (log && followLatest.current) log.scrollTop = session?.turns.length ? log.scrollHeight : 0;
  }, [saved, pending, draft, error, session?.turns.length]);

  function update(change: (value: Sessions) => Sessions) {
    try {
      localStorage.setItem(sessionKey, JSON.stringify(change(decode(snapshot(sessionKey)))));
      window.dispatchEvent(new Event("life-ai-session"));
      return true;
    } catch {
      setError("Không lưu được phiên chat trên trình duyệt. Hãy giải phóng dung lượng rồi thử lại.");
      return false;
    }
  }

  function newSession() {
    if (pending) return;
    const id = createId();
    update((value) => ({
      activeId: id,
      items: [{ id, title: "Cuộc trò chuyện mới", updatedAt: Date.now(), turns: [] }, ...value.items].slice(0, 30),
    }));
    followLatest.current = true;
    setDraft("");
    setError("");
    setQuestion("");
    setShowHistory(false);
  }

  async function ask(text: string, retry = false) {
    if (!text.trim() || request.current) return;
    const id = session?.id ?? createId();
    const lastTurn = turns.at(-1);
    const isDuplicateAfterError =
      !retry &&
      Boolean(error) &&
      lastTurn?.role === "user" &&
      lastTurn.text.trim() === text.trim();
    const effectiveRetry = retry || isDuplicateAfterError;
    const prior = effectiveRetry ? turns.slice(0, -1) : turns;
    const nextTurns: Turn[] = effectiveRetry ? turns : [...turns, { id: createId(), role: "user", text }];
    if (
      !update((value) => ({
        activeId: id,
        items: [
          {
            id,
            title: session && session.turns.length ? session.title : text.slice(0, 65),
            updatedAt: Date.now(),
            turns: nextTurns,
          },
          ...value.items.filter((s) => s.id !== id),
        ].slice(0, 30),
      }))
    ) {
      return;
    }
    followLatest.current = true;
    setQuestion("");
    setDraft("");
    setError("");
    setPending(true);
    setRetryQuestion(text);
    setShowHistory(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      const requestHistory = prior.slice(-12)
        .map((turn) => ({ role: turn.role, text: turn.text.slice(0, 8000) }));
      const payload = { question: text, readIds: readIds.slice(0, 500), allowedLiveChannels, history: requestHistory };
      const encoder = new TextEncoder();
      let body = JSON.stringify(payload);
      while (requestHistory.length && encoder.encode(body).length > maxAssistantRequestBytes) {
        requestHistory.shift();
        body = JSON.stringify(payload);
      }
      const response = await fetch("/api/inbox-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: controller.signal,
      });
      let result: AssistantAnswer & { error?: string };
      if (response.ok && response.body && response.headers.get("Content-Type")?.startsWith("application/x-ndjson")) {
        let answer = "";
        let done: Extract<InboxStreamEvent, { type: "done" }> | undefined;
        for await (const line of streamLines(response.body)) {
          if (!line) continue;
          const event = JSON.parse(line) as InboxStreamEvent;
          if (event.type === "delta") {
            answer += event.text;
            setDraft(answer);
          } else if (event.type === "done") {
            done = event;
            break;
          } else {
            throw new Error(event.message);
          }
        }
        if (!done) throw new Error("Phản hồi bị gián đoạn. Bạn thử gửi lại câu hỏi nhé.");
        result = {
          answer,
          sourceIds: done.sourceIds,
          ...(done.confluenceCitations?.length ? { confluenceCitations: done.confluenceCitations } : {}),
          mode: "ai",
        };
      } else {
        result = await response.json();
        if (!response.ok) throw new Error(result.error || "Không thể kết nối trợ lý.");
      }
      if (controller.signal.aborted) return;
      const stored = update((value) => ({
        ...value,
        items: value.items.map((s) =>
          s.id === id
            ? {
                ...s,
                updatedAt: Date.now(),
                turns: [
                  ...s.turns,
                  {
                    id: createId(),
                    role: "assistant",
                    text: result.answer,
                    sourceIds: result.sourceIds,
                    confluenceCitations: result.confluenceCitations,
                    mode: result.mode,
                  },
                ],
              }
            : s,
        ),
      }));
      if (stored) {
        setDraft("");
        if (result.sourceIds[0]) onSource(result.sourceIds[0]);
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Không thể kết nối. Vui lòng thử lại.");
    } finally {
      request.current = null;
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(question.trim());
  }

  const activeAppsCount = data.apps.filter((app) => allowedLiveChannels.includes(app.id as ChannelId)).length;

  return (
    <aside className="inbox-ai" aria-labelledby="inbox-ai-title">
      <header className="inbox-ai-header">
        <span className="inbox-ai-mark">
          <Sparkles size={20} />
        </span>
        <div>
          <h2 id="inbox-ai-title">Life AI</h2>
          <p>Trợ lý cho hộp thư và tác vụ</p>
        </div>
      </header>
      <div className="ai-session-toolbar">
        <button disabled={pending} aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>
          <History size={15} />
          Lịch sử<span>{sessions.items.length}</span>
        </button>
        <button disabled={pending} onClick={newSession}>
          <Plus size={16} />
          Chat mới
        </button>
      </div>
      {showHistory && (
        <div className="ai-session-history">
          <div>
            <strong>Lịch sử trò chuyện</strong>
            <button aria-label="Đóng lịch sử" className="icon-button" onClick={() => setShowHistory(false)}>
              <X size={16} />
            </button>
          </div>
          {!sessions.items.length && <p>Chưa có phiên chat nào. Bắt đầu bằng một câu hỏi bên dưới.</p>}
          {sessions.items.map((s) => (
            <button
              key={s.id}
              disabled={pending}
              aria-current={s.id === sessions.activeId ? "true" : undefined}
              onClick={() => {
                update((value) => ({ ...value, activeId: s.id }));
                followLatest.current = true;
                setDraft("");
                setShowHistory(false);
                setQuestion("");
                setError("");
              }}
            >
              <MessageSquare size={16} />
              <span>
                <strong>{s.title}</strong>
                <small>
                  {s.turns.length} tin nhắn · {new Date(s.updatedAt).toLocaleDateString("vi-VN")}
                </small>
              </span>
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      )}
      <div className="inbox-ai-history" ref={history} role="log" aria-label="Hội thoại với Life AI" aria-live="polite"
        onScroll={({ currentTarget: log }) => { followLatest.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48; }}>
        {!turns.length && (
          <div className="inbox-ai-welcome">
            <span className="ai-welcome-symbol">
              <Sparkles size={34} />
            </span>
            <h3>
              Mọi tin nhắn.
              <br />
              Một câu trả lời.
            </h3>
            <p>
              Tìm lại thông tin, tra cứu tài liệu Confluence, xem tác vụ Jira và biết điều gì cần chú ý. Tin nhắn liên quan sẽ được mở ngay bên cạnh.
            </p>
            <div className="ai-suggestions">
              {[
                "Tóm tắt hộp thư hôm nay",
                "Linh hẹn mình lúc mấy giờ?",
                "Có những việc nào cần làm?",
              ].map((text) => (
                <button key={text} disabled={pending} onClick={() => void ask(text)}>
                  {text}
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn) => (
          <div key={turn.id} className={"ai-turn ai-turn-" + turn.role}>
            {turn.role === "assistant" && (
              <strong>
                <Sparkles size={13} />
                Life AI
              </strong>
            )}
            {turn.role === "assistant" && turn.mode === "ai" ? <AnswerMarkdown text={turn.text} /> : <p>{turn.text}</p>}
            {!!turn.sourceIds?.length && (
              <div className="ai-sources">
                <span>Tin nhắn liên quan</span>
                {turn.sourceIds.map((id) => {
                  const message = data.messages.find((m) => m.id === id);
                  const app = data.apps.find((a) => a.id === message?.appId);
                  return message && app ? (
                    <button key={id} onClick={() => onSource(id)}>
                      <AppIcon app={app} />
                      <span>
                        {message.sender}
                        <small>{message.title}</small>
                      </span>
                      <ArrowUpRight size={14} />
                    </button>
                  ) : null;
                })}
              </div>
            )}
            {!!turn.confluenceCitations?.length && (
              <div className="ai-sources ai-confluence-sources">
                <span>Tài liệu Confluence liên quan</span>
                {turn.confluenceCitations.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="ai-confluence-card"
                  >
                    <AppIcon app={{ id: "confluence", name: "Confluence Cloud", logo: "/brands/confluence.svg" }} />
                    <span>
                      <strong>{doc.title}</strong>
                      <small>{[doc.space, doc.excerpt].filter(Boolean).join(" · ")}</small>
                    </span>
                    <ArrowUpRight size={14} />
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
        {draft && (
          <div className="ai-turn ai-turn-assistant" aria-live="off" aria-busy={pending}>
            <strong><Sparkles size={13} />Life AI</strong>
            <AnswerMarkdown text={draft} />
          </div>
        )}
        {pending && !draft && (
          <div className="ai-pending" role="status">
            <LoaderCircle size={16} className="is-spinning" />
            Đang tìm trong hộp thư…
          </div>
        )}
        {error && (
          <div className="ai-error" role="alert">
            <p>{error}</p>
            <button onClick={() => void ask(retryQuestion, true)}>Thử lại</button>
          </div>
        )}
      </div>
      <form className="ai-composer" onSubmit={submit}>
        <label htmlFor="ai-question" className="sr-only">
          Hỏi về tin nhắn
        </label>
        <textarea
          id="ai-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Hỏi Life AI về tin nhắn hoặc tác vụ…"
          maxLength={1500}
          rows={3}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void ask(question.trim());
            }
          }}
        />
        <button type="submit" aria-label="Gửi câu hỏi" disabled={pending || !question.trim()}>
          <Send size={18} />
        </button>
      </form>
      <p className="ai-scope">
        {data.messages.length} tin nhắn · {activeAppsCount} nguồn AI
        {data.apps.length > activeAppsCount ? ` (${data.apps.length - activeAppsCount} kênh đang tắt AI)` : ""}
        <span>Enter để gửi · Shift + Enter xuống dòng</span>
      </p>
    </aside>
  );
}
