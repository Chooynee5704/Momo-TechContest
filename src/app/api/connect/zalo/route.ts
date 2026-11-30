import { getUser } from "@/lib/accounts";
import { encryptSecret } from "@/lib/connectors/crypto";
import { getConnectedAccount, upsertConnectedAccount } from "@/lib/connectors/store";
import { tokenAad } from "@/lib/connectors/token-manager";
import { callZaloBotApi, getZaloWebhookSecret, resolveZaloBotToken } from "@/lib/connectors/zalo";

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const account = getConnectedAccount(user.id, "zalo");
  const token = resolveZaloBotToken(account);
  const webhookUrl = process.env.LIFE_INBOX_PUBLIC_ORIGIN
    ? `${process.env.LIFE_INBOX_PUBLIC_ORIGIN.replace(/\/$/, "")}/api/webhooks/zalo`
    : "/api/webhooks/zalo";

  if (!token) {
    return Response.json({
      connected: Boolean(account),
      hasSecret: Boolean(getZaloWebhookSecret()),
      webhookUrl,
      webhookInfo: null,
      bot: null,
    });
  }

  try {
    const [me, info] = await Promise.all([
      callZaloBotApi<Record<string, unknown>>(token, "getMe"),
      callZaloBotApi<Record<string, unknown>>(token, "getWebhookInfo"),
    ]);
    return Response.json(
      {
        connected: Boolean(account),
        hasSecret: Boolean(getZaloWebhookSecret()),
        webhookUrl,
        bot: me.ok ? me.result ?? null : null,
        webhookInfo: info.ok ? info.result ?? null : null,
        error: !info.ok ? info.description || "Không lấy được getWebhookInfo" : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({
      connected: Boolean(account),
      hasSecret: Boolean(getZaloWebhookSecret()),
      webhookUrl,
      bot: null,
      webhookInfo: null,
      error: "Không thể gọi Zalo Bot API lúc này.",
    });
  }
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body: { botToken?: unknown; registerWebhook?: unknown };
  try {
    body = (await request.json()) as { botToken?: unknown; registerWebhook?: unknown };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  const token =
    typeof body.botToken === "string" && body.botToken.trim()
      ? body.botToken.trim()
      : resolveZaloBotToken(getConnectedAccount(user.id, "zalo"));

  if (!token) {
    return Response.json({ error: "Vui lòng nhập Zalo Bot Token." }, { status: 400 });
  }

  const me = await callZaloBotApi<{ id?: string; display_name?: string; account_name?: string }>(token, "getMe").catch(
    () => ({ ok: false, result: undefined, description: "Không thể xác thực bot token với Zalo Bot API." }),
  );
  if (!me.ok) {
    return Response.json({ error: me.description || "Bot token không hợp lệ." }, { status: 400 });
  }

  const botName = me.result?.display_name || me.result?.account_name || "Zalo Bot";
  const accessTokenEnc = encryptSecret(token, tokenAad(user.id, "zalo", "access"));

  let webhookResult: Record<string, unknown> | null = null;
  if (body.registerWebhook) {
    const origin = process.env.LIFE_INBOX_PUBLIC_ORIGIN?.trim();
    const secret = getZaloWebhookSecret();
    if (!origin || !origin.startsWith("https://")) {
      return Response.json({ error: "Webhook Zalo yêu cầu LIFE_INBOX_PUBLIC_ORIGIN là URL HTTPS công khai." }, { status: 400 });
    }
    if (!secret) {
      return Response.json({ error: "Chưa đặt biến môi trường ZALO_WEBHOOK_SECRET." }, { status: 400 });
    }
    const setRes = await callZaloBotApi<Record<string, unknown>>(token, "setWebhook", {
      url: `${origin.replace(/\/$/, "")}/api/webhooks/zalo`,
      secret_token: secret,
    });
    if (!setRes.ok) {
      return Response.json({ error: setRes.description || "Đăng ký setWebhook thất bại." }, { status: 400 });
    }
    webhookResult = setRes.result ?? { registered: true };
  }

  upsertConnectedAccount({
    userId: user.id,
    channel: "zalo",
    externalAccountId: botName,
    accessTokenEnc,
    metaJson: JSON.stringify({ botId: me.result?.id, botName }),
    needsReconnect: false,
  });

  const info = await callZaloBotApi<Record<string, unknown>>(token, "getWebhookInfo").catch(() => ({ ok: false, result: undefined }));
  return Response.json({
    ok: true,
    bot: me.result ?? { display_name: botName },
    webhookResult,
    webhookInfo: info.ok ? info.result ?? null : null,
  });
}
