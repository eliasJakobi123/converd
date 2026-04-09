import {
  getSessionCacheOwnerUserId,
  getSessionTriggers,
  setSessionTriggers,
} from "@/lib/agent-session-cache";
import {
  AGENT_TRIGGERS_DEFAULTS,
  type AgentTriggersState,
  type PageTriggerRule,
} from "@/lib/user-data";

export const AGENT_TRIGGERS_STORAGE_KEY = "converd-agent-triggers";

export { AGENT_TRIGGERS_DEFAULTS };

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function loadTriggers(): AgentTriggersState {
  if (typeof window === "undefined") return AGENT_TRIGGERS_DEFAULTS;
  if (getSessionCacheOwnerUserId() === null) return AGENT_TRIGGERS_DEFAULTS;
  const cached = getSessionTriggers();
  if (!cached) return AGENT_TRIGGERS_DEFAULTS;
  try {
    const parsed = cached as Partial<AgentTriggersState>;
    let pageRules: PageTriggerRule[] = AGENT_TRIGGERS_DEFAULTS.pageRules;
    if (Array.isArray(parsed.pageRules)) {
      pageRules = parsed.pageRules
        .filter(
          (r): r is PageTriggerRule =>
            Boolean(r) &&
            typeof r === "object" &&
            typeof (r as PageTriggerRule).id === "string" &&
            typeof (r as PageTriggerRule).path === "string",
        )
        .map((r) => ({
          id: r.id,
          path: String(r.path).slice(0, 512),
          seconds: clampInt(Number(r.seconds), 1, 3600),
          firstMessage: String(r.firstMessage ?? "").slice(0, 2000),
          scrollDepthEnabled: Boolean(r.scrollDepthEnabled),
          scrollDepthPercent: clampInt(Number(r.scrollDepthPercent), 1, 100),
          aiSuggested: Boolean(r.aiSuggested),
        }));
    }
    return {
      pageRules,
      exitIntentEnabled:
        typeof parsed.exitIntentEnabled === "boolean"
          ? parsed.exitIntentEnabled
          : AGENT_TRIGGERS_DEFAULTS.exitIntentEnabled,
      exitIntentMessage:
        typeof parsed.exitIntentMessage === "string"
          ? parsed.exitIntentMessage.slice(0, 2000)
          : AGENT_TRIGGERS_DEFAULTS.exitIntentMessage,
      oncePerSession:
        typeof parsed.oncePerSession === "boolean"
          ? parsed.oncePerSession
          : AGENT_TRIGGERS_DEFAULTS.oncePerSession,
      dontOpenOnMobile:
        typeof parsed.dontOpenOnMobile === "boolean"
          ? parsed.dontOpenOnMobile
          : AGENT_TRIGGERS_DEFAULTS.dontOpenOnMobile,
      useStandardTriggers:
        typeof parsed.useStandardTriggers === "boolean"
          ? parsed.useStandardTriggers
          : true,
    };
  } catch {
    return AGENT_TRIGGERS_DEFAULTS;
  }
}

export function saveTriggers(state: AgentTriggersState) {
  setSessionTriggers(state);
}
