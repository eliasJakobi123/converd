import {
  getSessionBranding,
  getSessionCacheOwnerUserId,
  getSessionProfile,
  getSessionSiteKnowledge,
  setSessionBranding,
} from "@/lib/agent-session-cache";

export const AGENT_BRANDING_STORAGE_KEY = "converd-agent-branding";

export type AgentWindowTheme = "light" | "dark";

/**
 * Company / product name for default starter prompts. Pass empty string for neutral
 * wording (never use the literal "Assistant" as a stand-in for the company).
 */
export function buildDefaultWelcomeExamplePrompts(
  productName: string,
): [string, string, string] {
  const name = productName.trim();
  if (!name) {
    return [
      "How can we help you?",
      "How much does it cost?",
      "What makes us special?",
    ];
  }
  return [
    `How can ${name} help me?`,
    "How much does it cost?",
    `What makes ${name} special?`,
  ];
}

/** Company name from session profile / site knowledge (Supabase-backed cache) — client-only. */
function readSessionCompanyName(): string {
  if (typeof window === "undefined") return "";
  const fromProfile = getSessionProfile()?.companyName?.trim();
  if (fromProfile) return fromProfile;
  const fromSite = getSessionSiteKnowledge()?.companyName?.trim();
  return fromSite ?? "";
}

/** Exported for dashboard UI (branding preview) — same source as `loadBranding()` company hint. */
export function readLocalCompanyNameHint(): string {
  return readSessionCompanyName();
}

/**
 * Pick a label for default starter prompts: company/site first, else a custom agent name
 * (but never the default placeholder "Assistant").
 */
export function buildWelcomePromptSubjectFromBranding(
  branding: Pick<AgentBrandingState, "agentName">,
  companyNameHint: string,
): string {
  const c = companyNameHint.trim();
  if (c) return c;
  const a = branding.agentName.trim();
  if (a && a !== AGENT_BRANDING_DEFAULTS.agentName) return a;
  return "";
}

/**
 * Show company-based defaults in the widget when stored prompts are still generic
 * ("we/us") or legacy "Assistant" triple — without overwriting customized text.
 */
export function resolveWelcomeExamplePromptsForPreview(
  prompts: [string, string, string],
  subject: string,
): [string, string, string] {
  const s = subject.trim();
  const generic = buildDefaultWelcomeExamplePrompts("");
  const assistant = buildDefaultWelcomeExamplePrompts("Assistant");
  const same = (a: [string, string, string], b: [string, string, string]) =>
    a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  if (!s) return prompts;
  if (same(prompts, generic) || same(prompts, assistant)) {
    return buildDefaultWelcomeExamplePrompts(s);
  }
  return prompts;
}

export type AgentBrandingState = {
  agentName: string;
  agentTheme: AgentWindowTheme;
  accent: string;
  /**
   * Background for the collapsed launcher (pill / FAB) and the minimize control
   * on the open panel — separate from header accent.
   */
  collapsedLauncherBg: string;
  logoDataUrl: string | null;
  /** Keep hidden by default; legacy flag remains for backwards compatibility. */
  showNameWhenCollapsed: boolean;
  /** Three quick prompts shown below the welcome assistant message. */
  welcomeExamplePrompts: [string, string, string];
  /** Toggle footer attribution line in the widget. */
  showPoweredByConverd: boolean;
};

export const AGENT_BRANDING_DEFAULTS: AgentBrandingState = {
  agentName: "Sam",
  agentTheme: "light",
  /** Header + send button in light mode — near-black (was gray #373734). */
  accent: "#0a0a0a",
  collapsedLauncherBg: "#fffffc",
  logoDataUrl: null,
  showNameWhenCollapsed: false,
  welcomeExamplePrompts: buildDefaultWelcomeExamplePrompts(""),
  showPoweredByConverd: true,
};

const LEGACY_AUTO_DARK_LAUNCHER = "#1f1f22";

/**
 * Onboarding / add-org used to force dark + `#1f1f22`. Reset to light defaults on load so
 * the widget stays white mode unless the user explicitly picks dark in branding.
 */
export function migrateLegacyAutoDarkBranding(
  branding: AgentBrandingState,
): AgentBrandingState {
  if (
    branding.agentTheme === "dark" &&
    branding.collapsedLauncherBg.trim().toLowerCase() === LEGACY_AUTO_DARK_LAUNCHER
  ) {
    return {
      ...branding,
      agentTheme: "light",
      collapsedLauncherBg: AGENT_BRANDING_DEFAULTS.collapsedLauncherBg,
    };
  }
  return branding;
}

function normalizeBrandingFromParsed(
  parsed: Partial<AgentBrandingState>,
): AgentBrandingState {
  const agentTheme =
    parsed.agentTheme === "dark" || parsed.agentTheme === "light"
      ? parsed.agentTheme
      : AGENT_BRANDING_DEFAULTS.agentTheme;
  const collapsedLauncherFallback =
    agentTheme === "dark" ? "#3a3a3e" : "#fffffc";
  const normalizedAgentName =
    typeof parsed.agentName === "string" && parsed.agentName.trim()
      ? parsed.agentName.trim()
      : AGENT_BRANDING_DEFAULTS.agentName;
  const companyHint = readSessionCompanyName();
  const promptSubject =
    companyHint ||
    (normalizedAgentName !== AGENT_BRANDING_DEFAULTS.agentName
      ? normalizedAgentName
      : "");
  const promptDefaults = buildDefaultWelcomeExamplePrompts(promptSubject);
  const parsedPrompts = Array.isArray(parsed.welcomeExamplePrompts)
    ? parsed.welcomeExamplePrompts
    : null;
  const isLegacyGermanDefaults =
    parsedPrompts?.[0] === "Wie kann mir XY helfen?" &&
    parsedPrompts?.[1] === "Was kostet es?" &&
    parsedPrompts?.[2] === "Was ist an XY besonders?";
  const isLegacyEnglishDefaults =
    parsedPrompts?.[0] === "How can XY help me?" &&
    parsedPrompts?.[1] === "How much does it cost?" &&
    parsedPrompts?.[2] === "What makes XY special?";
  const assistantDefaults = buildDefaultWelcomeExamplePrompts("Assistant");
  const genericDefaults = buildDefaultWelcomeExamplePrompts("");
  const isLegacyAssistantDefaults =
    parsedPrompts?.[0] === assistantDefaults[0] &&
    parsedPrompts?.[1] === assistantDefaults[1] &&
    parsedPrompts?.[2] === assistantDefaults[2];
  const isGenericDefaults =
    parsedPrompts?.[0] === genericDefaults[0] &&
    parsedPrompts?.[1] === genericDefaults[1] &&
    parsedPrompts?.[2] === genericDefaults[2];
  const shouldResetPrompts =
    isLegacyGermanDefaults ||
    isLegacyEnglishDefaults ||
    isLegacyAssistantDefaults ||
    (isGenericDefaults && Boolean(promptSubject.trim()));
  const welcomeExamplePrompts: [string, string, string] = shouldResetPrompts
    ? promptDefaults
    : [
        typeof parsedPrompts?.[0] === "string" && parsedPrompts[0].trim()
          ? parsedPrompts[0].trim()
          : promptDefaults[0],
        typeof parsedPrompts?.[1] === "string" && parsedPrompts[1].trim()
          ? parsedPrompts[1].trim()
          : promptDefaults[1],
        typeof parsedPrompts?.[2] === "string" && parsedPrompts[2].trim()
          ? parsedPrompts[2].trim()
          : promptDefaults[2],
      ];
  return {
    agentName: normalizedAgentName,
    agentTheme,
    accent:
      typeof parsed.accent === "string" && /^#[0-9A-Fa-f]{6}$/.test(parsed.accent)
        ? parsed.accent
        : AGENT_BRANDING_DEFAULTS.accent,
    collapsedLauncherBg:
      typeof parsed.collapsedLauncherBg === "string" &&
      /^#[0-9A-Fa-f]{6}$/.test(parsed.collapsedLauncherBg)
        ? parsed.collapsedLauncherBg
        : collapsedLauncherFallback,
    logoDataUrl:
      typeof parsed.logoDataUrl === "string" && parsed.logoDataUrl.startsWith("data:")
        ? parsed.logoDataUrl
        : null,
    showNameWhenCollapsed: false,
    welcomeExamplePrompts,
    showPoweredByConverd:
      parsed.showPoweredByConverd === false
        ? false
        : AGENT_BRANDING_DEFAULTS.showPoweredByConverd,
  };
}

type SaveBrandingOptions = {
  dispatchEvent?: boolean;
};

export function loadBranding(): AgentBrandingState {
  if (typeof window === "undefined") return AGENT_BRANDING_DEFAULTS;
  if (getSessionCacheOwnerUserId() === null) {
    return {
      ...AGENT_BRANDING_DEFAULTS,
      welcomeExamplePrompts: buildDefaultWelcomeExamplePrompts(""),
    };
  }
  const cached = getSessionBranding();
  if (!cached) {
    const companyHint = readSessionCompanyName();
    return {
      ...AGENT_BRANDING_DEFAULTS,
      welcomeExamplePrompts: buildDefaultWelcomeExamplePrompts(companyHint),
    };
  }
  try {
    return normalizeBrandingFromParsed(cached);
  } catch {
    return AGENT_BRANDING_DEFAULTS;
  }
}

export function saveBranding(
  state: AgentBrandingState,
  options?: SaveBrandingOptions,
) {
  setSessionBranding(state);
  if (options?.dispatchEvent !== false && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("converd:branding-updated", { detail: state }));
  }
}

export function hexLuminance(hex: string): number {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
