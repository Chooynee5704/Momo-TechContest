"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buildEmailSrcDoc, shortenTrackingUrl } from "@/lib/email-html";
import { useI18n } from "@/lib/i18n/client";

const htmlCache = new Map<string, string>();

function renderReadablePlainText(body: string): ReactNode[] {
  // Collapse ugly `[https://long-tracking-url...]` and bare URLs into tidy clickable links
  const pattern = /\[(https?:\/\/[^\s\]]+)\]|(https?:\/\/[^\s<>)\]]+)/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(body)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(body.slice(lastIndex, match.index));
    }
    const url = match[1] || match[2];
    nodes.push(
      <a
        key={key++}
        href={url}
        target="_blank"
        rel="noreferrer"
        className="email-plain-link"
        title={url}
      >
        {shortenTrackingUrl(url)}
      </a>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < body.length) {
    nodes.push(body.slice(lastIndex));
  }
  return nodes;
}

export function EmailBody({
  messageId,
  body,
  canFetchHtml = true,
}: {
  messageId: string;
  body: string;
  canFetchHtml?: boolean;
}) {
  const { t } = useI18n();
  const cached = htmlCache.get(messageId);
  const [bodyHtml, setBodyHtml] = useState<string>(cached ?? "");
  const [frameHeight, setFrameHeight] = useState<number>(320);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!canFetchHtml || htmlCache.has(messageId)) return;
    const controller = new AbortController();
    fetch(`/api/messages/html?id=${encodeURIComponent(messageId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { bodyHtml?: string } | null) => {
        if (!payload || typeof payload.bodyHtml !== "string") return;
        htmlCache.set(messageId, payload.bodyHtml);
        if (!controller.signal.aborted) setBodyHtml(payload.bodyHtml);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [messageId, canFetchHtml]);

  const srcDoc = useMemo(() => (bodyHtml ? buildEmailSrcDoc(bodyHtml) : ""), [bodyHtml]);

  function measureFrame() {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const height = Math.max(
        doc.body?.scrollHeight ?? 0,
        doc.documentElement?.scrollHeight ?? 0,
        140,
      );
      setFrameHeight(Math.min(height + 16, 4200));
    } catch {}
  }

  function handleLoad() {
    measureFrame();
    const iframe = iframeRef.current;
    try {
      const doc = iframe?.contentDocument;
      if (!doc) return;
      for (const img of Array.from(doc.querySelectorAll("img"))) {
        if (!img.complete) {
          img.addEventListener("load", measureFrame, { once: true });
          img.addEventListener("error", measureFrame, { once: true });
        }
      }
      window.setTimeout(measureFrame, 250);
    } catch {}
  }

  if (srcDoc) {
    return (
      <div className="email-html-wrap">
        <iframe
          ref={iframeRef}
          title={t.emailBody.frameTitle}
          className="email-html-frame"
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          srcDoc={srcDoc}
          onLoad={handleLoad}
          style={{ height: `${frameHeight}px` }}
        />
      </div>
    );
  }

  return <p className="email-body">{renderReadablePlainText(body)}</p>;
}
