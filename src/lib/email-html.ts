const MAX_EMAIL_HTML_CHARS = 150_000;

export function sanitizeEmailHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return "";

  let html = rawHtml.slice(0, MAX_EMAIL_HTML_CHARS * 2);

  // Remove executable / active / dangerous blocks completely
  html = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?(?:<\/embed>|>)/gi, "")
    .replace(/<applet[\s\S]*?<\/applet>/gi, "")
    .replace(/<meta[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi, "")
    .replace(/<base\b[^>]*>/gi, "");

  // Strip inline JS event handlers (onclick=, onload=, onerror=, etc.)
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

  // Neutralize javascript:, vbscript:, and data:text/html URLs in href/src/action
  html = html.replace(
    /\b(href|src|action|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi,
    '$1="#"',
  );
  html = html.replace(
    /\b(href|src|action)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi,
    '$1="#"',
  );

  // Strip CSS expression() / @import url(javascript:...)
  html = html.replace(/expression\s*\([^)]*\)/gi, "");

  return html.trim().slice(0, MAX_EMAIL_HTML_CHARS);
}

export function buildEmailSrcDoc(sanitizedHtml: string): string {
  const responsiveStyle = `<base target="_blank" rel="noopener noreferrer" />
<style id="life-inbox-email-reset">
  html, body {
    margin: 0 !important;
    padding: 4px 2px 12px !important;
    background: #ffffff !important;
    color: #1f2328;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 14px;
    line-height: 1.55;
    -webkit-text-size-adjust: 100%;
    overflow-wrap: break-word;
    word-break: break-word;
  }
  img {
    max-width: 100% !important;
    height: auto !important;
  }
  table {
    max-width: 100% !important;
  }
  td, th {
    box-sizing: border-box;
  }
  pre, code {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  a {
    color: #0969da;
  }
</style>`;

  if (/<head[\s>]/i.test(sanitizedHtml)) {
    return sanitizedHtml.replace(/<head([^>]*)>/i, `<head$1>${responsiveStyle}`);
  }
  if (/<html[\s>]/i.test(sanitizedHtml)) {
    return sanitizedHtml.replace(/<html([^>]*)>/i, `<html$1><head><meta charset="utf-8" />${responsiveStyle}</head>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8" />${responsiveStyle}</head><body>${sanitizedHtml}</body></html>`;
}

export function shortenTrackingUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const cleanPath = parsed.pathname === "/" ? "" : parsed.pathname;
    const label = `${parsed.hostname}${cleanPath}`;
    return label.length > 52 ? label.slice(0, 49) + "…" : label;
  } catch {
    return url.length > 52 ? url.slice(0, 49) + "…" : url;
  }
}
