"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Copy, LoaderCircle, Sparkles } from "lucide-react";
import type { ChannelId } from "@/lib/connectors/types";

export function EmailDraft({ messageId, allowedLiveChannels }: { messageId: string; allowedLiveChannels: ChannelId[] }) {
  const draftId = useId();
  const request = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => () => request.current?.abort(), []);

  async function generate() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    setCopied(false);
    try {
      const response = await fetch("/api/messages/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, allowedLiveChannels }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || typeof result.draft !== "string") throw new Error(result.error || "Không tạo được bản nháp.");
      if (!controller.signal.aborted) setDraft(result.draft);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Không tạo được bản nháp.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  async function copy() {
    if (!draft?.trim()) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setError("");
    } catch {
      setError("Bạn có thể chọn và sao chép nội dung trong ô bản nháp.");
    }
  }

  return <section className="email-draft" aria-label="Soạn bản nháp trả lời" aria-busy={pending}>
    {draft === null && <button type="button" className="primary-button" onClick={generate} disabled={pending}>
      {pending ? <LoaderCircle size={16} className="is-spinning" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
      {pending ? "Đang soạn nháp…" : "Soạn nháp với AI"}
    </button>}
    {pending && <span role="status" className="form-hint">Life AI đang đọc email để soạn câu trả lời.</span>}
    {draft !== null && <>
      <label className="form-label" htmlFor={draftId}>Bản nháp trả lời</label>
      <textarea id={draftId} rows={6} value={draft} onChange={event => { setDraft(event.target.value); setCopied(false); }} />
      <div className="email-draft-actions">
        <button type="button" className="primary-button" onClick={copy} disabled={!draft.trim()}><Copy size={16} aria-hidden="true" /> Sao chép bản nháp</button>
        <span role="status" className="form-hint">{copied ? "Đã sao chép bản nháp." : "Bản nháp đang chờ bạn kiểm tra."}</span>
      </div>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
