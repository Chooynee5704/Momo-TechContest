import { getUser } from "@/lib/accounts";
import { markMessageRead } from "@/lib/connectors/store";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body: { messageId?: unknown; isRead?: unknown };
  try {
    body = (await request.json()) as { messageId?: unknown; isRead?: unknown };
  } catch {
    return Response.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  if (typeof body.messageId !== "string" || !body.messageId.trim()) {
    return Response.json({ error: "Thiếu messageId." }, { status: 400 });
  }
  const isRead = typeof body.isRead === "boolean" ? body.isRead : true;
  const updated = await markMessageRead(user.id, body.messageId.trim(), isRead);
  return Response.json({ ok: true, updated }, { headers: { "Cache-Control": "no-store" } });
}
