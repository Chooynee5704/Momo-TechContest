import { confluenceConnector } from "./confluence";
import { gmailConnector } from "./gmail";
import { jiraConnector } from "./jira";
import { outlookConnector } from "./outlook";
import { slackConnector } from "./slack";
import { teamsConnector } from "./teams";
import type { ChannelId, Connector } from "./types";

export const connectors: Partial<Record<ChannelId, Connector>> = {
  gmail: gmailConnector,
  outlook: outlookConnector,
  teams: teamsConnector,
  slack: slackConnector,
  jira: jiraConnector,
  confluence: confluenceConnector,
};
