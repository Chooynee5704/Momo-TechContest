import { getUser } from "@/lib/accounts";
import { encryptSecret } from "@/lib/connectors/crypto";
import { resolveEnvSlackToken, testSlackToken } from "@/lib/connectors/slack";
import { upsertConnectedAccount } from "@/lib/connectors/store";
import { tokenAad } from "@/lib/connectors/token-manager";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body: { token?: unknown };
  try {
    body = (await request.json()) as { token?: unknown };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  const token =
    typeof body.token === "string" && body.token.trim()
      ? body.token.trim()
      : resolveEnvSlackToken();

  if (!token) {
    return Response.json(
      { error: "Vui lòng nhập Slack User/Bot Token (xoxp- hoặc xoxb-) hoặc cấu hình LIFE_INBOX_SLACK_TOKEN." },
      { status: 400 },
    );
  }
  if (!/^xox[pba]-/.test(token)) {
    return Response.json(
      { error: "Token Slack không đúng định dạng (phải bắt đầu bằng xoxp- hoặc xoxb-)." },
      { status: 400 },
    );
  }

  const auth = await testSlackToken(token).catch(() => ({ ok: false, error: "network_error", team: undefined, teamId: undefined, user: undefined, userId: undefined, url: undefined }));
  if (!auth.ok) {
    return Response.json(
      { error: `Không xác thực được token Slack (${auth.error || "invalid_auth"}).` },
      { status: 400 },
    );
  }

  upsertConnectedAccount({
    userId: user.id,
    channel: "slack",
    externalAccountId: auth.team || auth.teamId || "Slack Workspace",
    accessTokenEnc: encryptSecret(token, tokenAad(user.id, "slack", "access")),
    refreshTokenEnc: null,
    expiresAt: null,
    metaJson: JSON.stringify({
      teamId: auth.teamId,
      teamName: auth.team,
      userId: auth.userId,
      workspaceUrl: auth.url,
    }),
    needsReconnect: false,
  });

  return Response.json(
    {
      ok: true,
      team: auth.team,
      user: auth.user,
      url: auth.url,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
