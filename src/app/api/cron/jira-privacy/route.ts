import { timingSafeEqualText } from "@/lib/connectors/crypto";
import { reportJiraPersonalData } from "@/lib/connectors/jira-privacy";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqualText(authorization, `Bearer ${secret}`)) {
    return new Response(null, { status: 401 });
  }
  try {
    return Response.json(await reportJiraPersonalData());
  } catch (error) {
    console.error("Jira personal data reporting failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({ error: "Jira personal data reporting failed." }, { status: 502 });
  }
}
