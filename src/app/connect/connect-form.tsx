import { AlertTriangle, ArrowRight, Check, ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { logOut, openWorkspace } from "../account-actions";
import { AppIcon } from "../app-icon";
import { PROVIDER_GROUPS, providers, type ProviderId } from "./providers";

export async function ConnectForm({
  connected,
  visibleProviders,
  reconnectNeeded = [],
  unavailable,
  hasOpenedWorkspace,
  outcome,
}: {
  connected: ProviderId[];
  visibleProviders: ProviderId[];
  reconnectNeeded?: ProviderId[];
  unavailable: Partial<Record<ProviderId, string>>;
  hasOpenedWorkspace: boolean;
  outcome?: "connected" | "cancelled" | "error" | "teams_personal_account";
}) {
  const { connect: t, common, providerGroups } = await getDictionary();
  return (
    <>
      <div className="entry-heading">
        <h1>{hasOpenedWorkspace ? t.title : t.firstTitle}</h1>
        <p>{hasOpenedWorkspace ? t.lead : t.firstLead}</p>
      </div>
      {outcome === "connected" && connected.length > 0 && (
        <p className="connect-status" role="status">
          <Check size={16} /> {t.granted}
        </p>
      )}
      {outcome === "cancelled" && (
        <p className="connect-status" role="status">
          {t.cancelled}
        </p>
      )}
      {outcome === "teams_personal_account" && (
        <p className="entry-error connect-status" role="alert">
          <AlertTriangle size={16} /> {t.teamsPersonalAccount}
        </p>
      )}
      {outcome === "error" && (
        <p className="entry-error connect-status" role="alert">
          {t.failed}
        </p>
      )}

      <div className="connect-groups">
        {PROVIDER_GROUPS.map((group) => {
          const items = visibleProviders.filter((id) => providers[id].group === group);
          return (
            <section key={group} className="connect-group" aria-label={providerGroups[group].title}>
              <div className="connect-group-head">
                <h2>{providerGroups[group].title}</h2>
              </div>
              <div className="connect-channels">
                {items.map((id) => {
                  const provider = providers[id];
                  const isConnected = connected.includes(id);
                  const needsReconnect = reconnectNeeded.includes(id);
                  const content = (
                    <>
                        <span className="platform">
                          <AppIcon app={{ id: provider.channels[0], name: provider.label, logo: provider.logo }} />
                        </span>
                        <span className="connect-channel-text">
                          <strong>{provider.label}</strong>
                          {id === "atlassian" && !isConnected && !unavailable[id] && (
                            <small>{t.atlassianNeedsWorkspace}</small>
                          )}
                        </span>
                        {needsReconnect ? (
                          <span className="connect-reconnect">
                            <AlertTriangle size={14} /> {common.needsReconnect}
                          </span>
                        ) : isConnected ? (
                          <span className="connect-connected">
                            <Check size={14} /> {common.connected}
                          </span>
                        ) : unavailable[id] ? (
                          <span className="connect-unavailable">{unavailable[id]}</span>
                        ) : (
                          <ChevronRight className="connect-chevron" size={19} aria-hidden="true" />
                        )}
                    </>
                  );
                  return id === "atlassian" ? (
                    <Link href="/connect/atlassian" className="connect-channel" key={id}>
                      {content}
                    </Link>
                  ) : unavailable[id] ? (
                    <Link href={`/connect/${id}`} className="connect-channel" key={id}>
                      {content}
                    </Link>
                  ) : (
                    <a href={`/api/oauth/${id}/start`} className="connect-channel" key={id}>
                      {content}
                    </a>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <form action={openWorkspace} className="connect-workspace">
        <button type="submit" className="primary-button entry-submit">
          {connected.length || hasOpenedWorkspace ? t.enterInbox : t.skipToInbox}
          <ArrowRight size={17} />
        </button>
      </form>
      <div className="connect-footer">
        <form action={logOut}>
          <button className="text-button" type="submit">
            <LogOut size={14} /> {common.logOut}
          </button>
        </form>
      </div>
    </>
  );
}
