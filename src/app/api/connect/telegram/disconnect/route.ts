import { getUser } from "@/lib/accounts";
import { disconnectTelegram } from "@/lib/connectors/telegram";

export async function POST() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Vui lòng đăng nhập lại." }, { status: 401 });

  await disconnectTelegram(user.id);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
