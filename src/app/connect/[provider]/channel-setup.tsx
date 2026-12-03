"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import type { ProviderId } from "../providers";

export function ChannelSetup({ providerId, connected }: { providerId: ProviderId; connected: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!connected) return null;

  async function disconnect() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/connect/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setError(t.provider.disconnectFailed);
    } finally {
      setBusy(false);
    }
  }

  return <div className="channel-setup-box">
    {error && <p className="entry-error" role="alert">{error}</p>}
    <button type="button" className="danger-outline-button" disabled={busy} onClick={disconnect}>
      <Trash2 size={15} aria-hidden="true" /> {t.provider.disconnect}
    </button>
  </div>;
}
