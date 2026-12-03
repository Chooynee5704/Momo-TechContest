import type { ConfluenceCitation } from "./connectors/types";
import { streamLines } from "./stream-lines";
import { requestGemini, type GeminiChunk } from "./gemini";

export type InboxStreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; sourceIds: string[]; confluenceCitations?: ConfluenceCitation[] }
  | { type: "error"; message: string };

const sourceMarker = "\n[[LIFE_AI_SOURCES]]";

async function* geminiChunks(body: ReadableStream<Uint8Array>) {
  let data: string[] = [];
  for await (const line of streamLines(body)) {
    if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
    if (!line && data.length) {
      yield JSON.parse(data.join("\n")) as GeminiChunk;
      data = [];
    }
  }
  if (data.length) yield JSON.parse(data.join("\n")) as GeminiChunk;
}

async function* inboxEvents(
  body: ReadableStream<Uint8Array>,
  validIds: Set<string>,
  confluenceCitations?: ConfluenceCitation[],
): AsyncGenerator<InboxStreamEvent> {
  let pending = "";
  let readingSources = false;
  let hasAnswer = false;
  let finishReason: string | undefined;

  for await (const chunk of geminiChunks(body)) {
    if (chunk.error) throw new Error("Gemini stream failed");
    const candidate = chunk.candidates?.[0];
    finishReason = candidate?.finishReason ?? finishReason;
    for (const part of candidate?.content?.parts ?? []) {
      if (part.thought || !part.text) continue;
      pending += part.text;
      if (readingSources) continue;

      const markerStart = pending.indexOf(sourceMarker);
      if (markerStart !== -1) {
        const text = pending.slice(0, markerStart);
        pending = pending.slice(markerStart + sourceMarker.length);
        readingSources = true;
        if (text) {
          hasAnswer ||= !!text.trim();
          yield { type: "delta", text };
        }
        continue;
      }

      // Keep only a trailing fragment that could start the metadata marker.
      let suffix = Math.min(pending.length, sourceMarker.length - 1);
      while (suffix && !pending.endsWith(sourceMarker.slice(0, suffix))) suffix--;
      const text = pending.slice(0, pending.length - suffix);
      pending = pending.slice(text.length);
      if (text) {
        hasAnswer ||= !!text.trim();
        yield { type: "delta", text };
      }
    }
  }

  if (finishReason !== "STOP") throw new Error("Gemini response incomplete");
  if (!readingSources && pending) yield { type: "delta", text: pending };
  if (!hasAnswer && (readingSources || !pending.trim())) throw new Error("Gemini response is empty");

  const sourceIds = readingSources
    ? [...new Set(pending.trim().split(/\s*,\s*/).filter(id => validIds.has(id)))]
    : [];
  yield {
    type: "done",
    sourceIds,
    ...(confluenceCitations?.length ? { confluenceCitations } : {}),
  };
}

export async function streamGeminiInbox({
  key, input, instructions, sourceIds, confluenceCitations, signal, errorMessage,
}: {
  key: string;
  input: string;
  instructions: string;
  sourceIds: string[];
  confluenceCitations?: ConfluenceCitation[];
  signal: AbortSignal;
  errorMessage: string;
}) {
  const upstream = new AbortController();
  const response = await requestGemini({
    key,
    input,
    instructions: `${instructions}
Viết câu trả lời trực tiếp bằng Markdown. Sau phần trả lời, thêm một dòng cuối theo đúng mẫu:
${sourceMarker.trim()}id1,id2
Thay id1,id2 bằng danh sách ID tin nhắn thực sự hỗ trợ câu trả lời. Khi không có nguồn, chỉ ghi dấu ${sourceMarker.trim()}. Không bọc dấu này trong Markdown.`,
    generationConfig: { maxOutputTokens: 4096 },
    signal: AbortSignal.any([signal, upstream.signal, AbortSignal.timeout(45000)]),
    stream: true,
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`Gemini returned HTTP ${response.status}`);
  }

  const events = inboxEvents(response.body, new Set(sourceIds), confluenceCitations);
  const encoder = new TextEncoder();
  const encode = (event: InboxStreamEvent) => encoder.encode(JSON.stringify(event) + "\n");
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const event = await events.next();
        if (event.done) controller.close();
        else controller.enqueue(encode(event.value));
      } catch {
        if (upstream.signal.aborted) return;
        controller.enqueue(encode({ type: "error", message: errorMessage }));
        controller.close();
      }
    },
    async cancel() {
      upstream.abort();
      await events.return(undefined);
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  });
}
