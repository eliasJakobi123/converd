export const QUESTION_CATEGORIES = [
  "Pricing & Plans",
  "Product Features",
  "Integration & Setup",
  "Use Cases & Fit",
  "Support & Reliability",
  "General Inquiry",
] as const;

export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number];

export const OBJECTION_CATEGORIES = [
  "Too Expensive",
  "Using Competitor",
  "Not the Right Time",
  "Missing Feature",
  "Trust & Security",
  "No Clear Need",
] as const;

export type ObjectionCategory = (typeof OBJECTION_CATEGORIES)[number];

export type MessageClassification = {
  questionCategory: QuestionCategory | null;
  objectionCategory: ObjectionCategory | null;
};

const CLASSIFY_SYSTEM = `You classify website chat messages into fixed categories.

QUESTION categories (pick ONE or null):
${QUESTION_CATEGORIES.map((c, i) => `${i + 1}. ${c}`).join("\n")}

OBJECTION categories (pick ONE or null):
${OBJECTION_CATEGORIES.map((c, i) => `${i + 1}. ${c}`).join("\n")}

Rules:
- Classify the LATEST user message only.
- A message can have a question category, an objection category, both, or neither.
- If the message is casual chitchat or a greeting, return null for both.
- Return ONLY valid JSON: {"q":"<exact category name or null>","o":"<exact category name or null>"}
- No markdown, no explanation, just the JSON object.`;

import { OPENAI_DEFAULT_MODEL, openaiChat } from "@/lib/ai/openai";

export async function classifyMessage(
  latestUserMessage: string,
): Promise<MessageClassification> {
  try {
    const raw = await openaiChat(
      [
        { role: "system", content: CLASSIFY_SYSTEM },
        { role: "user", content: latestUserMessage },
      ],
      { model: OPENAI_DEFAULT_MODEL, temperature: 0, max_tokens: 80 },
    );

    const cleaned = raw.replace(/```json?\s*/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned) as { q?: string | null; o?: string | null };

    const qCat = QUESTION_CATEGORIES.find((c) => c === parsed.q) ?? null;
    const oCat = OBJECTION_CATEGORIES.find((c) => c === parsed.o) ?? null;

    return { questionCategory: qCat, objectionCategory: oCat };
  } catch {
    return { questionCategory: null, objectionCategory: null };
  }
}
