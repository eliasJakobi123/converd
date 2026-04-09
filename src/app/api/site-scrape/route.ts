/**
 * Site scraper: **custom in-app crawler** — Node `fetch()` + string/regex HTML parsing
 * (no Playwright, Puppeteer, ScrapingBee, Firecrawl, or other third-party scraper APIs).
 * Sitemaps (incl. nested), normalized URLs, internal links (+ data-href), JSON-LD @graph,
 * meta/OG tags, block-aware text extraction, and heuristic price snippets — all server-side.
 */
import { NextResponse } from "next/server";
import {
  fetchPublicHtmlPage,
  normalizePublicSiteUrl,
  PUBLIC_SITE_FETCH_HEADERS,
} from "@/lib/public-site-fetch";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  PageKind,
  SiteKnowledgeSignal,
  SiteKnowledgeState,
  SitePageSummary,
} from "@/lib/agent-site-knowledge";

/** Vercel / long crawls (sitemap BFS + many pages). */
export const maxDuration = 300;

type ScrapedPage = {
  url: string;
  title: string;
  text: string;
  html: string;
};

/** Hard cap per crawl — large sites may hit this; sitemap + priority URLs are queued first. */
const MAX_PAGES = 400;
const MAX_DEPTH = 6;
const CRAWL_CONCURRENCY = 8;
const FETCH_TIMEOUT_MS = 9000;
/** Default visible-text budget per URL (raised; old 6k often cut off pricing tables). */
const MAX_TEXT_DEFAULT = 18_000;
/** Pricing/plan/checkout pages — large; must fit Next.js __NEXT_DATA__ and similar JSON. */
const MAX_TEXT_PRICING = 140_000;
/** Max chars from a single hydration script (Next/Nuxt JSON). */
const MAX_HYDRATION_SCRIPT_CHARS = 200_000;

const SIGNALS: SiteKnowledgeSignal[] = [
  {
    id: "structure",
    label: "Page structure",
    summary:
      "Navigation, key sections, and page hierarchy were detected from public pages.",
  },
  {
    id: "context",
    label: "Context & copy",
    summary:
      "Visible headlines and body copy were extracted so replies match site language.",
  },
  {
    id: "offer",
    label: "Offer",
    summary:
      "Value props and product positioning were taken from visible page copy.",
  },
  {
    id: "pricing",
    label: "Pricing & plans",
    summary:
      "Pricing and package references were captured where present on public URLs.",
  },
  {
    id: "branding",
    label: "Branding",
    summary:
      "Tone and wording patterns were observed to align the assistant with your brand voice.",
  },
];

/** Same host only; strip hash; trim trailing slash (except `/`) so `/a` and `/a/` dedupe. */
function normalizeCrawlUrl(raw: string, origin: string): string | null {
  try {
    const resolved = new URL(raw.trim(), origin);
    if (resolved.origin !== new URL(origin).origin) return null;
    if (!/^https?:$/i.test(resolved.protocol)) return null;
    resolved.hash = "";
    if (resolved.pathname.length > 1 && resolved.pathname.endsWith("/")) {
      resolved.pathname = resolved.pathname.slice(0, -1);
    }
    return resolved.href;
  } catch {
    return null;
  }
}

function isSkippableAssetPath(pathname: string): boolean {
  return /\.(jpe?g|png|gif|webp|svg|ico|css|js|mjs|map|woff2?|ttf|eot|pdf|zip|mp4|webm|mp3|avif)(\?|$)/i.test(
    pathname,
  );
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number.parseInt(n, 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return "";
      try {
        return String.fromCodePoint(code);
      } catch {
        return "";
      }
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = Number.parseInt(h, 16);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return "";
      try {
        return String.fromCodePoint(code);
      } catch {
        return "";
      }
    })
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

/** Block boundaries preserved — better for headings, lists, and pricing blocks than a single space blob. */
function htmlToReadableText(html: string): string {
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  s = s.replace(/<\/(p|div|h[1-6]|li|tr|td|th|section|article|header|footer|blockquote|main|table)>/gi, "\n");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");
  s = decodeHtmlEntities(s);
  s = s.replace(/[ \t\f\v]+/g, " ");
  s = s.replace(/\n[ \t]+/g, "\n");
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

/** Paths where pricing/plans usually live — fetch more text than generic marketing pages. */
function isLikelyPricingPath(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return /(pricing|price|plan|plans|subscription|subscribe|checkout|buy|cart|offer|cost|costs|fees|package|packages|preis|preise|kosten|tarif|tarife|abonnement|billing)/.test(
    p,
  );
}

/** Drop standalone Review / rating schema nodes — they are often widgets or unrelated noise. */
function isJsonLdReviewNoiseNode(node: unknown): boolean {
  if (!node || typeof node !== "object" || Array.isArray(node)) return false;
  const o = node as Record<string, unknown>;
  const raw = o["@type"];
  const types = (Array.isArray(raw) ? raw : [raw]).map((t) =>
    String(t ?? "")
      .toLowerCase()
      .trim(),
  );
  return types.some(
    (t) =>
      t === "review" ||
      t === "aggregaterating" ||
      t === "rating" ||
      t.endsWith("review") ||
      (t.includes("review") && !t.includes("product")),
  );
}

/**
 * Pull Product/Offer/Subscription hints from JSON-LD (many SaaS sites expose prices only here).
 * Omits Review-only blocks to reduce third-party / hallucination-prone rating text in the corpus.
 */
function jsonLdBlockToStrings(parsed: unknown): string[] {
  const out: string[] = [];
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const o = parsed as Record<string, unknown>;
    if (Array.isArray(o["@graph"])) {
      for (const node of o["@graph"]) {
        if (isJsonLdReviewNoiseNode(node)) continue;
        const s = JSON.stringify(node);
        if (/price|offer|product|subscription|aggregateoffer|pricecurrency|cost|sku/i.test(s)) {
          out.push(s.slice(0, 12_000));
        }
      }
      /** Do not fall through to full JSON — it would re-include Review nodes we dropped. */
      return out;
    }
  }
  if (isJsonLdReviewNoiseNode(parsed)) return [];
  const compact = JSON.stringify(parsed);
  if (/price|offer|product|subscription|aggregateoffer|pricecurrency|cost|@graph/i.test(compact)) {
    out.push(compact.slice(0, 12_000));
  }
  return out;
}

function extractJsonLdCommerceSnippets(html: string): string {
  const out: string[] = [];
  for (const m of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    const raw = m[1]?.trim();
    if (!raw) continue;
    if (!/price|offer|product|subscription|aggregateoffer|pricecurrency|cost|@graph/i.test(raw)) {
      continue;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      out.push(...jsonLdBlockToStrings(parsed));
    } catch {
      if (/price|offer|product/i.test(raw)) out.push(raw.slice(0, 12_000));
    }
  }
  return out.filter(Boolean).join("\n");
}

/**
 * Many SPAs render prices only in attributes, JSON blobs, or minified markup — catch those even when
 * visible body text looks empty of pricing.
 */
function extractPriceAndPlanSignalsFromHtml(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const out: string[] = [];
  const push = (s: string) => {
    const t = s.trim();
    if (t && t.length < 180) out.push(t);
  };
  for (const m of stripped.matchAll(
    /\b(?:data-price|data-amount|data-cost|data-value|data-plan|data-billing|data-tier)=["']([^"']+)["']/gi,
  )) {
    push(`attr: ${m[1]}`);
  }
  for (const m of stripped.matchAll(
    /content=["']([^"']*(?:€|£|\$|USD|EUR|\/mo|\/month|\/yr|monthly|annually)[^"']*)["']/gi,
  )) {
    push(`content: ${m[1]?.slice(0, 120)}`);
  }
  for (const m of stripped.matchAll(/"price"\s*:\s*"?([\d.]+)"?/gi)) {
    push(`json price: ${m[1]}`);
  }
  for (const m of stripped.matchAll(/"amount"\s*:\s*"?([\d.]+)"?/gi)) {
    push(`json amount: ${m[1]}`);
  }
  const money =
    /\b(?:€|£|\$|USD|EUR|GBP|CHF|INR|₹)\s*[\d][\d.,]*|[\d][\d.,]*\s*(?:€|£|\$|USD|EUR)(?:\s*\/\s*(?:mo|month|yr|year))?\b|\b\d+(?:[.,]\d+)?\s*(?:\/(?:mo|month|yr|year)|per\s+(?:month|year|seat|user))\b/gi;
  const seen = new Set<string>();
  let mm: RegExpExecArray | null;
  while ((mm = money.exec(stripped))) {
    const v = mm[0].trim();
    if (v.length >= 2 && v.length < 130 && !seen.has(v)) {
      seen.add(v);
      push(v);
    }
  }
  if (!out.length) return "";
  return out.slice(0, 100).join("\n");
}

/**
 * React/Next/Vue/Nuxt often put **all page props (including pricing)** in a JSON script.
 * Our visible-text path removes scripts, so without this block the model never sees those numbers.
 */
function extractFrameworkHydrationPayloads(html: string, pathname: string): string {
  const parts: string[] = [];
  const pricingPath = isLikelyPricingPath(pathname);
  const commerceHint =
    /price|pricing|plan|tier|subscription|billing|amount|currency|stripe|checkout|sku|product|cost|fee|\/mo|per month/i;

  for (const m of html.matchAll(/<script[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1]?.trim();
    if (!raw || raw.length < 40) continue;
    if (!pricingPath && !commerceHint.test(raw)) continue;
    parts.push(
      `[Next.js __NEXT_DATA__ — server props; often includes plans/pricing]\n${raw.slice(0, MAX_HYDRATION_SCRIPT_CHARS)}`,
    );
  }

  for (const m of html.matchAll(/<script[^>]*\bid=["']__NUXT__["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1]?.trim();
    if (!raw || raw.length < 40) continue;
    if (!pricingPath && !commerceHint.test(raw)) continue;
    parts.push(`[Nuxt embedded data]\n${raw.slice(0, 120_000)}`);
  }

  for (const m of html.matchAll(
    /<script[^>]+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    const fullTag = m[0] ?? "";
    if (/ld\+json/i.test(fullTag) || /__NEXT_DATA__|__NUXT__/i.test(fullTag)) continue;
    const raw = m[1]?.trim();
    if (!raw || raw.length < 30) continue;
    if (!pricingPath && !commerceHint.test(raw)) continue;
    parts.push(`[application/json script]\n${raw.slice(0, 80_000)}`);
  }

  for (const m of html.matchAll(/<script[^>]*\bid=["']__remixContext__["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1]?.trim();
    if (!raw || raw.length < 40) continue;
    if (!pricingPath && !commerceHint.test(raw)) continue;
    parts.push(`[Remix __remixContext]\n${raw.slice(0, 120_000)}`);
  }

  return parts.filter(Boolean).join("\n\n");
}

function extractMetaSummary(html: string): string {
  const parts: string[] = [];
  const pick = (re: RegExp) => html.match(re)?.[1]?.trim();
  const ogTitle =
    pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i) ??
    pick(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/i);
  const ogDesc =
    pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) ??
    pick(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:description["']/i);
  const metaDesc = pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
  const tw = pick(/<meta[^>]+name=["']twitter:description["'][^>]+content=["']([^"']*)["']/i);
  if (ogTitle) parts.push(`OG title: ${decodeHtmlEntities(ogTitle)}`);
  if (ogDesc) parts.push(`OG description: ${decodeHtmlEntities(ogDesc)}`);
  if (metaDesc) parts.push(`Meta description: ${decodeHtmlEntities(metaDesc)}`);
  if (tw) parts.push(`Twitter description: ${decodeHtmlEntities(tw)}`);
  return parts.join("\n");
}

function buildPageText(url: string, html: string): string {
  const pathname = (() => {
    try {
      return new URL(url).pathname;
    } catch {
      return "";
    }
  })();
  const hydration = extractFrameworkHydrationPayloads(html, pathname);
  const structured = extractJsonLdCommerceSnippets(html);
  const metaSummary = extractMetaSummary(html);
  const visible = htmlToReadableText(html);
  const pricingHeavy = isLikelyPricingPath(pathname);
  const maxChars = pricingHeavy ? MAX_TEXT_PRICING : MAX_TEXT_DEFAULT;
  const heuristic = extractPriceAndPlanSignalsFromHtml(html);

  let combined = "";
  if (metaSummary) {
    combined += `[Page meta / social]\n${metaSummary}\n\n`;
  }
  if (hydration) {
    combined += `${hydration}\n\n`;
  }
  if (structured) {
    combined += `[Structured data (JSON-LD)]\n${structured}\n\n`;
  }
  if (heuristic) {
    combined += `[Price/plan signals from HTML markup]\n${heuristic}\n\n`;
  }
  combined += `[Visible page text]\n${visible}`;

  return combined.slice(0, maxChars);
}

function readTitle(html: string, fallback: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const t = match?.[1]?.replace(/\s+/g, " ").trim();
  return (t ? decodeHtmlEntities(t) : "") || fallback;
}

function collectInternalLinks(rootHtml: string, origin: string): string[] {
  const links = new Set<string>();
  const add = (raw: string | undefined) => {
    const t = raw?.trim();
    if (!t || t.startsWith("#") || /^javascript:/i.test(t) || t.startsWith("mailto:") || t.startsWith("tel:")) {
      return;
    }
    const n = normalizeCrawlUrl(t, origin);
    if (!n) return;
    try {
      if (isSkippableAssetPath(new URL(n).pathname)) return;
    } catch {
      return;
    }
    links.add(n);
  };
  for (const m of rootHtml.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)) add(m[1]);
  for (const m of rootHtml.matchAll(/<a[^>]+href=([^\s>]+)/gi)) add(m[1]);
  for (const m of rootHtml.matchAll(/\bdata-href=["']([^"']+)["']/gi)) add(m[1]);
  for (const m of rootHtml.matchAll(/\bdata-url=["']([^"']+)["']/gi)) add(m[1]);
  return [...links];
}

function collectSitemapLinks(xml: string, origin: string): string[] {
  const out = new Set<string>();
  const regex = /<loc>([^<]+)<\/loc>/gi;
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(xml))) {
    try {
      const n = normalizeCrawlUrl(match[1].trim(), origin);
      if (n) out.add(n);
    } catch {
      continue;
    }
  }
  return [...out];
}

async function fetchRobotsSitemapSeeds(origin: string): Promise<string[]> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${origin}/robots.txt`, {
      cache: "no-store",
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const text = await res.text();
    const out: string[] = [];
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*sitemap:\s*(.+)\s*$/i.exec(line.trim());
      if (!m?.[1]) continue;
      const n = normalizeCrawlUrl(m[1].trim(), origin);
      if (n) out.push(n);
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchSitemapXmlDocument(url: string): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12_000);
    const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const t = await res.text();
    return t.trim().length > 40 ? t : null;
  } catch {
    return null;
  }
}

function isSitemapIndexXml(xml: string): boolean {
  return /<sitemapindex\b/i.test(xml);
}

/**
 * robots.txt `Sitemap:` lines + common paths, then BFS nested sitemap **indexes** until `urlset`
 * leaf files — so we do not stop at the first sitemap index layer.
 */
async function fetchAllSitemapPageUrls(origin: string): Promise<string[]> {
  const seeds = [
    ...(await fetchRobotsSitemapSeeds(origin)),
    `${origin}/sitemap.xml`,
    `${origin}/sitemap_index.xml`,
    `${origin}/sitemap-index.xml`,
    `${origin}/wp-sitemap.xml`,
  ];
  const pageUrls = new Set<string>();
  const queue: string[] = [];
  const queued = new Set<string>();
  const seenSitemaps = new Set<string>();
  const maxSitemaps = 200;

  for (const s of seeds) {
    const n = normalizeCrawlUrl(s, origin);
    if (!n || queued.has(n)) continue;
    queued.add(n);
    queue.push(n);
  }

  while (queue.length && seenSitemaps.size < maxSitemaps) {
    const raw = queue.shift()!;
    const canon = normalizeCrawlUrl(raw, origin);
    if (!canon || seenSitemaps.has(canon)) continue;
    seenSitemaps.add(canon);
    const xml = await fetchSitemapXmlDocument(canon);
    if (!xml) continue;
    const locs = collectSitemapLinks(xml, origin);
    const isIndex = isSitemapIndexXml(xml);
    for (const u of locs) {
      if (isIndex) {
        if (!seenSitemaps.has(u) && !queued.has(u)) {
          queued.add(u);
          queue.push(u);
        }
      } else {
        pageUrls.add(u);
      }
    }
  }
  return [...pageUrls];
}

async function fetchPage(url: string, origin: string): Promise<ScrapedPage | null> {
  const canonical = normalizeCrawlUrl(url, origin) ?? url;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(canonical, {
      method: "GET",
      headers: PUBLIC_SITE_FETCH_HEADERS,
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (
      /application\/pdf|application\/zip|application\/octet-stream|^image\/|^video\/|^audio\//i.test(ct) &&
      !/html|xml/i.test(ct)
    ) {
      return null;
    }
    const html = await res.text();
    const title = readTitle(html, new URL(canonical).pathname || "/");
    const text = buildPageText(canonical, html);
    return { url: canonical, title, text, html };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function classifyPage(pathname: string, text: string): PageKind {
  const p = pathname.toLowerCase();
  const t = text.toLowerCase();
  if (/(privacy|terms|legal|imprint|cookies)/.test(p)) return "legal";
  if (/(contact|help|support|faq)/.test(p)) return "support";
  if (
    isLikelyPricingPath(p) ||
    /(pricing|plan|checkout|buy|trial)/.test(p) ||
    /(pricing|plan|trial)/.test(t)
  ) {
    return "conversion";
  }
  return "marketing";
}

function extractBrandColor(pages: ScrapedPage[]): string | null {
  const allHtml = pages.map((p) => p.html).join("\n");
  const cssVar = allHtml.match(/--(?:accent|primary)[^:]*:\s*(#[0-9a-fA-F]{6})/i);
  if (cssVar?.[1]) return cssVar[1];
  const ogColor = allHtml.match(/theme-color["']?\s+content=["'](#[0-9a-fA-F]{6})["']/i);
  if (ogColor?.[1]) return ogColor[1];
  return null;
}

function inferCompanyName(root: ScrapedPage): string {
  try {
    const host = new URL(root.url).hostname.replace(/^www\./, "");
    const first = (host.split(".")[0] ?? "").trim();
    if (first.length >= 2) {
      return first
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ")
        .map((part) =>
          part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : "",
        )
        .join(" ");
    }
  } catch {
    /* ignore and try title fallback */
  }
  if (root.title) {
    const cleaned = root.title
      .split(/[\-|•|·|—]/)[0]
      .trim()
      .slice(0, 80);
    if (cleaned.length >= 2) return cleaned;
  }
  return "Company";
}

function normalizeAssetCandidate(raw: string): string {
  const first = raw.split(",")[0]?.trim() ?? "";
  const src = first.split(/\s+/)[0] ?? "";
  return decodeHtmlEntities(src.trim());
}

function rankLogoUrls(pages: ScrapedPage[], origin: string): string[] {
  const scored = new Map<string, number>();

  function push(raw: string, score: number) {
    const normalized = normalizeAssetCandidate(raw);
    if (!normalized || normalized.startsWith("data:")) return;
    try {
      const u = new URL(normalized, origin);
      if (!/^https?:$/i.test(u.protocol)) return;
      const href = u.href;
      scored.set(href, Math.max(score, scored.get(href) ?? 0));
    } catch {
      /* ignore invalid url */
    }
  }

  for (const page of pages) {
    const html = page.html;
    const rootBonus = page.url === pages[0]?.url ? 10 : 0;

    const socialMeta = [
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+itemprop=["']image["'][^>]+content=["']([^"']+)["']/gi,
    ];
    for (const pattern of socialMeta) {
      for (const m of html.matchAll(pattern)) {
        push(m[1], 75 + rootBonus);
      }
    }

    for (const script of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      const text = script[1] ?? "";
      for (const m of text.matchAll(/"logo"\s*:\s*"([^"]+)"/gi)) {
        push(m[1], 95 + rootBonus);
      }
    }

    for (const link of html.matchAll(/<link[^>]+>/gi)) {
      const tag = link[0];
      const rel = tag.match(/rel=["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? "";
      const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
      if (!href) continue;
      if (rel.includes("logo")) push(href, 95 + rootBonus);
      else if (rel.includes("icon")) push(href, 45 + rootBonus);
    }

    for (const img of html.matchAll(/<img[^>]+>/gi)) {
      const tag = img[0];
      const src = tag.match(/src=["']([^"']+)["']/i)?.[1];
      const srcset = tag.match(/srcset=["']([^"']+)["']/i)?.[1];
      const alt = tag.match(/alt=["']([^"']*)["']/i)?.[1]?.toLowerCase() ?? "";
      const cls = tag.match(/class=["']([^"']*)["']/i)?.[1]?.toLowerCase() ?? "";
      const id = tag.match(/id=["']([^"']*)["']/i)?.[1]?.toLowerCase() ?? "";
      const hints = `${alt} ${cls} ${id}`;
      const hinted = /logo|brand|wordmark/.test(hints);
      if (src) push(src, (hinted ? 92 : 52) + rootBonus);
      if (srcset) push(srcset, (hinted ? 86 : 48) + rootBonus);
    }
  }

  const ranked = [...scored.entries()]
    .map(([href, score]) => ({
      href,
      score:
        score +
        (/logo|brand|wordmark/i.test(href) ? 12 : 0) +
        (/\.(svg|png|webp|jpg|jpeg|ico)(\?|$)/i.test(href) ? 4 : 0),
    }))
    .sort((a, b) => b.score - a.score);

  return ranked.map((r) => r.href);
}

function inferImageType(bytes: Uint8Array, fallbackType: string): string {
  if (bytes.length >= 8) {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return "image/png";
    }
  }
  if (bytes.length >= 3) {
    // JPG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
    // GIF: GIF
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
      return "image/gif";
    }
  }
  if (bytes.length >= 4) {
    // WEBP: RIFF....WEBP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes.length >= 12 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "image/webp";
    }
    // ICO: 00 00 01 00
    if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
      return "image/x-icon";
    }
  }
  const textPrefix = new TextDecoder("utf-8", { fatal: false })
    .decode(bytes.slice(0, 512))
    .trimStart()
    .toLowerCase();
  if (textPrefix.startsWith("<svg") || textPrefix.startsWith("<?xml")) {
    return "image/svg+xml";
  }
  if (textPrefix.startsWith("<!doctype html") || textPrefix.startsWith("<html")) {
    return "";
  }
  return fallbackType;
}

async function fetchLogoDataUrl(url: string | null, maxBytes = 200_000): Promise<string | null> {
  if (!url) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(url, {
      cache: "no-store",
      signal: ctrl.signal,
      redirect: "follow",
      headers: { Accept: "image/*,*/*;q=0.8" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const contentTypeRaw = res.headers.get("content-type") ?? "";
    const contentType = contentTypeRaw.split(";")[0].trim().toLowerCase();
    if (contentType.startsWith("text/html")) return null;
    const byExt = (() => {
      const p = new URL(url).pathname.toLowerCase();
      if (p.endsWith(".svg")) return "image/svg+xml";
      if (p.endsWith(".png")) return "image/png";
      if (p.endsWith(".webp")) return "image/webp";
      if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
      if (p.endsWith(".ico")) return "image/x-icon";
      return "";
    })();
    const candidateType = contentType.startsWith("image/")
      ? contentType
      : byExt || "image/png";
    if (!candidateType.startsWith("image/")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > maxBytes) return null;
    const finalType = inferImageType(bytes, candidateType);
    if (!finalType.startsWith("image/")) return null;
    const b64 = Buffer.from(bytes).toString("base64");
    return `data:${finalType};base64,${b64}`;
  } catch {
    return null;
  }
}

function toSummaryPage(page: ScrapedPage): SitePageSummary {
  const u = new URL(page.url);
  return {
    path: page.url,
    title: page.title,
    kind: classifyPage(u.pathname, page.text),
  };
}

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as { url?: string };
  const normalized = normalizePublicSiteUrl(body.url ?? "");
  if (!normalized) {
    return NextResponse.json({ error: "Please provide a valid URL." }, { status: 400 });
  }

  const rootFetch = await fetchPublicHtmlPage(normalized);
  if (!rootFetch.ok) {
    return NextResponse.json(
      { error: rootFetch.error, code: rootFetch.code },
      { status: 400 },
    );
  }

  const rootUrl = rootFetch.url;
  const origin = new URL(rootUrl).origin;
  const root: ScrapedPage = {
    url: rootUrl,
    title: readTitle(rootFetch.html, new URL(rootUrl).pathname || "/"),
    text: buildPageText(rootUrl, rootFetch.html),
    html: rootFetch.html,
  };
  const discovered = collectInternalLinks(root.html, origin);
  const sitemap = await fetchAllSitemapPageUrls(origin);
  function crawlPriority(href: string): number {
    try {
      const p = new URL(href).pathname.toLowerCase();
      if (isLikelyPricingPath(p)) return 0;
      if (/(feature|product|solution|demo|integration)/.test(p)) return 1;
      return 2;
    } catch {
      return 9;
    }
  }
  const sitemapSorted = [...sitemap].sort((a, b) => crawlPriority(a) - crawlPriority(b));
  const discoveredSorted = [...discovered].sort((a, b) => crawlPriority(a) - crawlPriority(b));
  /** Root → real sitemap URLs → nav links (deduped). No guessed paths like `/features`. */
  const seedOrdered: string[] = [];
  const seenSeed = new Set<string>();
  const push = (u: string) => {
    const n = normalizeCrawlUrl(u, origin);
    if (!n) return;
    try {
      if (isSkippableAssetPath(new URL(n).pathname)) return;
    } catch {
      return;
    }
    if (seenSeed.has(n)) return;
    seenSeed.add(n);
    seedOrdered.push(n);
  };
  push(root.url);
  for (const u of sitemapSorted) push(u);
  for (const u of discoveredSorted) push(u);

  const queue: Array<{ url: string; depth: number }> = seedOrdered.map((url) => ({
    url,
    depth: url === rootUrl ? 0 : 1,
  }));
  const queued = new Set(queue.map((q) => q.url));

  const visited = new Set<string>();
  const results: ScrapedPage[] = [];
  let cursor = 0;
  async function worker() {
    while (results.length < MAX_PAGES) {
      const idx = cursor++;
      const next = queue[idx];
      if (!next) break;
      if (visited.has(next.url)) continue;
      visited.add(next.url);
      const page = next.url === rootUrl ? root : await fetchPage(next.url, origin);
      if (!page) continue;
      if (results.length >= MAX_PAGES) break;
      results.push(page);
      if (next.depth >= MAX_DEPTH) continue;
      const links = collectInternalLinks(page.html, origin);
      for (const link of links) {
        if (visited.has(link) || queued.has(link)) continue;
        queued.add(link);
        queue.push({ url: link, depth: next.depth + 1 });
      }
    }
  }
  await Promise.all(
    Array.from({ length: CRAWL_CONCURRENCY }, () => worker()),
  );

  const pages = results.map(toSummaryPage);
  const deduped = Array.from(new Map(pages.map((p) => [p.path, p])).values());

  const scrapedPages = results.map((p) => ({
    path: p.url,
    title: p.title,
    text: p.text,
  }));

  const knowledge: SiteKnowledgeState = {
    sourceUrl: normalized,
    analyzedAt: new Date().toISOString(),
    pages: deduped,
    signals: SIGNALS.map((s) => ({ ...s })),
    companyName: inferCompanyName(root),
    brandColor: extractBrandColor(results),
    logoDataUrl: await (async () => {
      const candidates = rankLogoUrls(results, origin).slice(0, 10);
      for (const candidate of candidates) {
        const result = await fetchLogoDataUrl(candidate, 150_000);
        if (result) return result;
      }
      for (const candidate of candidates.slice(0, 4)) {
        const result = await fetchLogoDataUrl(candidate, 500_000);
        if (result) return result;
      }
      return null;
    })(),
    scrapedPages,
  };

  return NextResponse.json({ data: knowledge });
}
