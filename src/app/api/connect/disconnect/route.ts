import { getUser } from "@/lib/accounts";
import { deleteConnectedAccount } from "@/lib/connectors/store";
import { isOAuthChannel } from "@/lib/connectors/types";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body: { channel?: unknown; provider?: unknown };
  try {
    body = (await request.json()) as { channel?: unknown; provider?: unknown };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  if (body.provider === "atlassian") {
    await deleteConnectedAccount(user.id, "jira");
    await deleteConnectedAccount(user.id, "confluence");
    return Response.json({ ok: true });
  }

  const ch = typeof body.channel === "string" ? body.channel : typeof body.provider === "string" ? body.provider : "";
  if (!isOAuthChannel(ch)) {
    return Response.json({ error: "Kênh không hợp lệ." }, { status: 400 });
  }

  await deleteConnectedAccount(user.id, ch);
  return Response.json({ ok: true });
}
