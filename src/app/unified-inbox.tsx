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
  X,
} from "lucide-react";
import type { ChannelId } from "@/lib/connectors/types";
import { useI18n } from "@/lib/i18n/client";
import { fmt, plural } from "@/lib/i18n/format";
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
  onRefresh,
  refreshing = false,
  allowedLiveAiChannels = [],
  onToggleAiChannel,
  onCreateTaskFromMessage,
}: {
  data: InboxData;
  read: string[];
  onRead: (id: string) => void;
  initialAppId?: string | null;
  storageKey?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  allowedLiveAiChannels?: ChannelId[];
  onToggleAiChannel?: (channel: ChannelId) => void;
  onCreateTaskFromMessage?: (message: InboxMessage) => void;
}) {
  const { t } = useI18n();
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
              {t.inbox.title}<span>{messages.length}</span>
            </h2>
            <p>{t.inbox.lead}</p>
          </div>
          <div className="unified-heading-actions">
            {onRefresh && (
              <button type="button" className="unified-demo-toggle" disabled={refreshing} onClick={onRefresh}>
                <RefreshCw size={14} className={refreshing ? "is-spinning" : ""} />
                {refreshing ? t.common.syncing : t.common.refresh}
              </button>
            )}
            {onToggleAiChannel && apps.length > 0 && (
              <button
                type="button"
                className="unified-demo-toggle"
                aria-pressed={showAiPrivacy}
                onClick={() => setShowAiPrivacy(!showAiPrivacy)}
                title={t.inbox.aiPermissionTitle}
              >
                <ShieldCheck size={14} /> {t.inbox.aiPermission}
              </button>
            )}
          </div>
        </header>

        {showAiPrivacy && onToggleAiChannel && apps.length > 0 && (
          <div className="ai-privacy-bar" role="region" aria-label={t.inbox.aiPrivacyLabel}>
            <span>{t.inbox.aiPrivacyHint}</span>
            {apps.map((app) => {
              const enabled = allowedLiveAiChannels.includes(app.id as ChannelId);
              return (
                <button
                  key={app.id}
                  type="button"
                  aria-pressed={enabled}
                  onClick={() => onToggleAiChannel(app.id as ChannelId)}
                >
                  <AppIcon app={app} />
                  {fmt(enabled ? t.inbox.channelOn : t.inbox.channelOff, { name: app.name })}
                </button>
              );
            })}
          </div>
        )}

        <div className="unified-toolbar">
          <div className="unified-tabs" aria-label={t.inbox.statusFilter}>
            {[
              ["all", t.inbox.all, messages.length],
              ["unread", t.common.unread, unread],
              ["read", t.common.read, readCount],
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
              aria-label={t.inbox.searchLabel}
              placeholder={t.common.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label={t.inbox.clearQuery} onClick={() => setQuery("")}>
                <X size={14} />
              </button>
            )}
          </label>
        </div>

        <div className="unified-app-filters" aria-label={t.inbox.appFilter}>
          <SlidersHorizontal size={14} />
          <button aria-pressed={appId === null} onClick={() => switchApp(null)}>
            {t.inbox.allApps}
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
            {t.inbox.sourceFound}
            <button aria-label={t.inbox.hideMatch} onClick={() => setSourceJump(null)}>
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
              allowedLiveAiChannels={allowedLiveAiChannels}
            />
          ) : (
            <>
              <div className="unified-list-heading">
                <span>{query || appId || status !== "all" ? plural(t.inbox.matching, visible.length) : t.inbox.recent}</span>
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
                              {t.common.unread}
                            </span>
                          ) : (
                            <span className="unified-read-status">
                              <Check size={12} />
                              {t.common.read}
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
                  <h3>{t.inbox.loadingTitle}</h3>
                  <p>{t.inbox.loadingBody}</p>
                </div>
              ) : (
                !visible.length && (
                  <div className="unified-empty">
                    <MailOpen size={32} />
                    <h3>{apps.length ? t.inbox.emptyTitle : t.inbox.noAppsTitle}</h3>
                    <p>
                      {query || appId || status !== "all"
                        ? t.inbox.emptyFiltered
                        : apps.length
                          ? t.inbox.emptyConnected
                          : t.inbox.emptyNoApps}
                    </p>
                    {!apps.length && (
                      <Link className="primary-button" href="/connect">
                        {t.inbox.connectApp} <ArrowUpRight size={16} />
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
            {fmt(t.inbox.footer, { unread, read: readCount })}
          </span>
        </footer>
      </section>
      <InboxAssistant
        key={[...allowedLiveAiChannels].sort().join(",")}
        data={data}
        readIds={read}
        storageKey={storageKey}
        onSource={revealSource}
        allowedLiveChannels={allowedLiveAiChannels}
      />
    </div>
  );
}
