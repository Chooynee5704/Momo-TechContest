// Fallback text connectors store when a platform omits a field.
// The stored value stays the same for every user; it is translated when messages are read (see sync.ts).
export const PLACEHOLDERS = {
  noSubject: "Không có tiêu đề",
  unknownSender: "Không rõ người gửi",
  you: "Bạn",
  slackMember: "Thành viên Slack",
  teamsChat: "Trò chuyện Teams",
  jiraInProgress: "Đang xử lý",
  jiraMember: "Thành viên Jira",
  confluencePage: "Trang Confluence",
  confluenceMentioned: "Được nhắc tới",
} as const;

export type PlaceholderKey = keyof typeof PLACEHOLDERS;

const keysByText = new Map(Object.entries(PLACEHOLDERS).map(([key, text]) => [text, key as PlaceholderKey]));

export function localizePlaceholder(value: string, translations: Record<PlaceholderKey, string>) {
  const key = keysByText.get(value as (typeof PLACEHOLDERS)[PlaceholderKey]);
  return key ? translations[key] : value;
}
