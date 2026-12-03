import { AlertTriangle, ArrowRight, Check, ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { logOut, openWorkspace } from "../account-actions";
import { AppIcon } from "../app-icon";
import { PROVIDER_GROUPS, providers, type ProviderId } from "./providers";

export function ConnectForm({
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
  return (
    <>
      <div className="entry-heading">
        <h1>{hasOpenedWorkspace ? "Kết nối kênh" : "Kết nối hộp thư của bạn"}</h1>
        <p>{hasOpenedWorkspace ? "Chọn kênh để cấp quyền đọc." : "Chọn kênh, cấp quyền đọc rồi vào hộp thư."}</p>
      </div>
      {outcome === "connected" && connected.length > 0 && (
        <p className="connect-status" role="status">
          <Check size={16} /> Đã cấp quyền cho Life inbox.
        </p>
      )}
      {outcome === "cancelled" && (
        <p className="connect-status" role="status">
          Bạn đã hủy cấp quyền. Bạn có thể thử lại bất cứ lúc nào.
        </p>
      )}
      {outcome === "teams_personal_account" && (
        <p className="entry-error connect-status" role="alert">
          <AlertTriangle size={16} /> Tài khoản Microsoft cá nhân không hỗ trợ Teams (Chat.Read). Hãy dùng tài khoản công ty/trường học cho Teams, hoặc kết nối Outlook cho email cá nhân.
        </p>
      )}
      {outcome === "error" && (
        <p className="entry-error connect-status" role="alert">
          Kết nối chưa hoàn tất. Hãy mở lại kênh và thử cấp quyền.
        </p>
      )}

      <div className="connect-groups">
        {PROVIDER_GROUPS.map((group) => {
          const items = visibleProviders.filter((id) => providers[id].group === group.id);
          return (
            <section key={group.id} className="connect-group" aria-label={group.title}>
              <div className="connect-group-head">
                <h2>{group.title}</h2>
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
                            <small>Cần quyền truy cập workspace Jira hoặc Confluence</small>
                          )}
                        </span>
                        {needsReconnect ? (
                          <span className="connect-reconnect">
                            <AlertTriangle size={14} /> Cần kết nối lại
                          </span>
                        ) : isConnected ? (
                          <span className="connect-connected">
                            <Check size={14} /> Đã kết nối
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
          {connected.length || hasOpenedWorkspace ? "Vào hộp thư" : "Bỏ qua, vào hộp thư"}
          <ArrowRight size={17} />
        </button>
      </form>
      <div className="connect-footer">
        <form action={logOut}>
          <button className="text-button" type="submit">
            <LogOut size={14} /> Đăng xuất
          </button>
        </form>
      </div>
    </>
  );
}
