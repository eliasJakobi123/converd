import {
  getSessionSiteKnowledge,
  setSessionSiteKnowledge,
} from "@/lib/agent-session-cache";

export const SITE_KNOWLEDGE_STORAGE_KEY = "converd-site-knowledge";

export type PageKind = "marketing" | "conversion" | "legal" | "support";

export type SitePageSummary = {
  path: string;
  title: string;
  kind: PageKind;
};

export type SiteKnowledgeSignal = {
  id: string;
  label: string;
  summary: string;
};

export type ScrapedPageText = {
  path: string;
  title: string;
  text: string;
};

export type SiteKnowledgeState = {
  sourceUrl: string;
  analyzedAt: string;
  pages: SitePageSummary[];
  signals: SiteKnowledgeSignal[];
  companyName?: string;
  brandColor?: string | null;
  logoDataUrl?: string | null;
  /** Raw page text from crawl (for AI compression). Omitted on older records. */
  scrapedPages?: ScrapedPageText[];
};

const SIGNALS: SiteKnowledgeSignal[] = [
  {
    id: "structure",
    label: "Page structure",
    summary:
      "Navigation, main sections, and heading hierarchy were detected so the agent knows where visitors are on the site.",
  },
  {
    id: "context",
    label: "Context & copy",
    summary:
      "Public body text, lists, and CTAs are included so replies match the actual page content.",
  },
  {
    id: "offer",
    label: "Offer",
    summary:
      "Value props, product highlights, and differentiators were distilled into a compact knowledge model.",
  },
  {
    id: "pricing",
    label: "Pricing & plans",
    summary:
      "Pricing pages and plan descriptions were captured where reachable without signing in.",
  },
  {
    id: "branding",
    label: "Branding",
    summary:
      "Visual cues (e.g. accent colors, look and feel) and site tone inform how the chat presents itself.",
  },
];

/**
 * UI/demo only — **never** invent subpaths. Real crawls come from `/api/site-scrape`.
 */
export function buildSiteKnowledgeFromUrl(sourceUrl: string): SiteKnowledgeState {
  const u = new URL(sourceUrl);
  const host = u.hostname.replace(/^www\./, "");
  const home = u.origin.endsWith("/") ? u.origin.slice(0, -1) : u.origin;
  return {
    sourceUrl: u.href,
    analyzedAt: new Date().toISOString(),
    pages: [{ path: `${home}/`, title: `Home · ${host}`, kind: "marketing" }],
    signals: SIGNALS.map((s) => ({ ...s })),
  };
}

export function persistSiteKnowledge(state: SiteKnowledgeState): SiteKnowledgeState | null {
  if (typeof window === "undefined") return null;
  try {
    const copy = JSON.parse(JSON.stringify(state)) as SiteKnowledgeState;
    setSessionSiteKnowledge(copy);
    return copy;
  } catch {
    return null;
  }
}

export function loadSiteKnowledge(): SiteKnowledgeState | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = getSessionSiteKnowledge() as
      | (Partial<SiteKnowledgeState> & { indexedAt?: string })
      | null;
    if (!parsed) return null;
    if (
      typeof parsed.sourceUrl !== "string" ||
      !Array.isArray(parsed.pages) ||
      !Array.isArray(parsed.signals)
    ) {
      return null;
    }
    const analyzedAt =
      typeof parsed.analyzedAt === "string"
        ? parsed.analyzedAt
        : typeof parsed.indexedAt === "string"
          ? parsed.indexedAt
          : null;
    if (!analyzedAt) return null;
    const scrapedPages = Array.isArray(parsed.scrapedPages)
      ? (parsed.scrapedPages as ScrapedPageText[]).filter(
          (p) =>
            p &&
            typeof p.path === "string" &&
            typeof p.title === "string" &&
            typeof p.text === "string",
        )
      : undefined;

    return {
      sourceUrl: parsed.sourceUrl,
      analyzedAt,
      pages: parsed.pages as SitePageSummary[],
      signals: parsed.signals as SiteKnowledgeSignal[],
      companyName:
        typeof parsed.companyName === "string" ? parsed.companyName : undefined,
      brandColor:
        typeof parsed.brandColor === "string" ? parsed.brandColor : null,
      logoDataUrl:
        typeof parsed.logoDataUrl === "string" ? parsed.logoDataUrl : null,
      ...(scrapedPages?.length ? { scrapedPages } : {}),
    };
  } catch {
    return null;
  }
}

export function clearSiteKnowledge(): void {
  if (typeof window === "undefined") return;
  setSessionSiteKnowledge(null);
}
