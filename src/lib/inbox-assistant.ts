import type { InboxData } from "@/app/inbox-data";
import type { ConfluenceCitation } from "@/lib/connectors/types";

export type AssistantAnswer = {
  answer: string;
  sourceIds: string[];
  confluenceCitations?: ConfluenceCitation[];
  mode: "local" | "ai";
};
export const maxAssistantRequestBytes = 20000;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();

export function answerFromInbox(
  question: string,
  data: InboxData,
  readIds: string[] = [],
  confluenceCitations: ConfluenceCitation[] = [],
): AssistantAnswer {
  const q = normalize(question);
  const unread = /chua doc/.test(q);
  const overview = /tom tat|tong hop|tong quan|hom nay|can lam/.test(q);
  const stop = new Set(["toi", "minh", "ban", "cac", "nhung", "tin", "nhan", "cho", "cua", "nay", "trong", "gi", "ve", "co", "nao", "da", "chua", "doc", "ai", "la", "o", "tren"]);
  const tokens = q.split(/[^a-z0-9]+/).filter(t => t.length > 1 && !stop.has(t));
  const ranked = data.messages.map(m => {
    const app = data.apps.find(a => a.id === m.appId);
    const content = normalize([m.sender, m.title, m.body, app?.name, ...(m.conversation ?? []).map(t => t.text)].join(" "));
    return { message: m, score: tokens.reduce((score, token) => score + (content.includes(token) ? 1 : 0), 0) };
  }).filter(item => !unread || item.message.unread && !readIds.includes(item.message.id)).sort((a, b) => b.score - a.score);
  const namedPeople = data.messages.filter(m => normalize(m.sender).split(" ").some(word => word.length > 2 && tokens.includes(word))).map(m => m.sender);
  const namedApps = data.apps.filter(app => q.includes(normalize(app.name))).map(app => app.id);
  const relevant = ranked.filter(item => (!namedPeople.length || namedPeople.includes(item.message.sender)) && (!namedApps.length || namedApps.includes(item.message.appId)) && (overview || unread || item.score > 0)).slice(0, 5).map(item => item.message);

  if (!relevant.length && !confluenceCitations.length) {
    return { answer: "Mình chưa tìm thấy thông tin phù hợp trong hộp thư. Bạn thử hỏi tên người gửi, ứng dụng hoặc một từ khóa cụ thể nhé.", sourceIds: [], mode: "local" };
  }

  const parts: string[] = [];
  if (relevant.length) {
    parts.push(`${unread ? `Có ${relevant.length} cuộc trao đổi chưa đọc phù hợp` : overview ? "Đây là những nội dung đáng chú ý trong hộp thư" : "Mình tìm thấy các nội dung liên quan"}:\n\n${relevant.map(m => `${m.sender} · ${data.apps.find(a => a.id === m.appId)?.name ?? m.appId}\n${m.summary}`).join("\n\n")}`);
  }
  if (confluenceCitations.length) {
    parts.push(`Tài liệu Confluence liên quan:\n${confluenceCitations.map(c => `• ${c.title}${c.excerpt ? ` — ${c.excerpt}` : ""}`).join("\n")}`);
  }

  return {
    answer: parts.join("\n\n"),
    sourceIds: relevant.map(m => m.id),
    ...(confluenceCitations.length ? { confluenceCitations } : {}),
    mode: "local",
  };
}
