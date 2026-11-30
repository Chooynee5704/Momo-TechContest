import { AppIcon } from "./app-icon";
import { channels, type Channel } from "./workspace-data";

export function Platform({ channel, appId }: { channel: Channel; appId?: string }) {
  const id = appId || channel;
  const app = !appId ? channels[channel] : undefined;
  return (
    <span aria-hidden="true" className="platform">
      <AppIcon app={{ id, name: app?.label ?? id, logo: app?.logo }} />
    </span>
  );
}
