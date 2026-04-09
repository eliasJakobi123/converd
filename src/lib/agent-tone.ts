import {
  getSessionCacheOwnerUserId,
  getSessionTone,
  setSessionTone,
} from "@/lib/agent-session-cache";

export const AGENT_TONE_STORAGE_KEY = "converd-agent-tone";

export type TonePreset = "friendly" | "professional" | "concise" | "warm";

export type SalesIntensity = "auto" | "light" | "moderate" | "pushy";

export const MAX_CUSTOM_SYSTEM_PROMPT_LENGTH = 4000;

export type AgentToneState = {
  tonePreset: TonePreset;
  salesIntensity: SalesIntensity;
  /** Empty = fixed default welcome line. */
  welcomeMessage: string;
  /** Optional higher-priority instructions appended to the system prompt. */
  customSystemPrompt: string;
};

export const AGENT_TONE_DEFAULTS: AgentToneState = {
  tonePreset: "friendly",
  salesIntensity: "auto",
  welcomeMessage: "",
  customSystemPrompt: "",
};

/** True when every tone field matches the recommended defaults. */
export function toneEqualsDefaults(s: AgentToneState): boolean {
  const d = AGENT_TONE_DEFAULTS;
  if (
    s.tonePreset !== d.tonePreset ||
    s.salesIntensity !== d.salesIntensity ||
    s.welcomeMessage !== d.welcomeMessage ||
    s.customSystemPrompt !== d.customSystemPrompt
  ) {
    return false;
  }
  return true;
}

/** Coerce API / partial payloads into a full tone state (same rules as `loadTone`). */
export function coerceAgentToneState(
  parsed: Partial<AgentToneState> | null | undefined,
): AgentToneState {
  if (!parsed) return { ...AGENT_TONE_DEFAULTS };
  const presets: TonePreset[] = ["friendly", "professional", "concise", "warm"];
  const sales: SalesIntensity[] = ["auto", "light", "moderate", "pushy"];
  return {
    tonePreset:
      parsed.tonePreset && presets.includes(parsed.tonePreset as TonePreset)
        ? (parsed.tonePreset as TonePreset)
        : AGENT_TONE_DEFAULTS.tonePreset,
    salesIntensity:
      parsed.salesIntensity && sales.includes(parsed.salesIntensity)
        ? parsed.salesIntensity
        : AGENT_TONE_DEFAULTS.salesIntensity,
    welcomeMessage:
      typeof parsed.welcomeMessage === "string"
        ? parsed.welcomeMessage.slice(0, 500)
        : AGENT_TONE_DEFAULTS.welcomeMessage,
    customSystemPrompt:
      typeof parsed.customSystemPrompt === "string"
        ? parsed.customSystemPrompt.slice(0, MAX_CUSTOM_SYSTEM_PROMPT_LENGTH)
        : AGENT_TONE_DEFAULTS.customSystemPrompt,
  };
}

export function loadTone(): AgentToneState {
  if (typeof window === "undefined") return AGENT_TONE_DEFAULTS;
  if (getSessionCacheOwnerUserId() === null) return { ...AGENT_TONE_DEFAULTS };
  try {
    const parsedRaw = getSessionTone();
    return coerceAgentToneState(parsedRaw ?? undefined);
  } catch {
    return AGENT_TONE_DEFAULTS;
  }
}

export function saveTone(state: AgentToneState) {
  setSessionTone(state);
}

/** Mid-conversation sample reply (e.g. docs); not used in the widget opener. */
export function previewSample(state: AgentToneState): string {
  const base =
    state.tonePreset === "professional"
      ? "Thank you for the details. Based on what you shared, the next step would be to book a short call with our team."
      : state.tonePreset === "concise"
        ? "Got it. Easiest next step: book a 15‑min call — link below."
        : state.tonePreset === "warm"
          ? "That makes sense — happy to help you move forward. When you're ready, we can set up a quick chat so we can tailor this for you."
          : "Thanks for reaching out! I can walk you through options — want me to suggest the best next step?";
  return base.trim();
}

/** Fixed default welcome (when `welcomeMessage` is empty). */
export function welcomeGeneratedBase(): string {
  return "Hi - got any questions or want me to quickly explain how this works?";
}

/** First message in the widget: custom `welcomeMessage` or the fixed default welcome line. */
export function previewWelcomeMessage(state: AgentToneState): string {
  const custom = (state.welcomeMessage ?? "").trim();
  return custom || welcomeGeneratedBase();
}

/** Widget previews only show the welcome line (no CTA bubble). */
export type AgentWidgetTonePreview = {
  agentMessage: string;
};

export function buildTonePreview(state: AgentToneState): AgentWidgetTonePreview {
  return {
    agentMessage: previewWelcomeMessage(state),
  };
}
