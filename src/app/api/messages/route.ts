import { getUser } from "@/lib/accounts";
import { loadAppFeed } from "@/lib/app-messages";
import { channels, type Channel } from "@/app/workspace-data";
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const feeds = await Promise.all((Object.keys(channels) as Channel[]).map(channel => loadAppFeed(user.id, channel)));
  return Response.json({ feeds }, { headers: { "Cache-Control": "private, no-store" } });
}
