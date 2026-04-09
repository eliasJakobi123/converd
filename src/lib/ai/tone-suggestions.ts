import {
  AGENT_TONE_DEFAULTS,
  type AgentToneState,
  type SalesIntensity,
  type TonePreset,
} from "@/lib/agent-tone";
import { OPENAI_DEFAULT_MODEL, openaiChat } from "@/lib/ai/openai";
import { resolveSalesCompanyName } from "@/lib/ai/widget-system-prompt";
import type { ConverdUserData } from "@/lib/user-data";

type ToneSuggestion = {
  tonePreset: TonePreset;
  salesIntensity: SalesIntensity;
  welcomeMessage: "";
  customSystemPrompt: "";
};

function clampText(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

export async function suggestToneDefaults(
  data: ConverdUserData,
  compressedKnowledge: string,
): Promise<ToneSuggestion> {
  const companyName = resolveSalesCompanyName(data.profile, data.siteKnowledge);
  const sourceUrl = data.siteKnowledge?.sourceUrl ?? "";
  const pageHints = (data.siteKnowledge?.pages ?? []).slice(0, 12).map((p) => p.path).join(", ");
  const system = `You are configuring default tone settings for a website sales chat assistant.

Rules:
- Return ONLY strict JSON.
- This is a default variant to maximize conversion while staying natural.
- customSystemPrompt must always be an empty string.
- welcomeMessage must always be an empty string.
- Prefer concise but human style.

JSON schema:
{
  "tonePreset": "friendly" | "professional" | "concise" | "warm",
  "salesIntensity": "auto",
  "welcomeMessage": "",
  "customSystemPrompt": ""
}`;

  const user = `Company name hint: ${companyName || "(unknown)"}
Source URL: ${sourceUrl || "(unknown)"}
Known page paths: ${pageHints || "(unknown)"}

Compressed knowledge:
${compressedKnowledge.slice(0, 120000)}`;

  let parsed: Partial<ToneSuggestion> | null = null;
  try {
    const raw = await openaiChat(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      { model: OPENAI_DEFAULT_MODEL, temperature: 0.2, max_tokens: 900 },
    );
    const cleaned = raw.replace(/```json?\s*/gi, "").replace(/```/g, "").trim();
    parsed = JSON.parse(cleaned) as Partial<ToneSuggestion>;
  } catch {
    parsed = null;
  }

  const tonePreset: TonePreset =
    parsed?.tonePreset === "friendly" ||
    parsed?.tonePreset === "professional" ||
    parsed?.tonePreset === "concise" ||
    parsed?.tonePreset === "warm"
      ? parsed.tonePreset
      : AGENT_TONE_DEFAULTS.tonePreset;
  return {
    tonePreset,
    salesIntensity: "auto" as SalesIntensity,
    welcomeMessage: "",
    customSystemPrompt: "",
  };
}

