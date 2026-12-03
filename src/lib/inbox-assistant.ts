import type { InboxData } from "@/app/inbox-data";
import type { ConfluenceCitation } from "@/lib/connectors/types";
import type { ServerDictionary } from "@/lib/i18n/server-dictionaries/vi";

export type AssistantAnswer = {
  answer: string;
  sourceIds: string[];
  confluenceCitations?: ConfluenceCitation[];
  mode: "local" | "ai";
};
export const maxAssistantRequestBytes = 20000;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();

// Questions may be asked in Vietnamese or English whatever the interface language, so both sets always apply.
const stop = new Set([
  "toi", "minh", "ban", "cac", "nhung", "tin", "nhan", "cho", "cua", "nay", "trong", "gi", "ve", "co", "nao", "da", "chua", "doc", "ai", "la", "o", "tren",
  "the", "is", "are", "was", "of", "to", "in", "on", "at", "do", "did", "does", "me", "my", "and", "for", "from", "with", "about",
  "what", "which", "who", "when", "any", "there", "have", "has", "message", "messages", "please", "show", "tell",
]);

export function answerFromInbox(
  question: string,
  data: InboxData,
  text: ServerDictionary["localAnswer"],
  readIds: string[] = [],
  confluenceCitations: ConfluenceCitation[] = [],
): AssistantAnswer {
  const q = normalize(question);
  const unread = /chua doc|unread/.test(q);
  const overview = /tom tat|tong hop|tong quan|hom nay|can lam|summar|overview|today|to-?do/.test(q);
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
    return { answer: text.notFound, sourceIds: [], mode: "local" };
  }

  const parts: string[] = [];
  if (relevant.length) {
    parts.push(`${unread ? text.unreadMatches.replace("{count}", String(relevant.length)) : overview ? text.overview : text.related}:\n\n${relevant.map(m => `${m.sender} · ${data.apps.find(a => a.id === m.appId)?.name ?? m.appId}\n${m.summary}`).join("\n\n")}`);
  }
  if (confluenceCitations.length) {
    parts.push(`${text.confluenceDocs}\n${confluenceCitations.map(c => `• ${c.title}${c.excerpt ? ` — ${c.excerpt}` : ""}`).join("\n")}`);
  }

  return {
    answer: parts.join("\n\n"),
    sourceIds: relevant.map(m => m.id),
    ...(confluenceCitations.length ? { confluenceCitations } : {}),
    mode: "local",
  };
}
