/**
 * In-memory agent state for the signed-in session. Source of truth is Supabase (`user_settings`);
 * this cache replaces legacy `localStorage` so different accounts on the same browser never share data.
 */

import type { AgentBrandingState } from "@/lib/agent-branding";
import type { AgentResourceFile } from "@/lib/agent-resource-files";
import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import type { AgentToneState } from "@/lib/agent-tone";
import type {
  AgentTriggersState,
  ConverdUserData,
  ProfileStored,
} from "@/lib/user-data";

/** Keys we used to persist under; cleared on hydrate / logout so old data cannot leak across users. */
/** Widget trigger / session heuristics in `sessionStorage` — clear on dashboard entry so accounts never share behavior. */
export const CONVERD_SESSION_STORAGE_KEYS = [
  "converd-trigger-fired-rule-ids",
  "converd-trigger-opened",
  "converd-pages-visited",
  "converd-session-start",
] as const;

export const CONVERD_LEGACY_LOCAL_STORAGE_KEYS = [
  "converd-profile",
  "converd-agent-branding",
  "converd-agent-tone",
  "converd-site-knowledge",
  "converd-agent-resource-files",
  "converd-agent-triggers",
  "converd.knowledgeAlerts.ignoredSnapshot",
] as const;

/**
 * Supabase `auth.users.id` for the in-memory rows below. Null after clear or before any stamped apply.
 * Prevents applying stale `/api/user-data` from a previous session after account switch (in-flight fetch).
 */
let sessionCacheOwnerUserId: string | null = null;

let profile: ProfileStored | null = null;
let branding: AgentBrandingState | null = null;
let tone: AgentToneState | null = null;
let triggers: AgentTriggersState | null = null;
let siteKnowledge: SiteKnowledgeState | null = null;
let resourceFiles: AgentResourceFile[] | null = null;
/** Dismissed knowledge-gap alert snapshot for this session only (replaces localStorage). */
let knowledgeAlertsIgnoredSnapshot: string | null = null;

function deepCloneTriggers(t: AgentTriggersState): AgentTriggersState {
  return {
    ...t,
    pageRules: t.pageRules.map((r) => ({ ...r })),
  };
}

export function clearLegacyConverdLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of CONVERD_LEGACY_LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}

export function clearConverdSessionStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of CONVERD_SESSION_STORAGE_KEYS) {
      sessionStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}

export function clearAgentSessionCache(): void {
  sessionCacheOwnerUserId = null;
  profile = null;
  branding = null;
  tone = null;
  triggers = null;
  siteKnowledge = null;
  resourceFiles = null;
  knowledgeAlertsIgnoredSnapshot = null;
}

export function getSessionCacheOwnerUserId(): string | null {
  return sessionCacheOwnerUserId;
}

/**
 * Replace session cache from a `/api/user-data` payload (already normalized).
 * `ownerUserId` must match the authenticated user at apply time (see `fetchUserDataWithOwner`).
 */
export function applyConverdUserDataToSessionCache(
  data: ConverdUserData,
  ownerUserId: string,
): void {
  profile = { ...data.profile };
  branding = { ...data.branding };
  tone = { ...data.tone };
  triggers = deepCloneTriggers(data.triggers);
  try {
    siteKnowledge = data.siteKnowledge
      ? (JSON.parse(JSON.stringify(data.siteKnowledge)) as SiteKnowledgeState)
      : null;
  } catch {
    siteKnowledge = data.siteKnowledge ? { ...data.siteKnowledge } : null;
  }
  resourceFiles = data.resourceFiles.map((f) => ({ ...f }));
  sessionCacheOwnerUserId = ownerUserId;
}

export function getSessionProfile(): ProfileStored | null {
  return profile ? { ...profile } : null;
}

export function setSessionProfile(next: ProfileStored): void {
  profile = { ...next };
}

export function getSessionBranding(): AgentBrandingState | null {
  return branding ? { ...branding } : null;
}

export function setSessionBranding(next: AgentBrandingState): void {
  branding = { ...next };
}

export function getSessionTone(): AgentToneState | null {
  return tone ? { ...tone } : null;
}

export function setSessionTone(next: AgentToneState): void {
  tone = { ...next };
}

export function getSessionTriggers(): AgentTriggersState | null {
  return triggers ? deepCloneTriggers(triggers) : null;
}

export function setSessionTriggers(next: AgentTriggersState): void {
  triggers = deepCloneTriggers(next);
}

export function getSessionSiteKnowledge(): SiteKnowledgeState | null {
  return siteKnowledge ? { ...siteKnowledge } : null;
}

export function setSessionSiteKnowledge(next: SiteKnowledgeState | null): void {
  siteKnowledge = next ? { ...next } : null;
}

export function getSessionResourceFiles(): AgentResourceFile[] | null {
  return resourceFiles ? resourceFiles.map((f) => ({ ...f })) : null;
}

export function setSessionResourceFiles(next: AgentResourceFile[]): void {
  resourceFiles = next.map((f) => ({ ...f }));
}

export function getKnowledgeAlertsIgnoredSnapshot(): string | null {
  return knowledgeAlertsIgnoredSnapshot;
}

export function setKnowledgeAlertsIgnoredSnapshot(key: string | null): void {
  knowledgeAlertsIgnoredSnapshot = key;
}
