"use client";
import { ArrowLeft, CheckCheck, Mail, MessageCircle, LockKeyhole } from "lucide-react";
import { AppIcon } from "./app-icon";
import type { InboxApp, InboxMessage } from "./inbox-data";
export function MessageDetail({ message, app, back }: { message: InboxMessage; app: InboxApp; back: () => void }) {
  const email = ["gmail", "email", "outlook"].includes(app.id.toLowerCase());
  const turns = message.conversation?.length ? message.conversation : [{ id: message.id, sender: message.sender, text: message.body, time: message.time }];
  return <article className={email ? "native-detail email-detail" : `native-detail conversation-detail conversation-${app.id}`}>
    <div className="native-detail-top"><button className="text-button" onClick={back}><ArrowLeft size={16} /> Hộp thư</button><span><AppIcon app={app} />{app.name}</span></div>
    {email ? <div className="email-content"><div className="email-subject"><Mail size={20} /><h3>{message.title}</h3></div><div className="email-author"><span className="unified-avatar">{message.sender.split(" ").slice(-2).map(w => w[0]).join("").slice(0, 2)}</span><div><strong>{message.sender}</strong><span>Đến: {app.account || "bạn"}</span></div><time>{message.time}</time></div><p className="email-body">{message.body}</p></div> : <><header className="conversation-header"><span className="conversation-avatar">{message.sender.split(" ").slice(-2).map(w => w[0]).join("").slice(0, 2)}</span><div><h3>{message.sender}</h3><span>{message.context}</span></div><MessageCircle size={20} /></header><div className="conversation-history"><span className="conversation-day">Hôm nay</span>{turns.map(turn => <div key={turn.id} className={"conversation-turn" + (turn.outgoing ? " outgoing" : "")}><span className="turn-sender">{turn.sender}</span><p>{turn.text}</p><time>{turn.time}{turn.outgoing && <CheckCheck size={12} />}</time></div>)}</div><div className="conversation-readonly"><LockKeyhole size={13} />Chỉ xem hội thoại trong Life inbox</div></>}
  </article>;
}
