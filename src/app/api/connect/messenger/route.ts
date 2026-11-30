import { getUser } from "@/lib/accounts";
import { encryptSecret } from "@/lib/connectors/crypto";
import { syncMessengerHistory } from "@/lib/connectors/messenger";
import { getConnectedAccount, upsertConnectedAccount, upsertMessages, upsertSyncState } from "@/lib/connectors/store";
import { tokenAad } from "@/lib/connectors/token-manager";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body: { action?: unknown; pageId?: unknown; pageName?: unknown; pageAccessToken?: unknown };
  try {
    body = (await request.json()) as {
      action?: unknown;
      pageId?: unknown;
      pageName?: unknown;
      pageAccessToken?: unknown;
    };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  if (body.action === "sync") {
    const account = getConnectedAccount(user.id, "messenger");
    if (!account) {
      return Response.json({ error: "Chưa kết nối Facebook Page." }, { status: 400 });
    }
    try {
      const messages = await syncMessengerHistory(account);
      upsertMessages(messages, { preserveReadState: true });
      upsertSyncState(account.id, { lastSyncedAt: Date.now(), lastError: null });
      return Response.json({ ok: true, count: messages.length });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Đồng bộ lịch sử Messenger thất bại.";
      upsertSyncState(account.id, { lastError: msg });
      return Response.json({ error: msg }, { status: 400 });
    }
  }

  const pageId = typeof body.pageId === "string" ? body.pageId.trim() : "";
  const pageAccessToken = typeof body.pageAccessToken === "string" ? body.pageAccessToken.trim() : "";
  const pageName = typeof body.pageName === "string" ? body.pageName.trim() : "";
  if (!pageId || !pageAccessToken) {
    return Response.json({ error: "Vui lòng nhập đầy đủ Page ID và Page Access Token." }, { status: 400 });
  }

  const account = upsertConnectedAccount({
    userId: user.id,
    channel: "messenger",
    externalAccountId: pageId,
    accessTokenEnc: encryptSecret(pageAccessToken, tokenAad(user.id, "messenger", "access")),
    metaJson: JSON.stringify({ pageId, pageName: pageName || `Page ${pageId}` }),
    needsReconnect: false,
  });

  return Response.json({ ok: true, accountId: account.id, pageId });
}
