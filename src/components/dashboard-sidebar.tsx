"use client";

import type { ComponentType, FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  DollarSign,
  Eye,
  FileText,
  Globe,
  LayoutDashboard,
  Layout,
  Loader2,
  MessageSquareText,
  Newspaper,
  Palette,
  Plus,
  Sparkles,
  User,
  X,
  Zap,
} from "lucide-react";
import { useOptionalAgentUnsavedNavigation } from "@/contexts/agent-unsaved-navigation-context";
import {
  DASHBOARD_NEWS_PANEL_ID,
  useDashboardNewsPanel,
} from "@/contexts/dashboard-news-panel-context";
import {
  AGENT_BRANDING_DEFAULTS,
  loadBranding,
  saveBranding,
} from "@/lib/agent-branding";
import { getConverdEmbedSnippet } from "@/lib/embed-snippet";
import { persistSiteKnowledge, type SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import { loadTriggers, saveTriggers } from "@/lib/triggers-storage";
import {
  addOrganization,
  fetchUserData,
  fetchUserDataWithOwner,
  saveUserDataSection,
  switchOrganization,
} from "@/lib/user-data-client";
import { resolveAgentLogoDataUrl } from "@/lib/user-data";
import { CONVERD_ACTIVE_ORG_CHANGED_EVENT } from "@/lib/converd-dashboard-events";
import { applyConverdUserDataToAgentLocalCaches } from "@/lib/user-data-local-sync";
import {
  SCAN_PHASE_MAX_MS,
  SITE_CRAWL_MAX_WAIT_MS,
  computeScanStepDelays,
} from "@/lib/onboarding-scan-ui";
import { KnowledgeAlertBlinkDot } from "@/components/knowledge-alert-blink-dot";
import { collectKnowledgeAlerts } from "@/lib/knowledge-gap-warnings";

/** Temporary visual test: white sidebar palette for quick rollback. */
const WHITE_SIDEBAR_TEST = false;
const ADD_ORG_SCAN_STEPS = [
  { id: "structure", label: "Reading page structure", icon: Layout },
  { id: "context", label: "Reading text for context", icon: FileText },
  { id: "offer", label: "Reading the offer", icon: Sparkles },
  { id: "pricing", label: "Reading pricing", icon: DollarSign },
  { id: "branding", label: "Reading branding", icon: Palette },
] as const;

function normalizeUrl(input: string): string | null {
  let u = input.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const parsed = new URL(u);
    if (!parsed.hostname.includes(".")) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function extractDomain(input: string) {
  try {
    const parsed = /^https?:\/\//i.test(input)
      ? new URL(input)
      : new URL(`https://${input}`);
    return parsed.hostname.replace(/^www\./i, "") || parsed.hostname;
  } catch {
    return input
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/\/.*$/, "");
  }
}

function SidebarLink({
  href,
  label,
  icon: Icon,
  onNavigate,
  trailing,
}: {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  onNavigate?: () => void;
  trailing?: ReactNode;
}) {
  const pathname = usePathname();
  const unsavedNav = useOptionalAgentUnsavedNavigation();
  const isActive =
    pathname === href ||
    (href === "/dashboard/overview" && pathname === "/dashboard");

  return (
    <Link
      href={href}
      onClick={(e) => {
        if (unsavedNav?.tryNavigate(e, href, onNavigate)) return;
        onNavigate?.();
      }}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        isActive
          ? WHITE_SIDEBAR_TEST
            ? "bg-slate-100 text-slate-900 shadow-sm ring-1 ring-slate-200"
            : "bg-[var(--background)] text-[var(--foreground)] shadow-sm ring-1 ring-[var(--accent-minimal)]"
          : WHITE_SIDEBAR_TEST
            ? "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            : "text-[var(--foreground)]/70 hover:bg-[var(--background)]/60 hover:text-[var(--foreground)]"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{label}</span>
        {trailing}
      </span>
    </Link>
  );
}

function SidebarNewsButton({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { isOpen, toggle } = useDashboardNewsPanel();
  const isNewsPage = pathname === "/dashboard/news";
  const activeDesktop = isOpen;
  const activeMobile = isNewsPage;
  const activeDesktopClasses = WHITE_SIDEBAR_TEST
    ? "bg-slate-100 text-slate-900 shadow-sm ring-1 ring-slate-200"
    : "bg-[var(--background)] text-[var(--foreground)] shadow-sm ring-1 ring-[var(--accent-minimal)]";
  const inactiveClasses = WHITE_SIDEBAR_TEST
    ? "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
    : "text-[var(--foreground)]/70 hover:bg-[var(--background)]/60 hover:text-[var(--foreground)]";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          toggle();
        }}
        aria-expanded={isOpen}
        aria-controls={DASHBOARD_NEWS_PANEL_ID}
        className={`hidden w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors md:flex ${
          activeDesktop ? activeDesktopClasses : inactiveClasses
        }`}
      >
        <Newspaper className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
        News
      </button>
      <Link
        href="/dashboard/news"
        onClick={onNavigate}
        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors md:hidden ${
          activeMobile ? activeDesktopClasses : inactiveClasses
        }`}
      >
        <Newspaper className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
        News
      </Link>
    </>
  );
}

export function DashboardSidebar({
  onNavigate,
  embedInDrawer,
}: {
  /** Close mobile drawer after navigation. */
  onNavigate?: () => void;
  /** Drawer layout: grow with content, no right border (drawer chrome provides it). */
  embedInDrawer?: boolean;
} = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [orgOpen, setOrgOpen] = useState(false);
  const [activeDomain, setActiveDomain] = useState("Add your website");
  const [organizations, setOrganizations] = useState<Array<{ id: string; domain: string }>>([]);
  const [orgLogoDataUrl, setOrgLogoDataUrl] = useState<string | null>(null);
  const [addOrgOpen, setAddOrgOpen] = useState(false);
  const [addOrgStep, setAddOrgStep] = useState<"url" | "scanning" | "snippet">("url");
  const [orgUrlInput, setOrgUrlInput] = useState("");
  const [orgUrlError, setOrgUrlError] = useState<string | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [completedScanIds, setCompletedScanIds] = useState<Set<string>>(() => new Set());
  const [loadingScanIndex, setLoadingScanIndex] = useState<number | null>(null);
  const [addOrgScanError, setAddOrgScanError] = useState<string | null>(null);
  const [addOrgServerCrawlPending, setAddOrgServerCrawlPending] = useState(false);
  const scrapeResolvedRef = useRef<SiteKnowledgeState | null>(null);
  const scrapePromiseRef = useRef<Promise<SiteKnowledgeState | null> | null>(null);
  const scrapeFailureRef = useRef<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [siteId, setSiteId] = useState("YOUR_SITE_ID");
  const [embedOrganizationId, setEmbedOrganizationId] = useState<string | null>(null);
  const [hasKnowledgeAlerts, setHasKnowledgeAlerts] = useState(false);
  const unsavedNav = useOptionalAgentUnsavedNavigation();

  const applyAddOrgKnowledge = useCallback(async (siteKnowledge: SiteKnowledgeState) => {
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
        if (body.data) aiSeedTriggers = body.data;
      }
    } catch {
      // keep fallback triggers
    }
    saveTriggers(aiSeedTriggers);
    await saveUserDataSection("triggers", aiSeedTriggers, { syncSession: false });
    await saveUserDataSection("siteKnowledge", siteKnowledge, { syncSession: false });

    const fresh = await fetchUserDataWithOwner();
    if (fresh) applyConverdUserDataToAgentLocalCaches(fresh.data, fresh.userId);

    void fetch("/api/ai/compress-knowledge", { method: "POST" }).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function hydrateOrg() {
      const userData = await fetchUserData();
      if (!userData || cancelled) return;

      if (userData.organizations.length) {
        setOrganizations(
          userData.organizations.map((o) => ({ id: o.id, domain: o.domain })),
        );
        const active =
          userData.organizations.find(
            (o) => o.id === userData.activeOrganizationId,
          ) ?? userData.organizations[0];
        if (active?.domain) setActiveDomain(active.domain);
      }
      setEmbedOrganizationId(userData.activeOrganizationId ?? null);

      if (!cancelled) {
        setOrgLogoDataUrl(resolveAgentLogoDataUrl(userData));
        setHasKnowledgeAlerts(collectKnowledgeAlerts(userData).length > 0);
      }
    }
    void hydrateOrg();
    function onBrandingUpdated() {
      /* Re-fetch user data so the org logo matches Supabase (session cache), not a stale client snapshot. */
      void hydrateOrg();
    }
    window.addEventListener("converd:branding-updated", onBrandingUpdated);
    window.addEventListener("focus", onBrandingUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("converd:branding-updated", onBrandingUpdated);
      window.removeEventListener("focus", onBrandingUpdated);
    };
  }, [pathname]);

  useEffect(() => {
    if (!addOrgOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAddOrgOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addOrgOpen]);

  useEffect(() => {
    if (!addOrgOpen) return;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        const id = (body as { user?: { id?: string } } | null)?.user?.id;
        if (id) setSiteId(id);
      })
      .catch(() => {});
  }, [addOrgOpen]);

  /** Site crawl starts with the scanning step. */
  useEffect(() => {
    if (addOrgStep !== "scanning" || !resolvedUrl) return;
    scrapeResolvedRef.current = null;
    scrapeFailureRef.current = null;
    scrapePromiseRef.current = (async (): Promise<SiteKnowledgeState | null> => {
      try {
        const res = await fetch("/api/site-scrape", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: resolvedUrl }),
        });
        const body = (await res.json()) as { data?: SiteKnowledgeState; error?: string };
        if (res.ok && body.data) {
          const sk = persistSiteKnowledge(body.data);
          scrapeResolvedRef.current = sk;
          return sk;
        }
        scrapeFailureRef.current =
          body.error?.trim() ||
          (res.status === 401
            ? "Please sign in again."
            : `Could not analyze the site (${res.status}).`);
      } catch {
        scrapeFailureRef.current = "Network error. Check the URL and try again.";
      }
      return null;
    })();
  }, [addOrgStep, resolvedUrl]);

  useEffect(() => {
    if (addOrgStep !== "scanning") return;
    let cancelled = false;
    async function runSequence() {
      const delays = computeScanStepDelays(ADD_ORG_SCAN_STEPS.length, SCAN_PHASE_MAX_MS);
      for (let i = 0; i < ADD_ORG_SCAN_STEPS.length; i++) {
        if (cancelled) return;
        setLoadingScanIndex(i);
        await new Promise((r) => setTimeout(r, delays[i] ?? 0));
        if (cancelled) return;
        const id = ADD_ORG_SCAN_STEPS[i]!.id;
        setCompletedScanIds((prev) => new Set(prev).add(id));
      }
      if (cancelled) return;
      setLoadingScanIndex(null);
      setAddOrgServerCrawlPending(true);
      const p = scrapePromiseRef.current;
      if (!p) {
        setAddOrgServerCrawlPending(false);
        setAddOrgScanError("Analysis did not start. Try again.");
        return;
      }
      const outcome = await Promise.race([
        p,
        new Promise<null>((r) => setTimeout(() => r(null), SITE_CRAWL_MAX_WAIT_MS)),
      ]);
      if (cancelled) return;
      setAddOrgServerCrawlPending(false);
      if (scrapeResolvedRef.current || outcome) {
        setAddOrgStep("snippet");
        return;
      }
      setAddOrgScanError(
        scrapeFailureRef.current ??
          "Analysis timed out before finishing. Try again or use a smaller public site.",
      );
    }
    void runSequence();
    return () => {
      cancelled = true;
    };
  }, [addOrgStep]);

  useEffect(() => {
    if (addOrgStep !== "snippet" || !resolvedUrl) return;
    void (async () => {
      const siteKnowledge = scrapeResolvedRef.current;
      void saveUserDataSection("onboarding", {
        sourceUrl: resolvedUrl,
        completedAt: new Date().toISOString(),
      });
      if (siteKnowledge) {
        await applyAddOrgKnowledge(siteKnowledge);
      }
    })();
  }, [addOrgStep, resolvedUrl, applyAddOrgKnowledge]);

  const snippet = getConverdEmbedSnippet(siteId, embedOrganizationId);

  function openAddOrgModal() {
    scrapeResolvedRef.current = null;
    scrapePromiseRef.current = null;
    scrapeFailureRef.current = null;
    setAddOrgScanError(null);
    setAddOrgServerCrawlPending(false);
    setAddOrgOpen(true);
    setAddOrgStep("url");
    setOrgUrlInput("");
    setOrgUrlError(null);
    setResolvedUrl(null);
    setCompletedScanIds(new Set());
    setLoadingScanIndex(null);
    setCopied(false);
  }

  function closeAddOrgModal() {
    setAddOrgOpen(false);
  }

  function finishAddOrg() {
    setAddOrgOpen(false);
    router.push("/dashboard/overview");
  }

  async function handleAddOrgSubmit(e: FormEvent) {
    e.preventDefault();
    const href = normalizeUrl(orgUrlInput);
    if (!href) {
      setOrgUrlError("Enter a valid website URL (e.g. example.com).");
      return;
    }
    const domain = extractDomain(href);
    const result = await addOrganization(domain);
    if (!result.ok) {
      setOrgUrlError(
        result.error?.trim() ||
          (result.status === 409
            ? "This site is already in your list."
            : "Could not add organization."),
      );
      return;
    }
    setOrgUrlError(null);
    const payload = await fetchUserDataWithOwner();
    if (payload) {
      applyConverdUserDataToAgentLocalCaches(payload.data, payload.userId);
      const userData = payload.data;
      setOrganizations(
        userData.organizations.map((o) => ({ id: o.id, domain: o.domain })),
      );
      const active =
        userData.organizations.find(
          (o) => o.id === userData.activeOrganizationId,
        ) ?? userData.organizations[0];
      if (active?.domain) setActiveDomain(active.domain);
      setOrgLogoDataUrl(resolveAgentLogoDataUrl(userData));
      setEmbedOrganizationId(userData.activeOrganizationId ?? null);
      window.dispatchEvent(new Event(CONVERD_ACTIVE_ORG_CHANGED_EVENT));
    }
    scrapeResolvedRef.current = null;
    scrapePromiseRef.current = null;
    scrapeFailureRef.current = null;
    setAddOrgScanError(null);
    setAddOrgServerCrawlPending(false);
    setResolvedUrl(href);
    setCompletedScanIds(new Set());
    setLoadingScanIndex(0);
    setAddOrgStep("scanning");
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <aside
        className={`flex w-full flex-col overflow-hidden ${
          WHITE_SIDEBAR_TEST ? "bg-white" : "bg-[var(--accent)]"
        } ${
          embedInDrawer
            ? "h-auto min-h-0 border-r-0"
            : WHITE_SIDEBAR_TEST
              ? "h-full border-r border-slate-200"
              : "h-full border-r border-[var(--accent-minimal)]"
        }`}
      >
      <div
        className={`px-3 pb-4 pt-5 sm:px-4 ${
          WHITE_SIDEBAR_TEST
            ? "border-b border-slate-200"
            : "border-b border-[var(--accent-minimal)]"
        }`}
      >
        <Link
          href="/dashboard/overview"
          className="mb-4 block px-1"
          aria-label="Converd home"
          onClick={(e) => {
            if (
              unsavedNav?.tryNavigate(e, "/dashboard/overview", onNavigate)
            )
              return;
            onNavigate?.();
          }}
        >
          <div className="relative mx-auto h-[3.125rem] w-full max-w-[12.75rem]">
            <Image
              src="/logo.png"
              alt="Converd"
              fill
              className="object-contain object-center"
              sizes="180px"
              priority
            />
          </div>
        </Link>

        <div
          className={`rounded-lg shadow-sm ${
            WHITE_SIDEBAR_TEST
              ? "border border-slate-200 bg-white"
              : "border border-[var(--accent-minimal)] bg-[var(--background)]/70"
          }`}
        >
          <button
            type="button"
            onClick={() => setOrgOpen((o) => !o)}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
              WHITE_SIDEBAR_TEST
                ? "hover:bg-slate-50"
                : "hover:bg-[var(--accent)]/40"
            }`}
            aria-expanded={orgOpen}
            aria-controls="org-switcher-panel"
            id="org-switcher-trigger"
            aria-label={`Current site: ${activeDomain}. Switch organization.`}
          >
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                WHITE_SIDEBAR_TEST
                  ? "bg-slate-100 text-slate-700"
                  : "bg-[var(--accent)] text-[var(--foreground)]/75"
              }`}
            >
              {orgLogoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- user-provided data URL
                <img
                  src={orgLogoDataUrl}
                  alt=""
                  className="h-6 w-6 rounded-[6px] object-cover"
                />
              ) : (
                <Image
                  src="/logo.png"
                  alt=""
                  width={14}
                  height={14}
                  className="h-3.5 w-3.5 object-contain"
                />
              )}
            </div>
            <span
              className={`min-w-0 flex-1 truncate text-xs font-medium ${
                WHITE_SIDEBAR_TEST ? "text-slate-900" : "text-[var(--foreground)]"
              }`}
            >
              {activeDomain}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                WHITE_SIDEBAR_TEST ? "text-slate-400" : "text-[var(--foreground)]/40"
              } ${
                orgOpen ? "rotate-180" : ""
              }`}
              aria-hidden
            />
          </button>

          <div
            id="org-switcher-panel"
            role="region"
            aria-labelledby="org-switcher-trigger"
            className={`grid transition-[grid-template-rows] duration-200 ease-out ${
              orgOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            }`}
          >
            <div className="overflow-hidden">
              <div
                className={`px-1.5 pb-1.5 pt-1 ${
                  WHITE_SIDEBAR_TEST
                    ? "border-t border-slate-200"
                    : "border-t border-[var(--accent-minimal)]"
                }`}
              >
                <p
                  className={`px-1.5 pb-1 pt-0.5 text-[10px] font-medium uppercase tracking-wider ${
                    WHITE_SIDEBAR_TEST
                      ? "text-slate-400"
                      : "text-[var(--foreground)]/40"
                  }`}
                >
                  Your sites
                </p>
                <ul className="space-y-0.5">
                  {(organizations.length
                    ? organizations
                    : [{ id: "org-default", domain: activeDomain }]).map((org) => (
                    <li key={org.id}>
                      <button
                        type="button"
                        onClick={async () => {
                          if (org.domain === activeDomain) {
                            setOrgOpen(false);
                            return;
                          }
                          const ok = await switchOrganization(org.id);
                          if (!ok) return;
                          const payload = await fetchUserDataWithOwner();
                          if (payload) {
                            const userData = payload.data;
                            applyConverdUserDataToAgentLocalCaches(
                              userData,
                              payload.userId,
                            );
                            setActiveDomain(org.domain);
                            setOrgLogoDataUrl(resolveAgentLogoDataUrl(userData));
                            setEmbedOrganizationId(userData.activeOrganizationId ?? null);
                            window.dispatchEvent(new Event(CONVERD_ACTIVE_ORG_CHANGED_EVENT));
                          }
                          setOrgOpen(false);
                        }}
                        className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium ${
                          org.domain === activeDomain
                            ? WHITE_SIDEBAR_TEST
                              ? "bg-slate-100 text-slate-900 ring-1 ring-slate-200"
                              : "bg-[var(--accent)]/80 text-[var(--foreground)] ring-1 ring-[var(--button)]/15"
                            : WHITE_SIDEBAR_TEST
                              ? "text-slate-700 hover:bg-slate-50"
                              : "text-[var(--foreground)]/75 hover:bg-[var(--accent)]/45"
                        }`}
                      >
                        <span
                          className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center overflow-hidden rounded-[4px] ${
                            WHITE_SIDEBAR_TEST ? "bg-slate-200" : "bg-[var(--accent)]"
                          }`}
                          aria-hidden
                        >
                          {orgLogoDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- user-provided data URL
                            <img
                              src={orgLogoDataUrl}
                              alt=""
                              className="h-3.5 w-3.5 object-cover"
                            />
                          ) : (
                            <Image
                              src="/logo.png"
                              alt=""
                              width={12}
                              height={12}
                              className="h-3 w-3 object-contain"
                            />
                          )}
                        </span>
                        <span className="truncate">{org.domain}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={openAddOrgModal}
                  className={`mt-1.5 flex w-full items-center justify-center gap-1 rounded-md border border-dashed py-1.5 text-[11px] font-medium transition-colors ${
                    WHITE_SIDEBAR_TEST
                      ? "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                      : "border-[var(--accent-minimal)] bg-[var(--background)]/50 text-[var(--foreground)]/70 hover:border-[var(--foreground)]/25 hover:bg-[var(--accent)]/50 hover:text-[var(--foreground)]"
                  }`}
                >
                  <Plus className="h-3 w-3" aria-hidden />
                  Add organization
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4 sm:px-4">
        <SidebarLink
          href="/dashboard/overview"
          label="Overview"
          icon={LayoutDashboard}
          onNavigate={onNavigate}
        />

        <div className="mt-5 space-y-1">
          <p
            className={`px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider ${
              WHITE_SIDEBAR_TEST ? "text-slate-400" : "text-[var(--foreground)]/40"
            }`}
          >
            Agent Settings
          </p>
          <SidebarLink
            href="/dashboard/agent/branding"
            label="Branding"
            icon={Palette}
            onNavigate={onNavigate}
          />
          <SidebarLink
            href="/dashboard/agent/tone"
            label="Tone"
            icon={MessageSquareText}
            onNavigate={onNavigate}
          />
          <SidebarLink
            href="/dashboard/agent/triggers"
            label="Triggers"
            icon={Zap}
            onNavigate={onNavigate}
          />
          <SidebarLink
            href="/dashboard/agent/preview"
            label="Preview"
            icon={Eye}
            onNavigate={onNavigate}
          />
          <SidebarLink
            href="/dashboard/agent/knowledge"
            label="Knowledge"
            icon={BookMarked}
            onNavigate={onNavigate}
            trailing={hasKnowledgeAlerts ? <KnowledgeAlertBlinkDot /> : null}
          />
        </div>

        <div
          className={`mt-auto space-y-1 pt-4 ${
            WHITE_SIDEBAR_TEST
              ? "border-t border-slate-200"
              : "border-t border-[var(--accent-minimal)]"
          }`}
        >
          <SidebarLink
            href="/dashboard/profile/how-to-start"
            label="How to start"
            icon={BookOpen}
            onNavigate={onNavigate}
          />
          <SidebarNewsButton onNavigate={onNavigate} />
          <div
            className={`mt-3 space-y-1 pt-4 ${
              WHITE_SIDEBAR_TEST
                ? "border-t border-slate-200"
                : "border-t border-[var(--accent-minimal)]"
            }`}
          >
            <p
              className={`px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider ${
                WHITE_SIDEBAR_TEST
                  ? "text-slate-400"
                  : "text-[var(--foreground)]/40"
              }`}
            >
              Profile
            </p>
            <SidebarLink
              href="/dashboard/profile"
              label="Profile"
              icon={User}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      </nav>
      </aside>

      {addOrgOpen ? (
        <div
          className="fixed inset-0 z-[160] flex items-end justify-center bg-[var(--foreground)]/35 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={closeAddOrgModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="relative flex h-[min(84dvh,30rem)] w-full max-w-lg flex-col overflow-hidden rounded-t-[14px] border border-[var(--accent-minimal)] border-b-0 bg-[var(--background)] shadow-2xl sm:h-[min(82dvh,30rem)] sm:rounded-[14px] sm:border-b"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 justify-end border-b border-[var(--accent-minimal)] px-3 py-2 sm:px-4">
              <button
                type="button"
                onClick={closeAddOrgModal}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[var(--foreground)]/45 transition-colors hover:bg-[var(--accent)]/50 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 items-center overflow-y-auto overscroll-y-contain px-5 py-4 sm:px-6 sm:py-5">
              {addOrgStep === "url" ? (
                <form
                  onSubmit={handleAddOrgSubmit}
                  className="mx-auto w-full max-w-md p-1 text-left sm:p-2"
                >
                  <h2 className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
                    Add company
                  </h2>
                  <p className="mt-2 text-sm text-[var(--foreground)]/65">
                    Enter a website URL to analyze content and generate your embed script.
                  </p>
                  <div className="relative mt-4">
                    <Globe
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      type="text"
                      inputMode="url"
                      autoComplete="url"
                      placeholder="https://yoursite.com"
                      value={orgUrlInput}
                      onChange={(e) => {
                        setOrgUrlInput(e.target.value);
                        setOrgUrlError(null);
                      }}
                      className="w-full rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] py-3 pl-10 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground)]/40 outline-none ring-[var(--button)]/15 transition-[box-shadow] focus:border-[var(--button)]/25 focus:ring-2"
                    />
                  </div>
                  {orgUrlError ? (
                    <p className="mt-2 text-sm text-red-700/90" role="alert">
                      {orgUrlError}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    className="mx-auto mt-6 flex min-w-[12rem] justify-center rounded-lg bg-[var(--button)] px-8 py-3 text-sm font-medium text-[var(--button-text)] transition-[transform,opacity] duration-200 hover:opacity-90 active:scale-[0.99]"
                  >
                    Continue
                  </button>
                </form>
              ) : null}

              {addOrgStep === "scanning" ? (
                <div
                  className="mx-auto w-full max-w-md p-1 text-left sm:p-2"
                  aria-busy
                >
                  <h2 className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
                    Analyzing your site
                  </h2>
                  <div className="mt-2 text-sm text-[var(--foreground)]/65">
                    {resolvedUrl ? (
                      <>
                        <span className="block">
                          Working on{" "}
                          <span className="font-medium text-[var(--foreground)]/85">
                            {resolvedUrl.replace(/^https?:\/\//, "")}
                          </span>
                        </span>
                        {addOrgServerCrawlPending ? (
                          <span className="mt-2 block text-[var(--foreground)]/55">
                            Crawling pages (sitemap + links) — large sites can take a few
                            minutes.
                          </span>
                        ) : null}
                      </>
                    ) : (
                      "Preparing analysis"
                    )}
                  </div>
                  <ul className="mx-auto mt-4 max-w-md space-y-0 text-left">
                    {ADD_ORG_SCAN_STEPS.map((item, index) => {
                      const Icon = item.icon;
                      const done = completedScanIds.has(item.id);
                      const active = loadingScanIndex === index && !done;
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
                  {addOrgScanError ? (
                    <div className="mt-4 space-y-3 border-t border-[var(--accent-minimal)] pt-4">
                      <p className="text-sm text-red-700/90" role="alert">
                        {addOrgScanError}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setAddOrgScanError(null);
                          setAddOrgStep("url");
                        }}
                        className="w-full rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] py-2.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/40"
                      >
                        Try a different URL
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {addOrgStep === "snippet" ? (
                <div className="mx-auto w-full max-w-md space-y-3 text-left">
                  <div className="rounded-[10px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/40">
                          Embed code
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--foreground)]/45">
                          Paste before{" "}
                          <code className="rounded bg-[var(--background)] px-1 py-0.5 text-[10px]">{`</body>`}</code>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copySnippet()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 text-[11px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/12"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 opacity-70" aria-hidden />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="mt-3 overflow-x-auto rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-3 text-left text-[10px] leading-relaxed text-[var(--foreground)]/88 shadow-inner sm:text-[11px]">
                      <code>{snippet}</code>
                    </pre>
                  </div>
                  <button
                    type="button"
                    onClick={finishAddOrg}
                    className="mx-auto flex min-w-[12rem] justify-center rounded-lg bg-[var(--button)] px-8 py-3 text-sm font-medium text-[var(--button-text)] transition-[transform,opacity] duration-200 hover:opacity-90 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                  >
                    Done
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
