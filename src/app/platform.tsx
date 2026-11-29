import { AppIcon } from "./unified-inbox";
import { channels, type Channel } from "./workspace-data";

export function Platform({ channel }: { channel: Channel }) {
  const app = channels[channel];
  return (
    <span aria-hidden="true" className="platform">
      <AppIcon app={{ id: channel, name: app?.label ?? channel, logo: app?.logo }} />
    </span>
  );
}
