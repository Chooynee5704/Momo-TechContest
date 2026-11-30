import { confluenceConnector } from "./confluence";
import { gmailConnector } from "./gmail";
import { jiraConnector } from "./jira";
import { messengerConnector } from "./messenger";
import { outlookConnector } from "./outlook";
import { slackConnector } from "./slack";
import { teamsConnector } from "./teams";
import { telegramConnector } from "./telegram";
import type { ChannelId, Connector } from "./types";
import { zaloConnector } from "./zalo";

export const connectors: Record<ChannelId, Connector> = {
  gmail: gmailConnector,
  outlook: outlookConnector,
  teams: teamsConnector,
  slack: slackConnector,
  telegram: telegramConnector,
  jira: jiraConnector,
  confluence: confluenceConnector,
  zalo: zaloConnector,
  messenger: messengerConnector,
};

export function getConnector(channel: ChannelId): Connector {
  return connectors[channel];
}
