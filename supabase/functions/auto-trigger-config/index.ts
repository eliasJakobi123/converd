// @ts-nocheck
// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

type SiteKnowledgeState = {
  sourceUrl: string;
  companyName?: string;
  pages: Array<{ path: string; title: string; kind: string }>;
};

/** Hard cap for pageRules length (payload size); no “target” count for the model. Keep in sync with `MAX_PAGE_RULES_FROM_KNOWLEDGE` in trigger-suggestions.ts. */
const MAX_PAGE_RULES = 24;

/** Keep in sync with `OPENAI_DEFAULT_MODEL` in `src/lib/ai/openai.ts`. */
const OPENAI_DEFAULT_MODEL = "gpt-4o-mini";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Raw fetch() responses do not always include SDK-only `output_text`; walk `output` per API docs. */
function extractResponsesOutputText(response: Record<string, unknown>): string {
  const direct = response.output_text;
  if (typeof direct === "string" && direct.trim()) return direct;
  const out = response.output;
  if (!Array.isArray(out)) return "";
  const parts: string[] = [];
  for (const item of out) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    if (o.type !== "message" || !Array.isArray(o.content)) continue;
    for (const c of o.content) {
      if (!c || typeof c !== "object") continue;
      const block = c as Record<string, unknown>;
      if (block.type === "output_text" && typeof block.text === "string") {
        parts.push(block.text);
      }
    }
  }
  return parts.join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const expectedToken = Deno.env.get("EDGE_TRIGGER_CONFIG_TOKEN");
  if (!token || !expectedToken || token !== expectedToken) {
    return json({ error: "Unauthorized" }, 401);
  }

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) {
    return json({ error: "Missing OPENAI_API_KEY secret" }, 500);
  }

  const body = (await req.json()) as { knowledge?: SiteKnowledgeState };
  if (!body.knowledge) return json({ error: "Missing knowledge payload" }, 400);

  const pages = body.knowledge.pages ?? [];
  const baseForPath = (() => {
    try {
      const u = new URL(body.knowledge.sourceUrl || "https://example.com");
      return u.origin;
    } catch {
      return "https://example.com";
    }
  })();
  const pathOnly = (raw: string | undefined): string => {
    const s = (raw ?? "/").trim();
    try {
      const u = new URL(s, `${baseForPath}/`);
      let p = u.pathname || "/";
      p = p.replace(/\/+$/, "") || "/";
      return p;
    } catch {
      let p = s.split("?")[0] ?? "/";
      if (!p.startsWith("/")) p = `/${p}`;
      p = p.replace(/\/+$/, "") || "/";
      return p;
    }
  };
  const pathHints =
    pages.length === 0
      ? "(no pages in payload — return pageRules: [])"
      : pages
          .slice(0, MAX_PAGE_RULES)
          .map((p, i) => {
            const pathname = pathOnly(p.path);
            return `  ${i + 1}. path=${pathname} kind=${p.kind ?? "marketing"}`;
          })
          .join("\n");

  const prompt = `
You are configuring website chat triggers for multiple URLs on the same site.
Return ONLY JSON with this exact schema:
{
  "pageRules": [{"id":"string","path":"string","seconds":number,"firstMessage":"string","scrollDepthEnabled":boolean,"scrollDepthPercent":number,"aiSuggested":true}],
  "exitIntentEnabled": false,
  "exitIntentMessage": "",
  "oncePerSession": true,
  "dontOpenOnMobile": false
}

Rules:
- There is NO fixed number of pageRules you must output. Use as many as make sense for this site: few pages → fewer rules; many subpages/URLs in the data → more rules. Scale with structure, not a quota.
- If the crawl lists several distinct paths (not only "/"), do NOT collapse to a single homepage trigger—spread rules across those subpages (pricing, features, contact, product areas, etc.) wherever they add value.
- You may skip obviously redundant or junk paths, but never return only one rule for "/" when multiple meaningful paths appear in the reference list or pages[].
- Each pageRule targets one pathname (e.g. "/pricing"). Paths should come from the reference list and/or pages[] in the JSON; use pathname only.
- Technical limit only: at most ${MAX_PAGE_RULES} entries in pageRules (stay at or below this). Below that cap, prefer more rules when the site has more relevant URLs.
- seconds 5..90 per rule
- scrollDepthPercent 10..90 per rule
- firstMessage (critical): Short (max ~90 characters). Friendly, specific to what someone does on that path (pricing vs contact vs docs)—use path + kind only for intent. Match the site language if clear from data.
- NEVER paste, quote, or closely echo the page "title" field: it is usually a long SEO headline (pipes |, dashes, extra keywords). Do NOT use patterns like "Need help with <full title>?" or "Questions about <entire title>?".
- Do NOT start with "Need help with " unless the rest is under ~35 characters and is a simple topic word (e.g. "pricing"), not a brand sentence copied from title.
- companyName may appear briefly if natural (short proper name only), never as a full tagline copied from title.
- Use different sentence shapes across rules (avoid repeating the same template on every row).
- exitIntentEnabled must be false and exitIntentMessage must be "" (exit intent is user-controlled in the dashboard only; do not enable or write copy for it).

Reference paths from crawl (use to cover subpages, not homepage-only):
${pathHints}

Full website data:
${JSON.stringify(body.knowledge)}
`;

  const openaiRes = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_DEFAULT_MODEL,
      input: prompt,
      text: { format: { type: "json_object" } },
    }),
  });

  if (!openaiRes.ok) {
    const errText = await openaiRes.text();
    return json({ error: "OpenAI request failed", details: errText }, 502);
  }

  const response = (await openaiRes.json()) as Record<string, unknown>;
  const outputText = extractResponsesOutputText(response) || "{}";
  try {
    const parsed = JSON.parse(outputText);
    return json({ data: parsed });
  } catch {
    return json({ error: "Invalid JSON from model", raw: outputText }, 502);
  }
});
