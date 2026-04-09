import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import type { AgentTriggersState, PageTriggerRule } from "@/lib/user-data";

const MAX_FIRST_LEN = 100;
const MAX_EXIT_LEN = 130;

export function normalizeTriggerPath(raw: string): string {
  const t = raw.trim();
  try {
    const u = new URL(t);
    let p = u.pathname || "/";
    p = p.replace(/\/+$/, "") || "/";
    return p;
  } catch {
    const noQuery = t.split("?")[0] ?? t;
    let p = noQuery.trim();
    if (!p.startsWith("/")) p = `/${p}`;
    p = p.replace(/\/+$/, "") || "/";
    return p;
  }
}

function findPageForPath(
  knowledge: SiteKnowledgeState,
  rulePath: string,
): { title: string; kind: string } | undefined {
  const want = normalizeTriggerPath(rulePath);
  for (const pg of knowledge.pages ?? []) {
    if (normalizeTriggerPath(pg.path) === want) {
      return { title: pg.title ?? "", kind: pg.kind ?? "marketing" };
    }
  }
  return undefined;
}

/** Openers without quoting page SEO titles — used for fallbacks and replacements. */
export function pathBasedFallbackFirstMessage(pathname: string, kind: string): string {
  const p = pathname.toLowerCase();
  if (p === "/pricing" || p.endsWith("/pricing")) {
    return "Want help choosing the right plan?";
  }
  if (p.includes("contact")) {
    return "Anything you want to clarify before you reach out?";
  }
  if (p.includes("feature") || p.includes("product")) {
    return "Want a quick walkthrough of anything on this page?";
  }
  if (p.includes("about")) {
    return "Wondering how we work or who we are?";
  }
  if (p.includes("blog") || p.includes("news")) {
    return "Want more detail on anything you read here?";
  }
  if (kind === "legal") {
    return "Need a plain-language pointer on anything here?";
  }
  if (kind === "support" || p.includes("help") || p.includes("faq")) {
    return "Stuck on something? I can point you in the right direction.";
  }
  if (kind === "conversion") {
    return "Anything you’d like to double-check before you decide?";
  }
  return "Anything we can clear up for you on this page?";
}

function collapseWs(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function messageEchoesSeoTitle(msg: string, title: string): boolean {
  const t = title.trim();
  if (t.length < 14) return false;
  const m = collapseWs(msg);
  const tn = collapseWs(t);
  if (m.includes(tn)) return true;
  if (/[|–—]/.test(t) && m.includes(tn.split(/[|–—]/)[0]?.trim() ?? "")) {
    const head = (tn.split(/[|–—]/)[0] ?? "").trim();
    if (head.length >= 12 && m.includes(head)) return true;
  }
  const chunk = tn.slice(0, Math.min(48, tn.length));
  if (chunk.length >= 22 && m.includes(chunk)) return true;
  return false;
}

function looksLikeSeoTitleDumpInMessage(msg: string): boolean {
  if (msg.includes("|")) return true;
  if (/\s[–—]\s/.test(msg) && msg.length > 55) return true;
  if (/\s&\s/.test(msg) && msg.length > 70) return true;
  return false;
}

function isNeedHelpWithLongTemplate(msg: string): boolean {
  const s = msg.trim();
  if (!/^need help with\s+/i.test(s)) return false;
  /** Verbose “Need help with …?” almost always means title/SEO paste. */
  return s.length > 46;
}

/** Same failure mode as “Need help with …?” but different wording. */
function isLongTitleEchoOpener(msg: string): boolean {
  const s = msg.trim();
  if (s.length <= 46) return false;
  return (
    /^questions about\s+/i.test(s) ||
    /^curious about\s+/i.test(s) ||
    /^want to know more about\s+/i.test(s) ||
    /^looking for help with\s+/i.test(s)
  );
}

function shouldReplaceFirstMessage(msg: string, pageTitle: string): boolean {
  const s = msg.trim();
  if (!s) return true;
  if (s.length > MAX_FIRST_LEN) return true;
  if (looksLikeSeoTitleDumpInMessage(s)) return true;
  if (isNeedHelpWithLongTemplate(s)) return true;
  if (isLongTitleEchoOpener(s)) return true;
  if (pageTitle && messageEchoesSeoTitle(s, pageTitle)) return true;
  return false;
}

/** Exit lines may use an em dash (“Before you go — …”); avoid the subtitle heuristic used for firstMessage. */
function looksLikeSeoDumpForExitOnly(msg: string): boolean {
  if (msg.includes("|")) return true;
  if (/\s&\s/.test(msg) && msg.length > 70) return true;
  return false;
}

function shouldReplaceExitMessage(msg: string): boolean {
  const s = msg.trim();
  if (!s) return true;
  if (s.length > MAX_EXIT_LEN) return true;
  if (looksLikeSeoDumpForExitOnly(s)) return true;
  return false;
}

const DEFAULT_EXIT =
  "Before you go — is there anything you still wanted to know?";

/**
 * Strips “Need help with <full SEO title>?” style lines and other title-echoing openers
 * so widget triggers stay short and human.
 */
export function sanitizeTriggerFirstMessages(
  knowledge: SiteKnowledgeState,
  state: AgentTriggersState,
): AgentTriggersState {
  const rulesIn = Array.isArray(state.pageRules) ? state.pageRules : [];
  const pageRules: PageTriggerRule[] = rulesIn.map((rule) => {
    const path = normalizeTriggerPath(String(rule.path ?? "/"));
    const meta = findPageForPath(knowledge, path);
    const title = meta?.title ?? "";
    const kind = meta?.kind ?? "marketing";
    let firstMessage = String(rule.firstMessage ?? "");
    if (shouldReplaceFirstMessage(firstMessage, title)) {
      firstMessage = pathBasedFallbackFirstMessage(path, kind);
    } else {
      firstMessage = firstMessage.slice(0, MAX_FIRST_LEN);
    }
    return { ...rule, path, firstMessage };
  });

  let exitIntentMessage = String(state.exitIntentMessage ?? "");
  if (shouldReplaceExitMessage(exitIntentMessage)) {
    exitIntentMessage = DEFAULT_EXIT;
  } else {
    exitIntentMessage = exitIntentMessage.slice(0, MAX_EXIT_LEN);
  }

  return {
    ...state,
    pageRules,
    exitIntentMessage,
    exitIntentEnabled:
      typeof state.exitIntentEnabled === "boolean"
        ? state.exitIntentEnabled
        : false,
    oncePerSession:
      typeof state.oncePerSession === "boolean" ? state.oncePerSession : true,
    dontOpenOnMobile:
      typeof state.dontOpenOnMobile === "boolean" ? state.dontOpenOnMobile : false,
  };
}
