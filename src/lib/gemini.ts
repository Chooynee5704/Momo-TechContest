export type GeminiChunk = {
  error?: unknown;
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
};

export function geminiModel() {
  return process.env.LIFE_INBOX_GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export function geminiKeyForInbox() {
  return process.env.GEMINI_API_KEY?.trim() || process.env.LIFE_INBOX_LIVE_GEMINI_API_KEY?.trim();
}

export function requestGemini({
  key, input, instructions, generationConfig, signal, stream = false,
}: {
  key: string;
  input: string;
  instructions: string;
  generationConfig: Record<string, unknown>;
  signal: AbortSignal;
  stream?: boolean;
}) {
  const model = geminiModel();
  const endpoint = stream ? "streamGenerateContent?alt=sse" : "generateContent";
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${endpoint}`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: "user", parts: [{ text: input }] }],
      generationConfig,
    }),
    signal,
    cache: "no-store",
  });
}
