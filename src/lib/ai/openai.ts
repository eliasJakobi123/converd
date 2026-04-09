/** Default model for all OpenAI chat calls in this app (keep Edge `auto-trigger-config` in sync). */
export const OPENAI_DEFAULT_MODEL = "gpt-4o-mini" as const;

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ImageAttachment = {
  name: string;
  contentType: string;
  sizeBytes: number;
  dataUrl: string;
};

type RichChatMessage = {
  role: "system" | "user" | "assistant";
  content:
    | string
    | Array<
        | { type: "text"; text: string }
        | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } }
      >;
};

function readOpenAiApiKey(): string | null {
  const candidates = [
    process.env.OPENAI_API_KEY,
    process.env.OPENAI_KEY,
    process.env.SUPABASE_OPENAI_API_KEY,
  ];
  for (const v of candidates) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return null;
}

export async function openaiChat(
  messages: ChatMessage[],
  opts?: { model?: string; temperature?: number; max_tokens?: number },
): Promise<string> {
  const key = readOpenAiApiKey();
  if (!key) {
    throw new Error(
      "OpenAI key not configured. Set OPENAI_API_KEY (or OPENAI_KEY / SUPABASE_OPENAI_API_KEY) in the Next.js server environment.",
    );
  }
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: opts?.model ?? OPENAI_DEFAULT_MODEL,
      messages,
      temperature: opts?.temperature ?? 0.35,
      max_tokens: opts?.max_tokens ?? 900,
    }),
    /** Avoid hanging forever if OpenAI stalls (keeps UI from stuck “generating…” states). */
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${err}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Empty model response");
  return text;
}

export async function openaiChatWithImages(
  messages: ChatMessage[],
  images: ImageAttachment[],
  opts?: { model?: string; temperature?: number; max_tokens?: number },
): Promise<string> {
  const key = readOpenAiApiKey();
  if (!key) {
    throw new Error(
      "OpenAI key not configured. Set OPENAI_API_KEY (or OPENAI_KEY / SUPABASE_OPENAI_API_KEY) in the Next.js server environment.",
    );
  }
  if (!images.length) {
    return openaiChat(messages, opts);
  }

  const rich: RichChatMessage[] = messages.map((m, idx) => {
    const isLastUser = m.role === "user" && idx === messages.length - 1;
    if (!isLastUser) return m;
    const parts: RichChatMessage["content"] = [
      { type: "text", text: m.content },
      ...images.map((img) => ({
        type: "image_url" as const,
        image_url: { url: img.dataUrl, detail: "auto" as const },
      })),
    ];
    return { role: m.role, content: parts };
  });

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: opts?.model ?? OPENAI_DEFAULT_MODEL,
      messages: rich,
      temperature: opts?.temperature ?? 0.35,
      max_tokens: opts?.max_tokens ?? 900,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${err}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Empty model response");
  return text;
}
