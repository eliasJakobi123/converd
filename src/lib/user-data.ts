import {
  AGENT_BRANDING_DEFAULTS,
  migrateLegacyAutoDarkBranding,
  type AgentBrandingState,
} from "@/lib/agent-branding";
import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import type { AgentResourceFile } from "@/lib/agent-resource-files";
import { AGENT_TONE_DEFAULTS, type AgentToneState } from "@/lib/agent-tone";

export type PageTriggerRule = {
  id: string;
  path: string;
  seconds: number;
  firstMessage: string;
  scrollDepthEnabled: boolean;
  scrollDepthPercent: number;
  aiSuggested?: boolean;
};

export type AgentTriggersState = {
  pageRules: PageTriggerRule[];
  exitIntentEnabled: boolean;
  exitIntentMessage: string;
  oncePerSession: boolean;
  dontOpenOnMobile: boolean;
  /**
   * When true (default), the dashboard uses the standard/AI trigger preset for page rules.
   * When false, only user-owned rules (non-`aiSuggested`) are kept and saved.
   */
  useStandardTriggers?: boolean;
};

export const AGENT_TRIGGERS_DEFAULTS: AgentTriggersState = {
  pageRules: [
    {
      id: "seed-pricing",
      path: "/pricing",
      seconds: 15,
      firstMessage: "Any questions about pricing? I can help.",
      scrollDepthEnabled: false,
      scrollDepthPercent: 60,
      aiSuggested: true,
    },
    {
      id: "seed-features",
      path: "/features",
      seconds: 20,
      firstMessage: "Want me to show you how this works for you?",
      scrollDepthEnabled: false,
      scrollDepthPercent: 60,
      aiSuggested: true,
    },
  ],
  exitIntentEnabled: false,
  exitIntentMessage: "Before you go — what was missing?",
  oncePerSession: true,
  dontOpenOnMobile: false,
  useStandardTriggers: true,
};

export type ProfileStored = {
  name: string;
  email: string;
  companyName: string;
  companyWebsite: string;
};

export const PROFILE_DEFAULTS: ProfileStored = {
  name: "",
  email: "",
  companyName: "",
  companyWebsite: "",
};

export type OverviewData = {
  kpi: {
    conversations: { value: number; deltaPct: number; label: string };
    messages: { value: number; deltaPct: number; label: string };
    avgDuration: { display: string; deltaPct: number; label: string };
  };
  questionCategories: { name: string; value: number }[];
  objectionCategories: { name: string; count: number }[];
};

export const OVERVIEW_DEFAULTS: OverviewData = {
  kpi: {
    conversations: { value: 0, deltaPct: 0, label: "vs last week" },
    messages: { value: 0, deltaPct: 0, label: "vs last week" },
    avgDuration: { display: "0m 00s", deltaPct: 0, label: "vs last week" },
  },
  questionCategories: [],
  objectionCategories: [],
};

/** AI-ready compressed website + document context (Markdown). */
export type AiKnowledgeState = {
  compressed: string | null;
  updatedAt: string | null;
};

export type OnboardingStored = {
  sourceUrl: string | null;
  completedAt: string | null;
};

/**
 * Per-site agent configuration. Stored under each organization so users with
 * multiple companies keep separate branding, knowledge, triggers, etc.
 */
export type OrganizationAgentBundle = {
  onboarding: OnboardingStored;
  siteKnowledge: SiteKnowledgeState | null;
  resourceFiles: AgentResourceFile[];
  aiKnowledge: AiKnowledgeState | null;
  triggers: AgentTriggersState;
  branding: AgentBrandingState;
  tone: AgentToneState;
};

export type OrganizationStored = {
  id: string;
  /** Normalized hostname for display (e.g. example.com). */
  domain: string;
  agent: OrganizationAgentBundle;
};

export type ConverdUserData = {
  onboarding: OnboardingStored;
  siteKnowledge: SiteKnowledgeState | null;
  /** Uploaded knowledge files (text excerpts); synced with dashboard. */
  resourceFiles: AgentResourceFile[];
  /** Model-compressed site + file knowledge for widget replies. */
  aiKnowledge: AiKnowledgeState | null;
  triggers: AgentTriggersState;
  branding: AgentBrandingState;
  tone: AgentToneState;
  profile: ProfileStored;
  /** Dashboard-selected org; agent fields above mirror this org's `agent` bundle. */
  activeOrganizationId: string | null;
  organizations: OrganizationStored[];
};

export const USER_DATA_DEFAULTS: ConverdUserData = {
  onboarding: { sourceUrl: null, completedAt: null },
  siteKnowledge: null,
  resourceFiles: [],
  aiKnowledge: null,
  triggers: AGENT_TRIGGERS_DEFAULTS,
  branding: AGENT_BRANDING_DEFAULTS,
  tone: AGENT_TONE_DEFAULTS,
  profile: PROFILE_DEFAULTS,
  activeOrganizationId: null,
  organizations: [],
};

/** Sections that can be PATCHed via `/api/user-data` (excludes org metadata). */
export type UserDataSection =
  | "onboarding"
  | "siteKnowledge"
  | "resourceFiles"
  | "aiKnowledge"
  | "triggers"
  | "branding"
  | "tone"
  | "profile";

export const USER_DATA_SECTION_KEYS: readonly UserDataSection[] = [
  "onboarding",
  "siteKnowledge",
  "resourceFiles",
  "aiKnowledge",
  "triggers",
  "branding",
  "tone",
  "profile",
];

function newOrgId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `org-${crypto.randomUUID()}`;
  }
  return `org-${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;
}

/** Public id generator for new organizations (e.g. API routes). */
export function createOrganizationId(): string {
  return newOrgId();
}

function deepCloneTriggers(t: AgentTriggersState): AgentTriggersState {
  return {
    ...t,
    pageRules: t.pageRules.map((r) => ({ ...r })),
  };
}

export function emptyOrganizationAgentBundle(): OrganizationAgentBundle {
  return {
    onboarding: { ...USER_DATA_DEFAULTS.onboarding },
    siteKnowledge: null,
    resourceFiles: [],
    aiKnowledge: null,
    triggers: deepCloneTriggers(AGENT_TRIGGERS_DEFAULTS),
    branding: { ...AGENT_BRANDING_DEFAULTS },
    tone: { ...AGENT_TONE_DEFAULTS },
  };
}

export function bundleFromUserData(data: ConverdUserData): OrganizationAgentBundle {
  return {
    onboarding: { ...data.onboarding },
    siteKnowledge: data.siteKnowledge,
    resourceFiles: [...data.resourceFiles],
    aiKnowledge: data.aiKnowledge ? { ...data.aiKnowledge } : null,
    triggers: deepCloneTriggers(data.triggers),
    branding: { ...data.branding },
    tone: { ...data.tone },
  };
}

export function applyBundleToUserData(
  base: ConverdUserData,
  bundle: OrganizationAgentBundle,
): ConverdUserData {
  return {
    ...base,
    onboarding: { ...bundle.onboarding },
    siteKnowledge: bundle.siteKnowledge,
    resourceFiles: [...bundle.resourceFiles],
    aiKnowledge: bundle.aiKnowledge ? { ...bundle.aiKnowledge } : null,
    triggers: deepCloneTriggers(bundle.triggers),
    branding: { ...bundle.branding },
    tone: { ...bundle.tone },
  };
}

/** Copy current top-level agent fields into the active organization's stored bundle. */
export function syncActiveOrganizationAgent(data: ConverdUserData): ConverdUserData {
  const activeId = data.activeOrganizationId;
  if (!activeId || !data.organizations.length) return data;
  const bundle = bundleFromUserData(data);
  return {
    ...data,
    organizations: data.organizations.map((o) =>
      o.id === activeId ? { ...o, agent: bundle } : o,
    ),
  };
}

/** Matches ids from `createOrganizationId()` (`org-` + UUID). */
export const CONVERD_ORGANIZATION_ID_RE =
  /^org-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public embed/widget: pick which organization's agent bundle to use.
 * Without `organizationId`, the dashboard's active organization is used (legacy).
 * With `organizationId`, that org must exist on this account or the result is null (404).
 */
export function resolveUserDataForEmbed(
  raw: Partial<ConverdUserData> | undefined,
  organizationId: string | null | undefined,
): ConverdUserData | null {
  const base = normalizeStoredUserData(raw);
  const id = organizationId?.trim();
  if (!id) return base;
  if (!CONVERD_ORGANIZATION_ID_RE.test(id)) return null;
  const org = base.organizations.find((o) => o.id === id);
  if (!org) return null;
  const projected = applyBundleToUserData(
    { ...base, activeOrganizationId: id },
    org.agent,
  );
  return syncActiveOrganizationAgent(projected);
}

/** Normalize a URL or hostname to a stable domain label (e.g. example.com). */
export function normalizeOrganizationDomain(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  try {
    const u = /^https?:\/\//i.test(t) ? new URL(t) : new URL(`https://${t}`);
    if (!u.hostname.includes(".")) return null;
    return u.hostname.replace(/^www\./i, "") || null;
  } catch {
    return null;
  }
}

/**
 * Logo shown in widget, org switcher, and previews: prefer the crawl result in
 * `siteKnowledge` over `branding.logoDataUrl`, which often stays stale after
 * re-scraping until branding is saved again.
 */
export function resolveAgentLogoDataUrl(
  data: Pick<ConverdUserData, "branding" | "siteKnowledge">,
): string | null {
  const sk = data.siteKnowledge;
  if (sk) {
    const raw = sk.logoDataUrl;
    if (typeof raw === "string" && raw.startsWith("data:")) {
      return raw;
    }
    /* Crawl may set logo to null when none found — still allow uploaded branding logo. */
  }
  const b = data.branding.logoDataUrl;
  if (typeof b === "string" && b.startsWith("data:")) {
    return b;
  }
  return null;
}

function extractDomainForOrg(data: ConverdUserData): string {
  const raw =
    data.profile?.companyWebsite?.trim() ||
    data.siteKnowledge?.sourceUrl?.trim() ||
    "";
  if (!raw) return "default";
  try {
    const parsed = /^https?:\/\//i.test(raw)
      ? new URL(raw)
      : new URL(`https://${raw}`);
    return parsed.hostname.replace(/^www\./i, "") || "default";
  } catch {
    return (
      raw
        .replace(/^https?:\/\//i, "")
        .replace(/^www\./i, "")
        .replace(/\/.*$/, "") || "default"
    );
  }
}

/**
 * Merge DB JSON with defaults, migrate legacy flat rows into `organizations`,
 * and project the active organization's agent bundle onto the top-level fields
 * (what the dashboard and widget expect).
 */
export function normalizeStoredUserData(
  raw: Partial<ConverdUserData> | undefined,
): ConverdUserData {
  let merged: ConverdUserData = {
    ...USER_DATA_DEFAULTS,
    ...(raw ?? {}),
    profile: { ...PROFILE_DEFAULTS, ...(raw?.profile ?? {}) },
    onboarding: {
      ...USER_DATA_DEFAULTS.onboarding,
      ...(raw?.onboarding ?? {}),
    },
    triggers: {
      ...USER_DATA_DEFAULTS.triggers,
      ...(raw?.triggers ?? {}),
      pageRules:
        raw?.triggers?.pageRules ?? USER_DATA_DEFAULTS.triggers.pageRules,
      useStandardTriggers:
        typeof raw?.triggers?.useStandardTriggers === "boolean"
          ? raw.triggers.useStandardTriggers
          : true,
    },
    branding: { ...USER_DATA_DEFAULTS.branding, ...(raw?.branding ?? {}) },
    tone: { ...USER_DATA_DEFAULTS.tone, ...(raw?.tone ?? {}) },
    resourceFiles: raw?.resourceFiles ?? [],
    organizations: Array.isArray(raw?.organizations) ? raw.organizations : [],
    activeOrganizationId:
      raw?.activeOrganizationId !== undefined ? raw.activeOrganizationId : null,
  };

  if (merged.organizations.length) {
    merged = {
      ...merged,
      organizations: merged.organizations.map((o) => ({
        ...o,
        agent: {
          ...o.agent,
          branding: migrateLegacyAutoDarkBranding({
            ...AGENT_BRANDING_DEFAULTS,
            ...o.agent.branding,
          }),
        },
      })),
    };
  }

  if (!merged.organizations.length) {
    const id = newOrgId();
    merged.organizations = [
      {
        id,
        domain: extractDomainForOrg(merged),
        agent: bundleFromUserData(merged),
      },
    ];
    merged.activeOrganizationId = id;
  } else {
    let active = merged.organizations.find((o) => o.id === merged.activeOrganizationId);
    if (!active) {
      active = merged.organizations[0];
      merged.activeOrganizationId = active.id;
    }
    merged = applyBundleToUserData(merged, active.agent);
  }

  merged = {
    ...merged,
    branding: migrateLegacyAutoDarkBranding({
      ...merged.branding,
      logoDataUrl: resolveAgentLogoDataUrl(merged),
    }),
  };

  return syncActiveOrganizationAgent(merged);
}
