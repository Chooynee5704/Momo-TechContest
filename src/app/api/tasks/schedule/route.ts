import { getUser } from "@/lib/accounts";
import { geminiKeyForInbox, geminiModel, requestGemini, type GeminiChunk } from "@/lib/gemini";
import { getServerDictionary } from "@/lib/i18n/server";
import { maxAiScheduleTasks, type TaskScheduleAdvice } from "@/lib/task-schedule";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function POST(request: Request) {
  const { api: t, ai } = await getServerDictionary();
  if (!(await getUser())) return Response.json({ error: t.signInAgain }, { status: 401, ...noStore });
  const payload: { tasks?: unknown } | null = await request.json().catch(() => null);
  if (!Array.isArray(payload?.tasks) || payload.tasks.length < 1 || payload.tasks.length > maxAiScheduleTasks ||
    !payload.tasks.every(task => task && typeof task.id === "string" && task.id.length <= 128 &&
      typeof task.title === "string" && typeof task.detail === "string")) {
    return Response.json({ error: t.taskListInvalid }, { status: 400, ...noStore });
  }

  const key = geminiKeyForInbox();
  if (!key) return Response.json({ error: t.scheduleKeyMissing }, { status: 503, ...noStore });
  const tasks = payload.tasks.map(({ title, detail, deadline, priority, estimatedMinutes }, index) => ({
    index,
    title: title.slice(0, 120),
    detail: detail.slice(0, 600),
    deadline: typeof deadline === "string" && Number.isFinite(Date.parse(deadline)) ? new Date(deadline).toISOString() : null,
    priority: priority === true,
    estimatedMinutes: Number.isInteger(estimatedMinutes) && estimatedMinutes >= 15 && estimatedMinutes <= 180 ? estimatedMinutes : null,
  }));

  try {
    const response = await requestGemini({
      key,
      instructions: ai.schedule,
      input: JSON.stringify({ tasks }),
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: "array",
          minItems: tasks.length,
          maxItems: tasks.length,
          items: {
            type: "object",
            properties: {
              index: { type: "integer", minimum: 0, maximum: tasks.length - 1 },
              estimatedMinutes: { type: "integer", minimum: 15, maximum: 180 },
            },
            required: ["index", "estimatedMinutes"],
          },
        },
        maxOutputTokens: 4096,
        ...(/^gemini-3[.-]/.test(geminiModel()) && { thinkingConfig: { thinkingLevel: "MINIMAL" } }),
      },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429) return Response.json({ error: t.scheduleRateLimited }, { status: 429, ...noStore });
      throw new Error(`Gemini returned HTTP ${response.status}`);
    }
    const result: GeminiChunk = await response.json();
    const candidate = result.candidates?.[0];
    if (candidate?.finishReason !== "STOP") throw new Error("Incomplete Gemini schedule response");
    const text = candidate.content?.parts?.filter(part => !part.thought).map(part => part.text).join("") ?? "";
    const suggestions: unknown = JSON.parse(text);
    if (!Array.isArray(suggestions)) throw new Error("Invalid Gemini schedule response");
    const indices = new Set<number>();
    const advice: TaskScheduleAdvice[] = [];
    for (const item of suggestions) {
      if (!item || !Number.isInteger(item.index) || !tasks[item.index] || indices.has(item.index) ||
        !Number.isInteger(item.estimatedMinutes) || item.estimatedMinutes < 15 || item.estimatedMinutes > 180) continue;
      indices.add(item.index);
      advice.push({ id: payload.tasks[item.index].id, estimatedMinutes: item.estimatedMinutes });
    }
    if (!advice.length) throw new Error("No valid Gemini schedule advice");
    return Response.json({ advice }, noStore);
  } catch {
    return Response.json({ error: t.scheduleFailed }, { status: 502, ...noStore });
  }
}
