"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ArrowLeft, Inbox, RefreshCw, Search, ChevronRight, Mail, Plug, X } from "lucide-react";
import { channels, type Channel, type Message } from "./workspace-data";
import type { AppFeed } from "@/lib/app-messages";
import type { InboxData } from "./inbox-data";
import type { ChannelId } from "@/lib/connectors/types";
import { EmailBody } from "./email-body";
import { EmailDraft } from "./email-draft";
import { Platform } from "./platform";
type LiveMessage = Message & { unread?: boolean };
const ids = { Teams: "teams", Email: "gmail", Slack: "slack", Jira: "atlassian", Outlook: "outlook" };
export function MessageAnalytics({ allowedLiveAiChannels, visibleChannels, onMessages, onInboxData }: { allowedLiveAiChannels: ChannelId[]; visibleChannels: Channel[]; onMessages?: (messages: Message[]) => void; onInboxData?: (data: InboxData) => void }) {
  const [feeds, setFeeds] = useState<AppFeed[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState<Channel | null>(null);
  const [selected, setSelected] = useState<LiveMessage | null>(null);
  const [query, setQuery] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  async function refresh() {

    try {
      const response = await fetch("/api/messages", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data: { feeds: AppFeed[] } = await response.json();
      const feeds = data.feeds.filter(feed => visibleChannels.includes(feed.channel));
      const connectedFeeds = feeds.filter(f => f.status === "connected");
      onInboxData?.({
        apps: connectedFeeds.map(f => ({ id: f.channel, name: channels[f.channel]?.label ?? f.channel, logo: channels[f.channel]?.logo })),
        messages: connectedFeeds.flatMap(f => f.messages.map(m => ({ ...m, appId: f.channel }))),
        loading: false,
        error: feeds.some(f => f.status === "error") ? "Một số ứng dụng chưa đồng bộ được. Kiểm tra kết nối tại trang Thống kê." : "",
      });
      setError(""); setFeeds(feeds); onMessages?.(feeds.flatMap(f => f.messages)); setSelected(null);
    } catch { setError("Không tải được tin nhắn. Vui lòng thử lại."); onInboxData?.({ apps: [], messages: [], loading: false, error: "Không tải được tin nhắn. Vui lòng thử lại." }); }
    finally { setLoading(false); }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void Promise.resolve().then(refresh); }, []);
  const total = feeds.reduce((n, f) => n + f.messages.length, 0);
  const unread = feeds.flatMap(f => f.messages).filter(m => (m as LiveMessage).unread).length;
  const connected = feeds.filter(f => f.status === "connected").length;
  const feed = feeds.find(f => f.channel === active);
  const visible = (feed?.messages ?? []).filter(m => (!onlyUnread || (m as LiveMessage).unread) && `${m.sender} ${m.title} ${m.body}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")));
  function open(channel: Channel) { setActive(channel); setSelected(null); setQuery(""); setOnlyUnread(false); }
  return <section className="message-observatory" aria-labelledby="analytics-title" aria-busy={loading}>
    <div className="analytics-heading"><div><h2 id="analytics-title">Nhịp tin nhắn</h2><p>Mọi cuộc trò chuyện. Một góc nhìn.</p></div><button className="analytics-refresh" disabled={loading} onClick={() => { setLoading(true); void refresh(); }}><RefreshCw size={15} className={loading ? "is-spinning" : ""} />{loading ? "Đang đồng bộ" : "Làm mới"}</button></div>
    {error && <div className="feed-error" role="alert">{error}</div>}
    <div className="analytics-overview"><div className="analytics-total"><span>Tin nhắn đã tải</span><strong>{loading && !feeds.length ? "—" : total.toLocaleString("vi-VN")}</strong><small>Từ các tài khoản đã kết nối</small></div><div className="analytics-distribution"><div className="distribution-label"><span>Phân bổ theo ứng dụng</span><span>{connected} / {visibleChannels.length} đã kết nối</span></div><div className="distribution-track">{feeds.filter(f => f.messages.length).map(f => <span key={f.channel} className={"segment segment-" + f.channel} style={{ flex: f.messages.length }} title={`${channels[f.channel].label}: ${f.messages.length}`} />)}</div><div className="distribution-legend">{visibleChannels.map(c => <span key={c}><i className={"segment-" + c} />{channels[c].label}</span>)}</div><p><Mail size={14} /> {unread} mục chưa đọc trong dữ liệu đã tải</p></div></div>
    <div className="app-stat-grid">{visibleChannels.map(channel => {
      const app = feeds.find(f => f.channel === channel);
      const count = app?.messages.length ?? 0;
      const live = app?.status === "connected";
      return <button key={channel} className="app-stat" aria-pressed={active === channel} onClick={() => open(channel)}><div className="app-stat-top"><Platform channel={channel} /><span className={live ? "connection-status live" : "connection-status"}>{loading ? "Đang tải" : live ? "Đã kết nối" : app?.status === "error" ? "Cần kiểm tra" : "Chưa kết nối"}</span></div><h3>{channels[channel].label}</h3><div className="app-stat-count"><strong>{loading && !app ? "—" : live ? count : "—"}</strong><span>tin nhắn</span></div><div className="app-stat-bottom"><span>{live ? "Xem chi tiết" : "Chi tiết kết nối"}</span><ArrowUpRight size={17} /></div></button>;
    })}</div>
    {active && <div className="app-detail"><div className="app-detail-heading"><div><Platform channel={active} /><h3>{channels[active].label}</h3><span>{feed?.messages.length ?? 0} tin nhắn</span></div><button className="icon-button" aria-label="Đóng chi tiết ứng dụng" onClick={() => setActive(null)}><X size={18} /></button></div>
      <p className="feed-note">{feed?.note ?? "Đang tải dữ liệu…"}</p>
      {feed?.status === "connected" ? <><div className="app-inbox-tools"><label><Search size={16} /><input aria-label="Tìm tin nhắn trong ứng dụng" placeholder="Tìm người gửi, nội dung…" value={query} onChange={e => setQuery(e.target.value)} /></label>{(active === "Email" || active === "Outlook") && <button aria-pressed={onlyUnread} onClick={() => setOnlyUnread(!onlyUnread)}>Chưa đọc</button>}</div><div className={"app-inbox-layout" + (selected ? " has-selection" : "")}><div className="app-message-list">{visible.map(m => <button key={m.id} className={selected?.id === m.id ? "app-message active" : "app-message"} onClick={() => setSelected(m)}><span className="sender-avatar">{m.sender.slice(0, 1).toUpperCase()}</span><span><strong>{m.sender}</strong><b>{m.title}</b><small>{m.summary}</small><time>{m.time}</time></span><ChevronRight size={15} /></button>)}{!visible.length && <div className="feed-empty"><Inbox size={28} /><h4>{query || onlyUnread ? "Không tìm thấy tin nhắn" : "Hộp thư đang trống"}</h4><p>{query || onlyUnread ? "Thử từ khóa hoặc bộ lọc khác." : "Các tin nhắn mới sẽ xuất hiện sau khi làm mới."}</p></div>}</div><article className="app-reader" aria-live="polite">{selected ? <><button className="text-button reader-back" onClick={() => setSelected(null)}><ArrowLeft size={15} /> Danh sách tin nhắn</button><span className="reader-context">{selected.context}</span><h3>{selected.title}</h3><div className="reader-byline"><strong>{selected.sender}</strong><time>{selected.time}</time></div>{selected.channel === "Email" || selected.channel === "Outlook" ? <EmailBody key={`stats:${selected.id}`} messageId={selected.id} body={selected.body} canFetchHtml /> : <p>{selected.body}</p>}{(selected.channel === "Email" || selected.channel === "Outlook") && <EmailDraft key={selected.id} messageId={selected.id} allowedLiveChannels={allowedLiveAiChannels} />}</> : <div className="feed-empty"><Mail size={30} /><h4>Chọn một tin nhắn</h4><p>Nội dung đầy đủ sẽ xuất hiện tại đây.</p></div>}</article></div></> : <div className="feed-empty"><Plug size={28} /><h4>{feed?.status === "error" ? "Kết nối cần được kiểm tra" : "Kết nối để bắt đầu"}</h4><p>Tin nhắn chỉ hiển thị sau khi bạn cấp quyền cho ứng dụng.</p><Link href={`/connect/${ids[active]}`} className="primary-button">{feed?.status === "error" ? "Kết nối lại" : "Kết nối"} {channels[active].label}<ArrowUpRight size={16} /></Link></div>}
    </div>}
    <p className="analytics-footnote">Thống kê dựa trên tin nhắn đã tải, không phải toàn bộ lịch sử. Nội dung được lấy từ tài khoản bạn cấp quyền.</p>
  </section>;
}
