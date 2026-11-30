import Image from "next/image";
import type { InboxApp } from "./inbox-data";
const appLogos: Record<string, string> = {
  gmail: "/brands/gmail.svg", email: "/brands/gmail.svg", slack: "/brands/slack.svg",
  telegram: "/brands/telegram.svg", teams: "/brands/teams.svg", zalo: "/brands/zalo.png",
  messenger: "/brands/messenger.png", discord: "/brands/discord.svg",
  outlook: "/brands/outlook.svg", whatsapp: "/brands/whatsapp.svg",
  jira: "/brands/jira.svg", "jira cloud": "/brands/jira.svg",
  confluence: "/brands/confluence.svg", "confluence cloud": "/brands/confluence.svg",
  atlassian: "/brands/jira.svg",
};
export function AppIcon({ app }: { app: InboxApp }) {
  const logo = app.logo ?? appLogos[app.id.toLowerCase()] ?? appLogos[app.name.toLowerCase()];
  return <span className="unified-app-icon" aria-hidden="true">{logo ? <Image src={logo} alt="" width={18} height={18} unoptimized /> : <span>{app.name.slice(0, 1)}</span>}</span>;
}
