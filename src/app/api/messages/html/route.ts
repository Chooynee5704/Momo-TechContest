import { getUser } from "@/lib/accounts";
import { extractGmailHtml, type GmailRawMessage } from "@/lib/connectors/gmail";
import { getOAuthAccounts } from "@/lib/connectors/oauth-accounts";
import { getUserMessage, updateMessageMeta } from "@/lib/connectors/store";
import { ensureFreshAccessToken } from "@/lib/connectors/token-manager";
import { sanitizeEmailHtml } from "@/lib/email-html";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) return Response.json({ error: "Missing id" }, { status: 400 });

  const message = await getUserMessage(user.id, id);
  if (!message || (message.channel !== "gmail" && message.channel !== "outlook")) {
    return Response.json({ bodyHtml: "" }, noStore);
  }

  // Already cached in SQLite -> return immediately
  if (typeof message.meta?.bodyHtml === "string") {
    return Response.json({ bodyHtml: message.meta.bodyHtml }, noStore);
  }

  // On-demand backfill for emails synced before HTML caching was enabled
  try {
    const accounts = await getOAuthAccounts(user.id);
    const account = accounts.find((a) => a.channel === message.channel);
    if (!account) return Response.json({ bodyHtml: "" }, noStore);

    const accessToken = await ensureFreshAccessToken(account);
    let bodyHtml = "";

    if (message.channel === "gmail") {
      const res = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(message.externalId)}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        },
      );
      if (res.ok) {
        const raw = (await res.json()) as GmailRawMessage;
        bodyHtml = extractGmailHtml(raw);
      }
    } else if (message.channel === "outlook") {
      const res = await fetch(
        `https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(message.externalId)}?$select=body`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Prefer: 'outlook.body-content-type="html"',
          },
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        },
      );
      if (res.ok) {
        const raw = (await res.json()) as { body?: { contentType?: string; content?: string } };
        if (raw.body?.contentType?.toLowerCase() === "html" && raw.body.content) {
          bodyHtml = sanitizeEmailHtml(raw.body.content);
        }
      }
    }

    // Cache result (including "" for true plain-text emails) so we don't refetch repeatedly
    await updateMessageMeta(user.id, message.id, { bodyHtml });
    return Response.json({ bodyHtml }, noStore);
  } catch {
    return Response.json({ bodyHtml: "" }, noStore);
  }
}
