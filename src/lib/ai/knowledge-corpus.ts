import { OPENAI_DEFAULT_MODEL, openaiChat } from "@/lib/ai/openai";
import { precompressKnowledgeCorpus } from "@/lib/ai/knowledge-precompress";

const COMPRESS_SYSTEM = `You compress website crawl text and uploaded documents into a factual knowledge brief for a sales assistant. You must NOT add information that is not clearly supported by the source text.

## Output
Use Markdown with sections where relevant: Company & product, Audience & use cases, Features & benefits, **Pricing & plans**, Integrations, Competitors / differentiation (only if present in the source), Support & contact, Important URLs.

Do **not** add a "Reviews", "Ratings", "Testimonials", "Social proof", or "Trust" section unless the source explicitly contains that content as readable copy (e.g. quoted testimonials, exact star counts). If unsure, omit.

## Anti-hallucination (strict — never break these)
- Never invent or infer: star ratings, review counts, G2/Capterra/Trustpilot/App Store scores, testimonials, awards, “customers love us”, NPS, or any social proof.
- Never paraphrase a rating you did not see verbatim in the source (e.g. do not turn vague text into “4.8/5”).
- If the source is noisy (ads, third-party embed text, unrelated JSON), do not treat it as product truth — omit it rather than guessing.
- Do not “helpfully” fill gaps: if something is missing, leave it out or write briefly that it was not in the captured pages.

## Pricing & numbers (highest priority)
- Never drop or “summarize away” prices: copy **exact** amounts, currency (USD/EUR/…), billing period (monthly vs annual), plan/tier names, seat limits, trial length, and discounts **only when they appear in the source**.
- **Trials vs paid price:** If the source mentions a free trial, $0 trial, or “try free”, you MUST still capture **every** recurring or post-trial price in the same excerpt (e.g. “then $X/mo”, “after trial”, “renews at”, paid plan names with prices). Do **not** stop after “$0 during trial” or “7-day trial” if the source also states what it costs afterward — include both trial terms **and** the regular paid price in **Pricing & plans**.
- **Trial but no post-trial price in source:** If a trial is mentioned but the captured material does **not** state what it costs after the trial, keep the trial fact and do not add a “not stated / unknown pricing” sentence. You may add a short neutral note like “See pricing page for full plan details” only when relevant links are present.
- If the source includes structured JSON-LD, Next.js __NEXT_DATA__ / other framework JSON blocks, tables, **or** the “Price/plan signals from HTML markup” section, you MUST surface those figures in **Pricing & plans** — do not claim pricing is missing.
- Only say that pricing was **not** in the captured material if there are **no** currency amounts, per-month or monthly billing hints, plan tier names, or numeric prices **anywhere** in that fragment (including markup snippets and JSON-LD).
- Do not guess prices that are not in the source; but if any figure appears in the source, reproduce it.

## Other facts
- Preserve URLs, emails, phone numbers, product names, feature names, and quantitative claims that appear in the source.
- Do not invent facts.

## Editing
- Remove navigation boilerplate, cookie banners, and duplicate lines.
- Be thorough for pricing and differentiators; do not aggressively shorten sections where details change buying decisions.

Target length: prefer completeness over brevity for pricing and differentiators; stay within a compact brief for this single page or fragment.`;

/** Entire corpus fits one request (chars). */
const RAW_SINGLE_PASS_MAX = 95_000;
/** Single full-corpus pass can use a larger output. */
const TOKENS_SINGLE_PASS = 8_192;

export function knowledgeCompressionMessages(raw: string): {
  system: string;
  user: string;
} {
  const precompressed = precompressKnowledgeCorpus(raw);
  return {
    system: COMPRESS_SYSTEM,
    user: `Source material (program-precompressed before AI call):\n\n${precompressed.slice(0, RAW_SINGLE_PASS_MAX)}`,
  };
}

/**
 * Compress crawl + file text for storage in user_settings.aiKnowledge.compressed.
 * Robust mode: exactly one model call to avoid long-running multi-step pipelines.
 */
export async function compressKnowledgeCorpus(raw: string): Promise<string> {
  const trimmed = raw.trim();
  const { system, user } = knowledgeCompressionMessages(trimmed);
  return openaiChat(
    [{ role: "system", content: system }, { role: "user", content: user }],
    { model: OPENAI_DEFAULT_MODEL, temperature: 0, max_tokens: TOKENS_SINGLE_PASS },
  );
}
