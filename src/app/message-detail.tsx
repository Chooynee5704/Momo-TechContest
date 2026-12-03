"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCheck,
  ClipboardList,
  Flag,
  LockKeyhole,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
} from "lucide-react";
import { AppIcon } from "./app-icon";
import type { InboxApp, InboxMessage } from "./inbox-data";
import type { ChannelId } from "@/lib/connectors/types";
import { EmailBody } from "./email-body";
import { EmailDraft } from "./email-draft";

export function MessageDetail({
  message,
  app,
  back,
  onCreateTask,
  allowedLiveAiChannels,
}: {
  message: InboxMessage;
  app: InboxApp;
  back: () => void;
  onCreateTask?: (message: InboxMessage) => void;
  allowedLiveAiChannels: ChannelId[];
}) {
  const layout =
    message.layout ??
    (["gmail", "email", "outlook"].includes(app.id.toLowerCase())
      ? "email"
      : app.id.toLowerCase() === "jira" || app.id.toLowerCase() === "confluence"
        ? "work-item"
        : "chat");

  const turns = message.conversation?.length
    ? message.conversation
    : [{ id: message.id, sender: message.sender, text: message.body, time: message.time }];

  return (
    <article
      className={
        layout === "email"
          ? "native-detail email-detail"
          : layout === "work-item"
            ? "native-detail work-item-detail"
            : `native-detail conversation-detail conversation-${app.id}`
      }
    >
      <div className="native-detail-top">
        <button className="text-button" onClick={back}>
          <ArrowLeft size={16} /> Hộp thư
        </button>
        <div className="native-detail-top-right">
          <span>
            <AppIcon app={app} />
            {app.name}
          </span>
          {message.sourceUrl && (
            <a href={message.sourceUrl} target="_blank" rel="noreferrer" className="source-external-link">
              Mở gốc <ArrowUpRight size={13} />
            </a>
          )}
        </div>
      </div>

      {layout === "email" ? (
        <div className="email-content">
          <div className="email-subject">
            <Mail size={20} />
            <h3>{message.title}</h3>
          </div>
          <div className="email-author">
            <span className="unified-avatar">
              {message.sender
                .split(" ")
                .slice(-2)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)}
            </span>
            <div>
              <strong>{message.sender}</strong>
              <span>Đến: {app.account || "bạn"}</span>
            </div>
            <time>{message.time}</time>
          </div>
          {(message.appId === "gmail" || message.appId === "outlook") && (
            <EmailDraft key={message.id} messageId={message.id} allowedLiveChannels={allowedLiveAiChannels} />
          )}
          <EmailBody
            key={`body:${message.id}`}
            messageId={message.id}
            body={message.body}
            canFetchHtml={message.appId === "gmail" || message.appId === "outlook"}
          />
        </div>
      ) : layout === "work-item" ? (
        <div className="work-item-content">
          <div className="work-item-header">
            <ClipboardList size={20} />
            <div>
              <div className="work-item-badges">
                {message.meta?.issueKey && <span className="work-badge key">{message.meta.issueKey}</span>}
                {message.meta?.spaceKey && <span className="work-badge key">{message.meta.spaceKey}</span>}
                {message.meta?.status && <span className="work-badge status">{message.meta.status}</span>}
                {message.meta?.priority && (
                  <span className="work-badge priority">
                    <Flag size={11} /> {message.meta.priority}
                  </span>
                )}
                {message.meta?.dueDate && (
                  <span className="work-badge due">
                    <CalendarClock size={11} /> Hạn: {message.meta.dueDate}
                  </span>
                )}
              </div>
              <h3>{message.title}</h3>
              <p className="work-item-meta-line">
                {message.meta?.assignee ? `Phụ trách: ${message.meta.assignee} · ` : ""}
                {message.sender} · {message.time}
              </p>
            </div>
          </div>

          <div className="work-item-body">
            <p>{message.body}</p>
          </div>

          {onCreateTask && message.appId === "jira" && (
            <div className="work-item-actions">
              <button type="button" className="primary-button" onClick={() => onCreateTask(message)}>
                <Plus size={15} /> Tạo tác vụ Deadline (một chiều)
              </button>
              <span className="work-item-hint">Life inbox chỉ đọc, không ghi ngược về Jira.</span>
            </div>
          )}

          {!!message.meta?.comments?.length && (
            <section className="work-item-comments" aria-label="Bình luận">
              <h4>
                <MessageSquare size={14} /> Bình luận ({message.meta.comments.length})
              </h4>
              <ul>
                {message.meta.comments.map((c) => (
                  <li key={c.id}>
                    <div>
                      <strong>{c.author}</strong>
                      <time>
                        {new Date(c.createdAt).toLocaleString("vi-VN", {
                          timeZone: "Asia/Ho_Chi_Minh",
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                        })}
                      </time>
                    </div>
                    <p>{c.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="conversation-readonly">
            <LockKeyhole size={13} /> Chế độ chỉ đọc — trạng thái đã đọc được lưu trong Life inbox
          </div>
        </div>
      ) : (
        <>
          <header className="conversation-header">
            <span className="conversation-avatar">
              {message.sender
                .split(" ")
                .slice(-2)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)}
            </span>
            <div>
              <h3>{message.sender}</h3>
              <span>{message.context}</span>
            </div>
            <MessageCircle size={20} />
          </header>
          <div className="conversation-history">
            <span className="conversation-day">Hôm nay</span>
            {turns.map((turn) => (
              <div key={turn.id} className={"conversation-turn" + (turn.outgoing ? " outgoing" : "")}>
                <span className="turn-sender">{turn.sender}</span>
                <p>{turn.text}</p>
                <time>
                  {turn.time}
                  {turn.outgoing && <CheckCheck size={12} />}
                </time>
              </div>
            ))}
          </div>
          <div className="conversation-readonly">
            <LockKeyhole size={13} /> Chỉ xem hội thoại trong Life inbox
          </div>
        </>
      )}
    </article>
  );
}
