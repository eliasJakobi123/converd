import type { AgentResourceFile } from "@/lib/agent-resource-files";
import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";

/** Programmatic pre-compression target before AI call (token cost control). */
const PRECOMPRESSED_TARGET_CHARS = 42_000;
const BOILERPLATE_LINE_RE =
  /\b(cookie|privacy preference|accept all|reject all|all rights reserved|subscribe to newsletter|enable javascript|skip to content)\b/i;
const VALUE_HINT_RE =
  /\b(\$|€|£|usd|eur|gbp|pricing|price|plan|plans|trial|monthly|annually|per month|contact|email|phone|integration|feature|cta|book a demo)\b/i;

/** Concatenate crawl text + uploads for compression or debugging. */
export function buildRawKnowledgeCorpus(
  site: SiteKnowledgeState | null,
  files: AgentResourceFile[],
): string {
  const parts: string[] = [];
  if (site?.companyName) parts.push(`Company: ${site.companyName}`);
  if (site?.sourceUrl) parts.push(`Site URL: ${site.sourceUrl}`);
  if (site?.scrapedPages?.length) {
    for (const p of site.scrapedPages) {
      parts.push(`\n--- Page: ${p.title} (${p.path}) ---\n${p.text}`);
    }
  } else if (site?.pages?.length) {
    parts.push("\nPage list (no full text stored for this scan):");
    for (const p of site.pages) {
      parts.push(`- ${p.path} · ${p.title} [${p.kind}]`);
    }
  }
  for (const f of files) {
    const ex = f.textExcerpt?.trim();
    if (ex) parts.push(`\n--- Uploaded file: ${f.name} ---\n${ex}`);
  }
  return parts.join("\n").trim();
}

function normalizeLine(line: string): string {
  return line.replace(/\s+/g, " ").trim();
}

function looksBoilerplate(line: string): boolean {
  const t = normalizeLine(line);
  return t.length < 4 || BOILERPLATE_LINE_RE.test(t);
}

function scoreLine(line: string): number {
  const t = line.toLowerCase();
  let score = 0;
  if (VALUE_HINT_RE.test(t)) score += 4;
  if (/\d/.test(t)) score += 2;
  if (t.includes("http") || t.includes("@")) score += 2;
  if (t.length > 180) score -= 1;
  return score;
}

function compressBlockText(text: string, maxChars: number): string {
  const rawLines = text.split(/\n+/).map(normalizeLine).filter(Boolean);
  const dedupSeen = new Set<string>();
  const lines = rawLines.filter((line) => {
    if (looksBoilerplate(line)) return false;
    const key = line.toLowerCase();
    if (dedupSeen.has(key)) return false;
    dedupSeen.add(key);
    return true;
  });
  if (!lines.length) return "";

  const prioritized = [...lines].sort((a, b) => scoreLine(b) - scoreLine(a));
  const picked: string[] = [];
  let used = 0;
  for (const line of prioritized) {
    const add = line.length + 1;
    if (used + add > maxChars) continue;
    picked.push(line);
    used += add;
    if (used >= maxChars * 0.92) break;
  }

  const pickSet = new Set(picked.map((l) => l.toLowerCase()));
  return lines.filter((l) => pickSet.has(l.toLowerCase())).join("\n");
}

/** Local cheap pre-compression to reduce AI input tokens. */
export function precompressKnowledgeCorpus(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= PRECOMPRESSED_TARGET_CHARS) return trimmed;

  const parts = trimmed.split(/\n(?=--- (?:Page|Uploaded file): )/);
  const preamble = (parts.shift() ?? "").trim();
  const budget = Math.max(PRECOMPRESSED_TARGET_CHARS - preamble.length - 200, 8_000);
  const perBlock = Math.max(Math.floor(budget / Math.max(parts.length, 1)), 900);

  const compact: string[] = [];
  if (preamble) compact.push(preamble);
  for (const block of parts) {
    const nl = block.indexOf("\n");
    const header = nl >= 0 ? block.slice(0, nl).trim() : block.trim();
    const body = nl >= 0 ? block.slice(nl + 1) : "";
    const c = compressBlockText(body, perBlock);
    if (c) compact.push(`${header}\n${c}`);
  }

  const joined = compact.join("\n\n").trim();
  return joined.slice(0, PRECOMPRESSED_TARGET_CHARS);
}

