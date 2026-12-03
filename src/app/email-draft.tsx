"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Copy, LoaderCircle, Sparkles } from "lucide-react";
import type { ChannelId } from "@/lib/connectors/types";
import { useI18n } from "@/lib/i18n/client";

export function EmailDraft({ messageId, allowedLiveChannels }: { messageId: string; allowedLiveChannels: ChannelId[] }) {
  const { t } = useI18n();
  const d = t.emailDraft;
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
      if (!response.ok || typeof result.draft !== "string") throw new Error(result.error || d.failed);
      if (!controller.signal.aborted) setDraft(result.draft);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : d.failed);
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
      setError(d.copyFallback);
    }
  }

  return <section className="email-draft" aria-label={d.label} aria-busy={pending}>
    {draft === null && <button type="button" className="primary-button" onClick={generate} disabled={pending}>
      {pending ? <LoaderCircle size={16} className="is-spinning" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
      {pending ? d.composing : d.compose}
    </button>}
    {pending && <span role="status" className="form-hint">{d.reading}</span>}
    {draft !== null && <>
      <label className="form-label" htmlFor={draftId}>{d.draftLabel}</label>
      <textarea id={draftId} rows={6} value={draft} onChange={event => { setDraft(event.target.value); setCopied(false); }} />
      <div className="email-draft-actions">
        <button type="button" className="primary-button" onClick={copy} disabled={!draft.trim()}><Copy size={16} aria-hidden="true" /> {d.copy}</button>
        <span role="status" className="form-hint">{copied ? d.copied : d.pendingReview}</span>
      </div>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
