import { getUser } from "@/lib/accounts";
import { getOAuthAccounts } from "@/lib/connectors/oauth-accounts";
import { getUserMessage } from "@/lib/connectors/store";
import { geminiKeyForInbox, geminiModel, requestGemini, type GeminiChunk } from "@/lib/gemini";
import { getServerDictionary } from "@/lib/i18n/server";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function POST(request: Request) {
  const { api: t, ai } = await getServerDictionary();
  const user = await getUser();
  if (!user) return Response.json({ error: t.signInAgain }, { status: 401, ...noStore });

  const input: { messageId?: unknown; allowedLiveChannels?: unknown } | null = await request.json().catch(() => null);
  if (typeof input?.messageId !== "string" || !input.messageId.trim() || input.messageId.length > 2048) {
    return Response.json({ error: t.emailInvalid }, { status: 400, ...noStore });
  }

  const mail = await getUserMessage(user.id, input.messageId);
  if (!mail || mail.layout !== "email" || (mail.channel !== "gmail" && mail.channel !== "outlook") ||
      !(await getOAuthAccounts(user.id)).some(account => account.channel === mail.channel)) {
    return Response.json({ error: t.emailNotFound }, { status: 404, ...noStore });
  }
  if (!Array.isArray(input.allowedLiveChannels) || !input.allowedLiveChannels.includes(mail.channel)) {
    return Response.json({ error: t.emailAiPermission }, { status: 403, ...noStore });
  }

  const key = geminiKeyForInbox();
  if (!key) return Response.json({ error: t.draftKeyMissing }, { status: 503, ...noStore });

  try {
    const response = await requestGemini({
      key,
      instructions: ai.draft,
      input: JSON.stringify({ sender: mail.senderName, subject: mail.threadTitle, body: mail.bodyText.slice(0, 12000) }),
      generationConfig: {
        maxOutputTokens: 1600,
        ...(/^gemini-3[.-]/.test(geminiModel()) && { thinkingConfig: { thinkingLevel: "MINIMAL" } }),
      },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429) return Response.json({ error: t.geminiRateLimited }, { status: 429, ...noStore });
      throw new Error("Gemini request failed");
    }
    const result: GeminiChunk = await response.json();
    const candidate = result.candidates?.[0];
    const draft = candidate?.content?.parts?.filter(part => !part.thought).map(part => part.text).join("").trim();
    if (candidate?.finishReason !== "STOP" || !draft) throw new Error("Gemini draft incomplete");
    return Response.json({ draft }, noStore);
  } catch {
    return Response.json({ error: t.draftFailed }, { status: 502, ...noStore });
  }
}
