import { getUser } from "@/lib/accounts";
import { verifyTelegramPassword } from "@/lib/connectors/telegram";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Vui lòng đăng nhập lại." }, { status: 401 });

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  if (typeof body.password !== "string" || !body.password) {
    return Response.json({ error: "Vui lòng nhập mật khẩu xác minh hai bước." }, { status: 400 });
  }

  try {
    const result = await verifyTelegramPassword(user.id, body.password);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Mật khẩu xác minh hai bước không đúng." },
      { status: 400 },
    );
  }
}
