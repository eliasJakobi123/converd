"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  DollarSign,
  FileText,
  Globe,
  Layout,
  Loader2,
  Palette,
  Sparkles,
} from "lucide-react";
import { CroppedLogoMark } from "@/components/cropped-logo-mark";
import { persistSiteKnowledge } from "@/lib/agent-site-knowledge";
import {
  fetchUserData,
  fetchUserDataWithOwner,
  saveUserDataSection,
} from "@/lib/user-data-client";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";
import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import {
  AGENT_BRANDING_DEFAULTS,
  loadBranding,
  saveBranding,
} from "@/lib/agent-branding";
import { loadTriggers, saveTriggers } from "@/lib/triggers-storage";
import { AGENT_TRIGGERS_DEFAULTS } from "@/lib/user-data";
import {
  SCAN_PHASE_MAX_MS,
  SITE_CRAWL_MAX_WAIT_MS,
  computeScanStepDelays,
} from "@/lib/onboarding-scan-ui";

type Step = "welcome" | "url" | "scanning" | "complete";

const SCAN_STEPS = [
  {
    id: "structure",
    label: "Reading page structure",
    icon: Layout,
  },
  {
    id: "context",
    label: "Reading text for context",
    icon: FileText,
  },
  {
    id: "offer",
    label: "Reading the offer",
    icon: Sparkles,
  },
  {
    id: "pricing",
    label: "Reading pricing",
    icon: DollarSign,
  },
  {
    id: "branding",
    label: "Reading branding",
    icon: Palette,
  },
] as const;

const DISPLAY_STEPS: Step[] = ["url", "scanning", "complete"];

function normalizeUrl(input: string): string | null {
  let u = input.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) {
    u = `https://${u}`;
  }
  try {
    const parsed = new URL(u);
    if (!parsed.hostname.includes(".")) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function WelcomeIntro({ onComplete }: { onComplete: () => void }) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl">
        <video
          className="h-auto w-full"
          autoPlay
          muted
          playsInline
          preload="auto"
          onEnded={() => onCompleteRef.current()}
          aria-label="Converd onboarding intro video"
        >
          <source src="/converdonbaordingvideostart.mp4" type="video/mp4" />
        </video>
      </div>
    </div>
  );
}

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("welcome");
  const [urlInput, setUrlInput] = useState("");
  const [companyNameInput, setCompanyNameInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [companyNameError, setCompanyNameError] = useState<string | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [completedScanIds, setCompletedScanIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [loadingScanIndex, setLoadingScanIndex] = useState<number | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanErrorCode, setScanErrorCode] = useState<string | null>(null);
  const [serverCrawlPending, setServerCrawlPending] = useState(false);
  const [urlReachabilityPending, setUrlReachabilityPending] = useState(false);
  const scrapeResolvedRef = useRef<SiteKnowledgeState | null>(null);
  const scrapePromiseRef = useRef<Promise<SiteKnowledgeState | null> | null>(null);
  const scrapeFailureRef = useRef<string | null>(null);
  const scrapeFailureCodeRef = useRef<string | null>(null);

  const handleWelcomeComplete = useCallback(() => {
    setStep("url");
  }, []);

  const startScan = useCallback((href: string) => {
    scrapeResolvedRef.current = null;
    scrapePromiseRef.current = null;
    scrapeFailureRef.current = null;
    scrapeFailureCodeRef.current = null;
    setScanError(null);
    setScanErrorCode(null);
    setServerCrawlPending(false);
    setResolvedUrl(href);
    setStep("scanning");
    setCompletedScanIds(new Set());
    setLoadingScanIndex(0);
  }, []);

  /** Persist crawl + branding + triggers + compress (onboarding). */
  const applyKnowledgePipeline = useCallback(async (siteKnowledge: SiteKnowledgeState) => {
    const branding = loadBranding();
    const nextBranding = {
      ...branding,
      agentTheme: "light" as const,
      collapsedLauncherBg: AGENT_BRANDING_DEFAULTS.collapsedLauncherBg,
      accent: siteKnowledge.brandColor ?? branding.accent,
      logoDataUrl: siteKnowledge.logoDataUrl ?? null,
      agentName:
        branding.agentName === AGENT_BRANDING_DEFAULTS.agentName
          ? AGENT_BRANDING_DEFAULTS.agentName
          : branding.agentName,
    };
    saveBranding(nextBranding);
    await saveUserDataSection("branding", nextBranding, { syncSession: false });

    let aiSeedTriggers = loadTriggers();
    try {
      const triggerRes = await fetch("/api/ai/trigger-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ knowledge: siteKnowledge }),
      });
      if (triggerRes.ok) {
        const body = (await triggerRes.json()) as { data?: typeof aiSeedTriggers };
        if (body.data) {
          aiSeedTriggers = {
            ...body.data,
            useStandardTriggers: true,
            exitIntentEnabled: false,
            exitIntentMessage: AGENT_TRIGGERS_DEFAULTS.exitIntentMessage,
          };
        }
      }
    } catch {
      /* keep fallback triggers */
    }
    saveTriggers(aiSeedTriggers);
    await saveUserDataSection("triggers", aiSeedTriggers, { syncSession: false });

    await saveUserDataSection("siteKnowledge", siteKnowledge, { syncSession: false });

    const fresh = await fetchUserDataWithOwner();
    if (fresh) applyConverdUserDataToAgentCaches(fresh.data, fresh.userId);

    void fetch("/api/ai/compress-knowledge", { method: "POST" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (step !== "complete") return;
    const t = window.setTimeout(() => {
      router.replace("/dashboard/agent-ready");
    }, 1400);
    return () => window.clearTimeout(t);
  }, [step, router]);

  /** Kick off site crawl when the scanning step is shown. */
  useEffect(() => {
    if (step !== "scanning" || !resolvedUrl) return;
    scrapeResolvedRef.current = null;
    scrapeFailureRef.current = null;
    scrapeFailureCodeRef.current = null;
    scrapePromiseRef.current = (async (): Promise<SiteKnowledgeState | null> => {
      try {
        const res = await fetch("/api/site-scrape", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: resolvedUrl }),
        });
        const body = (await res.json()) as {
          data?: SiteKnowledgeState;
          error?: string;
          code?: string;
        };
        if (res.ok && body.data) {
          const sk = persistSiteKnowledge(body.data);
          scrapeResolvedRef.current = sk;
          return sk;
        }
        scrapeFailureCodeRef.current =
          typeof body.code === "string" && body.code.trim() ? body.code.trim() : null;
        scrapeFailureRef.current =
          body.error?.trim() ||
          (res.status === 401
            ? "Please sign in again."
            : `Could not analyze the site (${res.status}).`);
      } catch {
        scrapeFailureCodeRef.current = null;
        scrapeFailureRef.current = "Network error. Check the URL and try again.";
      }
      return null;
    })();
  }, [step, resolvedUrl]);

  useEffect(() => {
    if (step !== "complete" || !resolvedUrl) return;
    void (async () => {
      const siteKnowledge = scrapeResolvedRef.current;
      if (siteKnowledge) {
        const obOk = await saveUserDataSection(
          "onboarding",
          {
            sourceUrl: resolvedUrl,
            completedAt: new Date().toISOString(),
          },
          { syncSession: false },
        );
        if (obOk) await applyKnowledgePipeline(siteKnowledge);
      } else {
        await saveUserDataSection("onboarding", {
          sourceUrl: resolvedUrl,
          completedAt: new Date().toISOString(),
        });
      }
    })();
  }, [step, resolvedUrl, applyKnowledgePipeline]);

  useEffect(() => {
    if (step !== "scanning") return;

    let cancelled = false;

    async function runSequence() {
      const delays = computeScanStepDelays(SCAN_STEPS.length, SCAN_PHASE_MAX_MS);
      for (let i = 0; i < SCAN_STEPS.length; i++) {
        if (cancelled) return;
        setLoadingScanIndex(i);
        await new Promise((r) => setTimeout(r, delays[i] ?? 0));
        if (cancelled) return;
        const id = SCAN_STEPS[i]!.id;
        setCompletedScanIds((prev) => new Set(prev).add(id));
      }
      if (cancelled) return;
      setLoadingScanIndex(null);
      setServerCrawlPending(true);
      const p = scrapePromiseRef.current;
      if (!p) {
        setServerCrawlPending(false);
        setScanErrorCode(null);
        setScanError("Analysis did not start. Try again.");
        return;
      }
      const outcome = await Promise.race([
        p,
        new Promise<null>((r) => setTimeout(() => r(null), SITE_CRAWL_MAX_WAIT_MS)),
      ]);
      if (cancelled) return;
      setServerCrawlPending(false);
      if (scrapeResolvedRef.current || outcome) {
        setStep("complete");
        return;
      }
      setScanErrorCode(scrapeFailureCodeRef.current);
      setScanError(
        scrapeFailureRef.current ??
          "Analysis timed out before finishing. Try again or use a smaller public site.",
      );
    }

    void runSequence();
    return () => {
      cancelled = true;
    };
  }, [step]);

  function handleUrlSubmit(e: React.FormEvent) {
    e.preventDefault();
    const companyName = companyNameInput.trim();
    if (!companyName) {
      setCompanyNameError("Please enter your company name.");
      return;
    }
    const href = normalizeUrl(urlInput);
    if (!href) {
      setUrlError("Enter a valid website URL (e.g. example.com).");
      return;
    }
    setCompanyNameError(null);
    setUrlError(null);
    setUrlReachabilityPending(true);
    void (async () => {
      try {
        const res = await fetch("/api/site-reachability", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: href }),
        });
        const body = (await res.json()) as {
          ok?: boolean;
          error?: string;
        };
        if (res.status === 401) {
          setUrlError("Please sign in again.");
          return;
        }
        if (!body.ok) {
          setUrlError(
            body.error?.trim() ?? "Could not reach this website. Check the URL and try again.",
          );
          return;
        }
        void (async () => {
          const userData = await fetchUserData();
          const existing = userData?.profile;
          await saveUserDataSection("profile", {
            name: existing?.name ?? "",
            email: existing?.email ?? "",
            companyName,
            companyWebsite: href,
          });
        })();
        startScan(href);
      } catch {
        setUrlError("Could not verify the website. Check your connection and try again.");
      } finally {
        setUrlReachabilityPending(false);
      }
    })();
  }

  const currentDisplayStep =
    step === "welcome"
      ? null
      : Math.max(
          1,
          DISPLAY_STEPS.findIndex((displayStep) => displayStep === step) + 1,
        );

  if (step === "welcome") {
    return <WelcomeIntro onComplete={handleWelcomeComplete} />;
  }

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-1 flex-col overflow-x-hidden">
      <Link
        href="/dashboard/overview"
        className="absolute left-2 top-0 z-10 block pt-[max(0.25rem,env(safe-area-inset-top))] sm:left-3"
        aria-label="Converd"
      >
        <CroppedLogoMark
          className="h-[6.1rem] w-[10.5rem] sm:h-[8.25rem] sm:w-[15rem]"
          animationClassName="onboarding-fade-up"
          animationStyle={{ animationDelay: "40ms" }}
        />
      </Link>

      <div className="flex min-h-0 w-full flex-1 items-center justify-center px-6 py-6 sm:py-8">
        <div className="mx-auto flex w-full max-w-lg flex-col justify-center max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain">
          <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
            <div
              key={step}
              className="onboarding-fade-up flex h-[5.5rem] max-w-md flex-col items-center justify-start overflow-hidden"
            >
              <h1 className="text-center text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
                {step === "url" && "Connect your website"}
                {step === "scanning" && "Analyzing your site"}
                {step === "complete" && "Analysis complete"}
              </h1>
              <p className="mt-2 text-center text-sm leading-relaxed text-[var(--foreground)]/65">
                {step === "url" &&
                  "We’ll scrape copy and branding so your sales agent matches your site and converts visitors."}
                {step === "scanning" && resolvedUrl && (
                  <span className="block">
                    <span className="block">
                      Working on{" "}
                      <span className="font-medium text-[var(--foreground)]/85">
                        {resolvedUrl.replace(/^https?:\/\//, "")}
                      </span>
                    </span>
                    {serverCrawlPending ? (
                      <span className="mt-2 block text-[var(--foreground)]/55">
                        Crawling pages (sitemap + links) — this can take a few minutes on
                        large sites.
                      </span>
                    ) : null}
                  </span>
                )}
                {step === "complete" &&
                  "Your content and brand signals are ready."}
              </p>
            </div>
          </div>

          {step === "url" && (
            <form
              onSubmit={handleUrlSubmit}
              className="onboarding-fade-up mx-auto w-full max-w-md rounded-2xl border border-[var(--accent-minimal)] bg-[var(--accent)]/45 p-6 shadow-sm sm:p-8"
              style={{ animationDelay: "120ms" }}
            >
              <label
                htmlFor="company-name"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                How should your agent refer to your company?
              </label>
              <div className="relative mt-2">
                <Building2
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                  aria-hidden
                />
                <input
                  id="company-name"
                  name="company-name"
                  type="text"
                  autoComplete="organization"
                  placeholder="Your Company Name"
                  value={companyNameInput}
                  onChange={(e) => {
                    setCompanyNameInput(e.target.value);
                    setCompanyNameError(null);
                  }}
                  className="w-full rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] py-3 pl-10 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground)]/40 outline-none ring-[var(--button)]/15 transition-[box-shadow] focus:border-[var(--button)]/25 focus:ring-2"
                />
              </div>
              {companyNameError && (
                <p className="mt-2 text-sm text-red-700/90" role="alert">
                  {companyNameError}
                </p>
              )}
              <label
                htmlFor="site-url"
                className="mt-4 block text-sm font-medium text-[var(--foreground)]"
              >
                Website URL
              </label>
              <p className="mt-1 text-xs text-[var(--foreground)]/55">
                Public URL only — we’ll read visible pages, not gated areas.
              </p>
              <div className="relative mt-4">
                <Globe
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                  aria-hidden
                />
                <input
                  id="site-url"
                  name="site-url"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="https://yoursite.com"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setUrlError(null);
                  }}
                  className="w-full rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] py-3 pl-10 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground)]/40 outline-none ring-[var(--button)]/15 transition-[box-shadow] focus:border-[var(--button)]/25 focus:ring-2"
                />
              </div>
              {urlError && (
                <p className="mt-2 text-xs leading-relaxed text-red-700/90" role="alert">
                  {urlError}
                </p>
              )}
              <button
                type="submit"
                disabled={urlReachabilityPending}
                className="mt-6 w-full rounded-lg bg-[var(--button)] py-3 text-sm font-medium text-[var(--button-text)] transition-[transform,opacity] duration-200 hover:opacity-90 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60"
              >
                {urlReachabilityPending ? "Checking site…" : "Continue"}
              </button>
            </form>
          )}

          {(step === "scanning" || step === "complete") && (
            <div
              className="onboarding-fade-up mx-auto max-w-md rounded-2xl border border-[var(--accent-minimal)] bg-[var(--background)] p-5 shadow-sm sm:p-6"
              style={{ animationDelay: "60ms" }}
              aria-busy={step === "scanning"}
            >
              {scanError && step === "scanning" ? (
                <div className="mb-4 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2.5 dark:border-red-900/50 dark:bg-red-950/35">
                  <p className="text-xs font-medium leading-snug text-red-800 dark:text-red-200/95">
                    {scanError}
                  </p>
                  {scanErrorCode === "blocked" ? (
                    <p className="mt-1.5 text-[11px] leading-snug text-red-700/85 dark:text-red-200/75">
                      Often caused by bot protection, a firewall, or a page that requires signing in.
                    </p>
                  ) : null}
                </div>
              ) : null}
              <ul className="space-y-0">
                {SCAN_STEPS.map((item, index) => {
                  const Icon = item.icon;
                  const done = completedScanIds.has(item.id);
                  const active =
                    step === "scanning" &&
                    loadingScanIndex === index &&
                    !done;

                  return (
                    <li
                      key={item.id}
                      className="onboarding-row-enter flex gap-3.5 border-b border-[var(--accent-minimal)] py-3.5 transition-colors duration-300 first:pt-0 last:border-b-0 last:pb-0"
                      style={{ animationDelay: `${index * 52}ms` }}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-[transform,box-shadow,background-color] duration-300 ${
                          done
                            ? "bg-[var(--accent)] text-[var(--foreground)]"
                            : active
                              ? "bg-[var(--accent)] text-[var(--foreground)] shadow-sm ring-1 ring-[var(--button)]/15"
                              : "bg-[var(--accent)]/60 text-[var(--foreground)]/50"
                        }`}
                      >
                        <Icon
                          className={`h-[1.125rem] w-[1.125rem] transition-transform duration-300 ${active ? "scale-105" : ""}`}
                          aria-hidden
                        />
                      </div>
                      <div className="min-w-0 flex-1 pt-1">
                        <p className="text-sm font-medium text-[var(--foreground)]">
                          {item.label}
                        </p>
                      </div>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                        {done ? (
                          <span className="onboarding-check-pop inline-flex">
                            <CheckCircle2
                              className="h-[1.375rem] w-[1.375rem] text-emerald-700/85"
                              aria-label="Done"
                            />
                          </span>
                        ) : active ? (
                          <Loader2
                            className="h-[1.375rem] w-[1.375rem] animate-spin text-[var(--foreground)]/45"
                            aria-label="In progress"
                          />
                        ) : (
                          <span
                            className="h-2 w-2 rounded-full bg-[var(--accent-minimal)] transition-opacity duration-300"
                            aria-hidden
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {scanError ? (
                <div className="mt-4 space-y-3 border-t border-[var(--accent-minimal)] pt-4">
                  {step === "scanning" ? null : (
                    <p className="text-sm text-red-700/90" role="alert">
                      {scanError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setScanError(null);
                      setScanErrorCode(null);
                      setStep("url");
                    }}
                    className="w-full rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] py-2.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/40"
                  >
                    Try a different URL
                  </button>
                </div>
              ) : null}

            </div>
          )}
        </div>
      </div>
      {currentDisplayStep !== null && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 px-6 text-center">
          <p className="text-xs font-medium tracking-wide text-[var(--foreground)]/40 sm:text-sm">
            Step {currentDisplayStep} of {DISPLAY_STEPS.length}
          </p>
        </div>
      )}
    </div>
  );
}
