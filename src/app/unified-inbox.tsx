"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Inbox,
  MailOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type { ChannelId } from "@/lib/connectors/types";
import { MessageDetail } from "./message-detail";
import { InboxAssistant } from "./inbox-assistant";
import { type InboxData, type InboxMessage } from "./inbox-data";
import { AppIcon } from "./app-icon";
export { AppIcon } from "./app-icon";

export function UnifiedInbox({
  data,
  read,
  onRead,
  initialAppId = null,
  storageKey = "life-inbox-ai-preview",
  sourceMode = "demo",
  onToggleSourceMode,
  onRefresh,
  refreshing = false,
  excludedAiChannels = [],
  onToggleAiChannel,
  onCreateTaskFromMessage,
}: {
  data: InboxData;
  read: string[];
  onRead: (id: string) => void;
  initialAppId?: string | null;
  storageKey?: string;
  sourceMode?: "live" | "demo";
  onToggleSourceMode?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  excludedAiChannels?: ChannelId[];
  onToggleAiChannel?: (channel: ChannelId) => void;
  onCreateTaskFromMessage?: (message: InboxMessage) => void;
}) {
  const [sourceJump, setSourceJump] = useState<{ id: string } | null>(null);
  const [showAiPrivacy, setShowAiPrivacy] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sourceJump || !viewport.current) return;
    const target = document.getElementById("inbox-message-" + sourceJump.id);
    if (target) {
      viewport.current.scrollTo({
        top: viewport.current.scrollTop + target.getBoundingClientRect().top - viewport.current.getBoundingClientRect().top - 12,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }, [sourceJump]);

  function revealSource(id: string) {
    setSelectedId(null);
    setStatus("all");
    setAppId(null);
    setQuery("");
    setSourceJump({ id });
  }

  const [status, setStatus] = useState("all");
  const [appId, setAppId] = useState<string | null>(initialAppId);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function switchApp(nextAppId: string | null) {
    setAppId(nextAppId);
    setSelectedId(null);
    setSourceJump(null);
    if (viewport.current) viewport.current.scrollTop = 0;
  }

  const source = data;
  const apps = source.apps;
  const messages = source.messages.filter((m) => apps.some((a) => a.id === m.appId));
  const isUnread = (m: (typeof messages)[number]) => m.unread === true && !read.includes(m.id);
  const unread = messages.filter(isUnread).length;
  const readCount = messages.length - unread;
  const selected = messages.find((m) => m.id === selectedId);
  const visible = messages.filter(
    (m) =>
      (!appId || m.appId === appId) &&
      (status === "all" || (status === "read" && !isUnread(m)) || (status === "unread" && isUnread(m))) &&
      `${m.sender} ${m.title} ${m.body}`.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")),
  );

  return (
    <div className="inbox-with-ai ai-open split-inbox">
      <section className="unified-inbox" aria-labelledby="unified-title" aria-busy={source.loading || refreshing}>
        <header className="unified-heading">
          <div>
            <h2 id="unified-title">
              Hộp thư hợp nhất<span>{messages.length}</span>
            </h2>
            <p>{sourceMode === "live" ? "Đang hiển thị tin nhắn thật từ các kênh đã kết nối" : "Đang xem dữ liệu mẫu (dự phòng demo)"}</p>
          </div>
          <div className="unified-heading-actions">
            {sourceMode === "live" && onRefresh && (
              <button type="button" className="unified-demo-toggle" disabled={refreshing} onClick={onRefresh}>
                <RefreshCw size={14} className={refreshing ? "is-spinning" : ""} />
                {refreshing ? "Đang đồng bộ" : "Làm mới"}
              </button>
            )}
            {onToggleAiChannel && apps.length > 0 && (
              <button
                type="button"
                className="unified-demo-toggle"
                aria-pressed={showAiPrivacy}
                onClick={() => setShowAiPrivacy(!showAiPrivacy)}
                title="Bật/tắt quyền đọc của Life AI theo từng kênh"
              >
                <ShieldCheck size={14} /> Quyền AI
              </button>
            )}
            {onToggleSourceMode && (
              <button
                type="button"
                className="unified-connect"
                aria-pressed={sourceMode === "demo"}
                onClick={() => {
                  setSelectedId(null);
                  setAppId(null);
                  onToggleSourceMode();
                }}
              >
                <Sparkles size={14} />
                {sourceMode === "live" ? "Xem dữ liệu mẫu" : "Về tin nhắn thật"}
              </button>
            )}
          </div>
        </header>

        {showAiPrivacy && onToggleAiChannel && apps.length > 0 && (
          <div className="ai-privacy-bar" role="region" aria-label="Quyền Life AI theo kênh">
            <span>Cho phép Life AI đọc:</span>
            {apps.map((app) => {
              const excluded = excludedAiChannels.includes(app.id as ChannelId);
              return (
                <button
                  key={app.id}
                  type="button"
                  aria-pressed={!excluded}
                  onClick={() => onToggleAiChannel(app.id as ChannelId)}
                >
                  <AppIcon app={app} />
                  {app.name}: {excluded ? "Tắt" : "Bật"}
                </button>
              );
            })}
          </div>
        )}

        <div className="unified-toolbar">
          <div className="unified-tabs" aria-label="Lọc trạng thái">
            {[
              ["all", "Tất cả", messages.length],
              ["unread", "Chưa đọc", unread],
              ["read", "Đã đọc", readCount],
            ].map(([id, label, count]) => (
              <button key={id} aria-pressed={status === id} onClick={() => setStatus(String(id))}>
                {id === "unread" ? <span className="unified-tab-dot" aria-hidden="true" /> : id === "read" ? <Check size={14} /> : null}
                {label}
                <span>{count}</span>
              </button>
            ))}
          </div>
          <label className="unified-search">
            <Search size={16} />
            <input
              aria-label="Tìm trong hộp thư"
              placeholder="Tìm người gửi, nội dung…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label="Xóa từ khóa" onClick={() => setQuery("")}>
                <X size={14} />
              </button>
            )}
          </label>
        </div>

        <div className="unified-app-filters" aria-label="Lọc ứng dụng">
          <SlidersHorizontal size={14} />
          <button aria-pressed={appId === null} onClick={() => switchApp(null)}>
            Mọi ứng dụng
          </button>
          {apps.map((app) => (
            <button key={app.id} aria-pressed={appId === app.id} onClick={() => switchApp(app.id)}>
              <AppIcon app={app} />
              {app.name}
              <span>{messages.filter((m) => m.appId === app.id).length}</span>
            </button>
          ))}
        </div>

        {source.error && (
          <div className="unified-error" role="alert">
            {source.error}
          </div>
        )}
        {sourceJump && (
          <div className="inbox-match-notice" role="status">
            <Search size={14} />
            Đã tìm thấy tin nhắn liên quan
            <button aria-label="Ẩn đánh dấu tìm kiếm" onClick={() => setSourceJump(null)}>
              <X size={14} />
            </button>
          </div>
        )}

        <div className="inbox-message-viewport" ref={viewport}>
          {selected ? (
            <MessageDetail
              message={selected}
              app={apps.find((a) => a.id === selected.appId)!}
              back={() => setSelectedId(null)}
              onCreateTask={onCreateTaskFromMessage}
            />
          ) : (
            <>
              <div className="unified-list-heading">
                <span>{query || appId || status !== "all" ? `${visible.length} tin nhắn phù hợp` : "Tin nhắn gần đây"}</span>
              </div>
              <ul className="unified-messages">
                {visible.map((m) => {
                  const app = apps.find((a) => a.id === m.appId)!;
                  return (
                    <li key={m.id} id={"inbox-message-" + m.id}>
                      <button
                        className={
                          "unified-message" +
                          (isUnread(m) ? " is-unread" : "") +
                          (sourceJump?.id === m.id ? " ai-message-match" : "")
                        }
                        onClick={() => {
                          setSelectedId(m.id);
                          onRead(m.id);
                        }}
                      >
                        <span className="unified-avatar">
                          {m.sender
                            .split(" ")
                            .slice(-2)
                            .map((w) => w[0])
                            .join("")
                            .slice(0, 2)}
                          {isUnread(m) && <i />}
                        </span>
                        <span className="unified-message-content">
                          <span className="unified-byline">
                            <strong>{m.sender}</strong>
                            <span>
                              <AppIcon app={app} />
                              {app.name}
                            </span>
                          </span>
                          <span className="unified-subject">{m.title}</span>
                          <span className="unified-preview">{m.summary}</span>
                        </span>
                        <span className="unified-trailing">
                          <time>{m.time}</time>
                          {isUnread(m) ? (
                            <span className="unified-read-status unread">
                              <i aria-hidden="true" />
                              Chưa đọc
                            </span>
                          ) : (
                            <span className="unified-read-status">
                              <Check size={12} />
                              Đã đọc
                            </span>
                          )}
                          <ChevronRight size={16} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {source.loading || refreshing ? (
                <div className="unified-empty" role="status">
                  <Inbox size={28} />
                  <h3>Đang tải hộp thư…</h3>
                  <p>Đang đồng bộ tin nhắn từ các kênh đã kết nối.</p>
                </div>
              ) : (
                !visible.length && (
                  <div className="unified-empty">
                    <MailOpen size={32} />
                    <h3>{apps.length ? "Chưa có tin nhắn ở đây" : "Một hộp thư cho mọi kết nối"}</h3>
                    <p>
                      {query || appId || status !== "all"
                        ? "Không có tin nhắn trong bộ lọc này. Thử bộ lọc hoặc từ khóa khác."
                        : apps.length
                          ? "Tin nhắn từ các kênh đã kết nối sẽ xuất hiện tại đây sau khi đồng bộ."
                          : "Kết nối ứng dụng đầu tiên để bắt đầu, hoặc bấm Xem dữ liệu mẫu ở góc trên."}
                    </p>
                    {!apps.length && (
                      <Link className="primary-button" href="/connect">
                        Kết nối ứng dụng <ArrowUpRight size={16} />
                      </Link>
                    )}
                  </div>
                )
              )}
            </>
          )}
        </div>
        <footer className="unified-footer">
          <span>
            {unread} chưa đọc · {readCount} đã đọc
          </span>
        </footer>
      </section>
      <InboxAssistant
        data={data}
        readIds={read}
        storageKey={storageKey}
        onSource={revealSource}
        sourceMode={sourceMode}
        excludedChannels={excludedAiChannels}
      />
    </div>
  );
}
