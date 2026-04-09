import type { ConverdUserData } from "@/lib/user-data";

export type KnowledgeAlert = { id: string; message: string };

/** Legacy key (cleared on sign-in); dismiss state now lives in memory only (`agent-session-cache`). */
export const KNOWLEDGE_ALERTS_IGNORE_STORAGE_KEY = "converd.knowledgeAlerts.ignoredSnapshot";

export function buildKnowledgeIgnoreSnapshot(
  knowledgeUpdatedAt: string | null,
  savedCompressedLength: number,
): string {
  return `${knowledgeUpdatedAt ?? "__none__"}:${savedCompressedLength}`;
}

export function isKnowledgeAlertsIgnoredForSnapshot(
  snapshot: string,
  ignored: string | null,
): boolean {
  if (!ignored) return false;
  return ignored === snapshot;
}

/**
 * Collects actionable English alerts so owners can fix gaps (Knowledge UI + Overview).
 */
export function collectKnowledgeAlerts(userData: ConverdUserData | null): KnowledgeAlert[] {
  const out: KnowledgeAlert[] = [];
  const push = (id: string, message: string) => {
    if (!out.some((a) => a.id === id)) out.push({ id, message });
  };

  if (!userData) {
    push("no-user-data", "Could not load account data. Refresh the page or sign in again.");
    return out;
  }

  const site = userData.siteKnowledge;
  const compressed = (userData.aiKnowledge?.compressed ?? "").trim();
  const kuAt = userData.aiKnowledge?.updatedAt ?? null;
  const profileName = (userData.profile?.companyName ?? "").trim();
  const siteName = (site?.companyName ?? "").trim();

  if (!site?.sourceUrl) {
    push(
      "no-site",
      "No website is connected. Complete onboarding or connect a domain so the agent can use your pages.",
    );
  }

  if (site?.sourceUrl && !site.scrapedPages?.length) {
    push(
      "no-crawl-body",
      "Site analysis has no page text stored. Use “Re-analyze site” on the Knowledge page so crawled content is available.",
    );
  }

  if (!compressed.length) {
    push(
      "empty-brief",
      "Agent knowledge is empty. Run “Re-analyze site”, trigger compress, upload PDFs, or paste a brief — the widget needs this text.",
    );
  }

  const onboardingCompletedAt = userData.onboarding?.completedAt ?? null;
  if (compressed.length > 0 && onboardingCompletedAt) {
    const oc = Date.parse(onboardingCompletedAt);
    if (Number.isFinite(oc)) {
      const ageMs = Date.now() - oc;
      const fourteenDaysMs = 14 * 86_400_000;
      if (ageMs >= 0 && ageMs <= fourteenDaysMs) {
        push(
          "new-account-review-brief",
          "Please review your knowledge brief carefully and confirm every detail is correct. Edit the text below if anything is inaccurate or missing.",
        );
      }
    }
  }

  if (site?.analyzedAt && kuAt) {
    const a = Date.parse(site.analyzedAt);
    const k = Date.parse(kuAt);
    if (Number.isFinite(a) && Number.isFinite(k) && a > k) {
      push(
        "compress-stale",
        "Your site was analyzed after the last knowledge build. Open Knowledge and run compress (or save) so the brief matches the latest crawl.",
      );
    }
  }

  if (compressed.length > 0 && compressed.length < 160) {
    push(
      "brief-very-short",
      "The knowledge brief is very short. Add more detail (pricing, features, contact) so the agent can answer visitors reliably.",
    );
  }

  if (!profileName && !siteName && site?.sourceUrl) {
    push(
      "no-company-name",
      "No company name in your profile or crawl. Add it under Profile or ensure the homepage title is detected — it helps the agent name your business correctly.",
    );
  }

  const lower = compressed.toLowerCase();

  if (compressed.length > 0) {
    const pricingLooksMissing =
      /\bpricing\b[\s\S]{0,120}\b(not (stated|found|available|listed|provided|included)|missing|unclear|unknown|n\/a)\b/i.test(
        compressed,
      ) ||
      /\b(not|no)\s+(explicit\s+)?pricing\b/i.test(lower) ||
      /\bpricing\s*:\s*(not|n\/a|none|unknown)\b/i.test(lower) ||
      /\bnot\s+stated\s+in\s+(the\s+)?(captured|source|material|pages)\b/i.test(lower) ||
      /\bno\s+prices?\s+(were\s+)?(found|captured|listed)\b/i.test(lower);

    if (pricingLooksMissing) {
      push(
        "pricing-gap",
        "Pricing looks missing or unclear in the brief. Add plans and prices in Knowledge and save.",
      );
    }

    const contactLooksMissing =
      /\b(contact|email|support)\b[\s\S]{0,80}\b(not (stated|found|available)|missing|n\/a)\b/i.test(
        compressed,
      ) || /\bno\s+contact\b/i.test(lower);

    if (contactLooksMissing) {
      push(
        "contact-gap",
        "Contact or support details look incomplete in the brief. Add how visitors can reach you, then save.",
      );
    }

    const generalIncomplete =
      /\b(not (stated|available|found|listed)|could not find|no information (was )?available|omitted because|not included in (the )?(captured|source))\b/i.test(
        lower,
      ) && !pricingLooksMissing;

    if (generalIncomplete) {
      push(
        "general-gap",
        "Some topics still look incomplete in the brief. Review features, policies, and pricing, then save.",
      );
    }
  }

  return out;
}
