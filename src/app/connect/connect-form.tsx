import { ArrowRight, Check, ChevronRight, LogOut } from "lucide-react";
import { logOut, openWorkspace, startProvider } from "../account-actions";
import { Platform } from "../platform";
import { channels } from "../workspace-data";
import { providerIds, providers, type ProviderId } from "./providers";

export function ConnectForm({ connected, hasDemoSelection, outcome }: {
  connected: ProviderId[];
  hasDemoSelection: boolean;
  outcome?: "connected" | "cancelled" | "error";
}) {
  return <>
    <div className="entry-heading">
      <h1>Kết nối kênh</h1>
      <p>Mở từng kênh để đăng nhập và cấp quyền trên trang của nền tảng.</p>
    </div>
    {outcome === "connected" && connected.length > 0 && <p className="connect-status" role="status"><Check size={16} /> Đã cấp quyền cho Life inbox.</p>}
    {outcome === "cancelled" && <p className="connect-status" role="status">Bạn đã hủy cấp quyền. Bạn có thể thử lại bất cứ lúc nào.</p>}
    {outcome === "error" && <p className="entry-error connect-status" role="alert">Kết nối chưa hoàn tất. Hãy mở lại kênh và thử cấp quyền.</p>}
    <div className="connect-channels" aria-label="Kênh tin nhắn">
      {providerIds.map((id) => {
        const provider = providers[id];
        const isConnected = connected.includes(id);
        return <form action={startProvider.bind(null, id)} key={id}>
          <button type="submit" className="connect-channel">
            <Platform channel={provider.channel} />
            <span className="connect-channel-text"><strong>{channels[provider.channel].label}</strong><small>{provider.details}</small></span>
            {isConnected ? <span className="connect-connected"><Check size={14} /> Đã cấp quyền</span> : <ChevronRight className="connect-chevron" size={19} aria-hidden="true" />}
          </button>
        </form>;
      })}
    </div>
    <form action={openWorkspace} className="connect-workspace">
      <button type="submit" className="primary-button entry-submit">{connected.length || hasDemoSelection ? "Vào hộp thư" : "Bỏ qua, xem hộp thư mẫu"}<ArrowRight size={17} /></button>
    </form>
    <div className="connect-footer">
      <form action={logOut}><button className="text-button" type="submit"><LogOut size={14} /> Đăng xuất</button></form>
    </div>
  </>;
}
