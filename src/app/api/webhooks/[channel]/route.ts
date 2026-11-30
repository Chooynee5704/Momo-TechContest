import { verifyMessengerChallenge } from "@/lib/connectors/messenger";
import { getConnector } from "@/lib/connectors/registry";
import { mapSlackWebhookEvent, verifySlackSignature, type SlackWebhookPayload } from "@/lib/connectors/slack";
import { findConnectedAccountForWebhook, insertMessagesIgnore } from "@/lib/connectors/store";
import { isChannelId } from "@/lib/connectors/types";
import { WebhookAuthError } from "@/lib/connectors/zalo";

export async function GET(request: Request, { params }: { params: Promise<{ channel: string }> }) {
  const { channel } = await params;
  if (channel === "messenger") {
    const challenge = verifyMessengerChallenge(new URL(request.url));
    if (!challenge) {
      return new Response("Forbidden", { status: 403 });
    }
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  }
  return Response.json({ error: "Method not allowed" }, { status: 405 });
}

export async function POST(request: Request, { params }: { params: Promise<{ channel: string }> }) {
  const { channel } = await params;
  if (!isChannelId(channel)) {
    return Response.json({ error: "Unknown webhook channel" }, { status: 404 });
  }

  // Slack Events API supports both url_verification handshake and signed event_callback
  if (channel === "slack") {
    const rawBody = await request.text();
    const ts = request.headers.get("x-slack-request-timestamp");
    const sig = request.headers.get("x-slack-signature");
    if (!verifySlackSignature(rawBody, ts, sig)) {
      return Response.json({ error: "Chữ ký X-Slack-Signature không hợp lệ." }, { status: 401 });
    }
    let payload: SlackWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as SlackWebhookPayload;
    } catch {
      return Response.json({ error: "Webhook payload invalid" }, { status: 400 });
    }
    if (payload.type === "url_verification" && typeof payload.challenge === "string") {
      return Response.json({ challenge: payload.challenge }, { status: 200 });
    }
    const account = findConnectedAccountForWebhook("slack", payload.team_id);
    if (!account) return Response.json({ ok: true, received: 0 }, { status: 200 });
    const mapped = mapSlackWebhookEvent(account.userId, payload);
    insertMessagesIgnore(mapped);
    return Response.json({ ok: true, received: mapped.length }, { status: 200 });
  }

  const connector = getConnector(channel);
  if (connector.mode !== "webhook" || !connector.handleWebhook) {
    return Response.json({ error: "Channel does not accept webhooks" }, { status: 404 });
  }

  try {
    // Rule: verify signature, persist via INSERT OR IGNORE, return 200 immediately (never invoke Life AI here)
    const saved = await connector.handleWebhook(request);
    return Response.json({ ok: true, received: saved.length }, { status: 200 });
  } catch (err) {
    if (err instanceof WebhookAuthError) {
      return Response.json({ error: err.message }, { status: 401 });
    }
    return Response.json({ error: "Webhook payload invalid" }, { status: 400 });
  }
}
