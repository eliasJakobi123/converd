import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import {
  normalizeTriggerPath,
  pathBasedFallbackFirstMessage,
  sanitizeTriggerFirstMessages,
} from "@/lib/trigger-first-message-sanitize";
import {
  AGENT_TRIGGERS_DEFAULTS,
  type AgentTriggersState,
  type PageTriggerRule,
} from "@/lib/user-data";

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Upper bound for page rules from crawl + AI (keep in sync with Edge `MAX_PAGE_RULES`). */
const MAX_PAGE_RULES_FROM_KNOWLEDGE = 24;

function uniquePagePathsFromKnowledge(
  knowledge: SiteKnowledgeState,
  max: number,
): Array<{ path: string; kind: string }> {
  const seen = new Set<string>();
  const out: Array<{ path: string; kind: string }> = [];
  for (const p of knowledge.pages ?? []) {
    const path = normalizeTriggerPath(String(p.path ?? "/"));
    if (seen.has(path)) continue;
    seen.add(path);
    out.push({
      path,
      kind: typeof p.kind === "string" ? p.kind : "marketing",
    });
    if (out.length >= max) break;
  }
  return out;
}

function synthesizeRuleForPath(
  path: string,
  kind: string,
  idx: number,
): PageTriggerRule {
  const slug = path.replace(/\//g, "-").replace(/^-|-$/g, "") || "home";
  return {
    id: `ai-suggested-${idx}-${slug}`,
    path,
    seconds: path === "/pricing" ? 12 : 18,
    firstMessage: pathBasedFallbackFirstMessage(path, kind),
    scrollDepthEnabled: true,
    scrollDepthPercent: path === "/pricing" ? 35 : 55,
    aiSuggested: true,
  };
}

/**
 * Models often return a single pageRule. Ensure one rule per crawled path (up to cap):
 * reuse AI copy when path matches, otherwise synthesize from path + kind.
 */
function mergeAiPageRulesWithKnowledge(
  knowledge: SiteKnowledgeState,
  aiRules: PageTriggerRule[],
): PageTriggerRule[] {
  const targets = uniquePagePathsFromKnowledge(
    knowledge,
    MAX_PAGE_RULES_FROM_KNOWLEDGE,
  );
  if (targets.length === 0) {
    return aiRules.slice(0, MAX_PAGE_RULES_FROM_KNOWLEDGE);
  }

  const aiByPath = new Map<string, PageTriggerRule>();
  for (const r of aiRules) {
    const p = normalizeTriggerPath(r.path);
    if (!aiByPath.has(p)) {
      aiByPath.set(p, { ...r, path: p, aiSuggested: true });
    }
  }

  const out: PageTriggerRule[] = [];
  let synthIdx = 0;
  for (const { path, kind } of targets) {
    const fromAi = aiByPath.get(path);
    if (fromAi) {
      out.push(fromAi);
    } else {
      out.push(synthesizeRuleForPath(path, kind, synthIdx));
      synthIdx += 1;
    }
  }
  return out;
}

/**
 * Edge / model JSON may omit fields or use wrong shapes; never pass unvalidated data to sanitize/UI.
 */
function coerceAgentTriggersFromEdge(raw: unknown): AgentTriggersState | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const pr = o.pageRules;
  if (!Array.isArray(pr)) return null;
  const pageRules: PageTriggerRule[] = [];
  for (let i = 0; i < pr.length; i++) {
    const item = pr[i];
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const path = normalizeTriggerPath(
      typeof r.path === "string" ? r.path : "/",
    );
    pageRules.push({
      id:
        typeof r.id === "string" && r.id.trim()
          ? r.id.slice(0, 256)
          : `ai-${i}-${path}`,
      path,
      seconds: clampInt(Number(r.seconds), 5, 90),
      firstMessage: String(r.firstMessage ?? ""),
      scrollDepthEnabled: Boolean(r.scrollDepthEnabled),
      scrollDepthPercent: clampInt(Number(r.scrollDepthPercent), 10, 90),
      aiSuggested: true,
    });
  }
  return {
    pageRules,
    exitIntentEnabled: false,
    exitIntentMessage: AGENT_TRIGGERS_DEFAULTS.exitIntentMessage,
    oncePerSession:
      typeof o.oncePerSession === "boolean" ? o.oncePerSession : true,
    dontOpenOnMobile:
      typeof o.dontOpenOnMobile === "boolean" ? o.dontOpenOnMobile : false,
    useStandardTriggers: true,
  };
}

export function fallbackTriggers(knowledge: SiteKnowledgeState): AgentTriggersState {
  const pages = knowledge.pages ?? [];
  const pageRules: PageTriggerRule[] = pages
    .slice(0, MAX_PAGE_RULES_FROM_KNOWLEDGE)
    .map((p, idx) => {
    const pathname = (() => {
      try {
        return new URL(p.path).pathname || "/";
      } catch {
        return "/";
      }
    })();
    return {
      id: `ai-fallback-${idx}-${pathname}`,
      path: pathname,
      seconds: pathname === "/pricing" ? 10 : 18,
      firstMessage: pathBasedFallbackFirstMessage(pathname, p.kind),
      scrollDepthEnabled: true,
      scrollDepthPercent: pathname === "/pricing" ? 35 : 55,
      aiSuggested: true,
    };
  });
  return sanitizeTriggerFirstMessages(knowledge, {
    pageRules,
    exitIntentEnabled: false,
    exitIntentMessage: AGENT_TRIGGERS_DEFAULTS.exitIntentMessage,
    oncePerSession: true,
    dontOpenOnMobile: false,
    useStandardTriggers: true,
  });
}

export async function suggestTriggers(
  userId: string,
  knowledge: SiteKnowledgeState,
): Promise<{ data: AgentTriggersState; source: "edge-ai" | "fallback" }> {
  const edgeUrl = process.env.SUPABASE_EDGE_TRIGGER_CONFIG_URL;
  const edgeToken = process.env.SUPABASE_EDGE_TRIGGER_CONFIG_TOKEN;
  if (!edgeUrl || !edgeToken) {
    return { data: fallbackTriggers(knowledge), source: "fallback" };
  }
  try {
    const res = await fetch(edgeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${edgeToken}`,
      },
      body: JSON.stringify({
        userId,
        knowledge,
      }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) {
      return { data: fallbackTriggers(knowledge), source: "fallback" };
    }
    const edgeBody = (await res.json()) as { data?: AgentTriggersState };
    const coerced = coerceAgentTriggersFromEdge(edgeBody.data);
    const pages = knowledge.pages ?? [];
    if (
      !coerced ||
      (coerced.pageRules.length === 0 && pages.length > 0)
    ) {
      return { data: fallbackTriggers(knowledge), source: "fallback" };
    }
    const pageRules =
      pages.length > 0
        ? mergeAiPageRulesWithKnowledge(knowledge, coerced.pageRules)
        : coerced.pageRules.slice(0, MAX_PAGE_RULES_FROM_KNOWLEDGE);
    return {
      data: sanitizeTriggerFirstMessages(knowledge, {
        ...coerced,
        pageRules,
        useStandardTriggers: true,
      }),
      source: "edge-ai",
    };
  } catch {
    return { data: fallbackTriggers(knowledge), source: "fallback" };
  }
}

