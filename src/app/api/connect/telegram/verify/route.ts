import { getUser } from "@/lib/accounts";
import { verifyTelegramCode } from "@/lib/connectors/telegram";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Vui lòng đăng nhập lại." }, { status: 401 });

  let body: { code?: unknown };
  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  if (typeof body.code !== "string" || !body.code.trim()) {
    return Response.json({ error: "Vui lòng nhập mã xác thực." }, { status: 400 });
  }

  try {
    const result = await verifyTelegramCode(user.id, body.code.trim());
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Không thể xác minh mã Telegram." },
      { status: 400 },
    );
  }
}
