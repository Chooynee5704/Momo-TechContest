import { getUser } from "@/lib/accounts";
import { startTelegramLogin } from "@/lib/connectors/telegram";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Vui lòng đăng nhập lại." }, { status: 401 });

  let body: { phone?: unknown };
  try {
    body = (await request.json()) as { phone?: unknown };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  if (typeof body.phone !== "string" || !body.phone.trim()) {
    return Response.json({ error: "Vui lòng nhập số điện thoại Telegram." }, { status: 400 });
  }

  try {
    const result = await startTelegramLogin(user.id, body.phone.trim());
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Không thể gửi mã xác thực Telegram." },
      { status: 400 },
    );
  }
}
