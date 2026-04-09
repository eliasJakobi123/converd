"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ConverdAgentWidget } from "@/components/converd-agent-widget";
import { CroppedLogoMark } from "@/components/cropped-logo-mark";
import {
  AGENT_BRANDING_DEFAULTS,
  saveBranding,
  type AgentBrandingState,
} from "@/lib/agent-branding";
import { widgetBrandingFromUserData } from "@/lib/dashboard-widget-preview";
import { persistResourceFiles } from "@/lib/agent-resource-files";
import { persistSiteKnowledge } from "@/lib/agent-site-knowledge";
import {
  AGENT_TONE_DEFAULTS,
  buildTonePreview,
  saveTone,
  type AgentWidgetTonePreview,
} from "@/lib/agent-tone";
import { loadTriggers, saveTriggers } from "@/lib/triggers-storage";
import { CONVERD_ACTIVE_ORG_CHANGED_EVENT } from "@/lib/converd-dashboard-events";
import type { ConverdUserData } from "@/lib/user-data";
import { fetchUserData } from "@/lib/user-data-client";

function pathValueFromSitePage(raw: string): string {
  const t = raw.trim();
  if (!t) return "/";
  try {
    if (/^https?:\/\//i.test(t)) {
      const u = new URL(t);
      const p = u.pathname;
      return p && p !== "" ? p : "/";
    }
  } catch {
    /* use as path */
  }
  return t.startsWith("/") ? t : `/${t}`;
}

export function TriggersPreviewClient() {
  const searchParams = useSearchParams();
  const qPath = searchParams.get("path")?.trim();

  const [simulatedPath, setSimulatedPath] = useState(
    qPath && qPath.length ? (qPath.startsWith("/") ? qPath : `/${qPath}`) : "/pricing",
  );
  const [pathChoices, setPathChoices] = useState<string[]>([
    "/",
    "/pricing",
    "/features",
    "/about",
    "/contact",
  ]);
  const [branding, setBranding] = useState<AgentBrandingState>(() => ({
    ...AGENT_BRANDING_DEFAULTS,
  }));
  const [tonePreview, setTonePreview] = useState<AgentWidgetTonePreview>(
    buildTonePreview(AGENT_TONE_DEFAULTS),
  );
  const syncFromCloudGenRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    function applyDashboardSnapshot(d: ConverdUserData) {
      if (cancelled) return;
      if (d.triggers) {
        saveTriggers(d.triggers);
        if (!qPath) {
          const firstRulePath = d.triggers.pageRules?.[0]?.path?.trim();
          if (firstRulePath) {
            setSimulatedPath(
              firstRulePath.startsWith("/") ? firstRulePath : `/${firstRulePath}`,
            );
          }
        }
      }
      const nextBranding = widgetBrandingFromUserData(d);
      saveBranding(nextBranding);
      setBranding(nextBranding);
      if (d.tone) {
        saveTone(d.tone);
        setTonePreview(buildTonePreview(d.tone));
      }
      if (d.siteKnowledge) {
        persistSiteKnowledge(d.siteKnowledge);
        const paths = [
          ...new Set(d.siteKnowledge.pages.map((p) => pathValueFromSitePage(p.path))),
        ].sort((a, b) => a.localeCompare(b));
        if (paths.length) setPathChoices(paths);
      }
      if (d.resourceFiles?.length) persistResourceFiles(d.resourceFiles);
    }
    function syncFromCloud() {
      const id = ++syncFromCloudGenRef.current;
      void fetchUserData().then((d) => {
        if (id !== syncFromCloudGenRef.current || !d) return;
        applyDashboardSnapshot(d);
      });
    }
    syncFromCloud();
    function onActiveOrgChanged() {
      syncFromCloud();
    }
    function onBrandingSynced() {
      syncFromCloud();
    }
    window.addEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
    window.addEventListener("converd:branding-updated", onBrandingSynced);
    return () => {
      cancelled = true;
      window.removeEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
      window.removeEventListener("converd:branding-updated", onBrandingSynced);
    };
  }, [qPath]);

  useEffect(() => {
    // Ensure preview always points to an existing trigger path when possible.
    if (qPath) return;
    const firstRulePath = loadTriggers().pageRules?.[0]?.path?.trim();
    if (firstRulePath) {
      setSimulatedPath(firstRulePath.startsWith("/") ? firstRulePath : `/${firstRulePath}`);
    }
  }, [qPath]);

  const pathSelectId = useMemo(() => "converd-trigger-preview-path", []);

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-1 flex-col overflow-x-hidden">
      <Link
        href="/dashboard/agent/triggers"
        className="absolute left-2 top-0 z-10 block pt-[max(0.25rem,env(safe-area-inset-top))] sm:left-3"
        aria-label="Converd"
      >
        <CroppedLogoMark className="h-[7.25rem] w-[12.5rem] sm:h-[8.25rem] sm:w-[15rem]" />
      </Link>

      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-8">
          <div className="w-full max-w-xl text-center sm:text-left">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--foreground)] sm:text-2xl">
              Trigger & widget preview
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/65">
              Same launcher, trigger banner, and chat as on your site. Pick a path to see which
              rules apply. AI replies use your saved tone and knowledge (set{" "}
              <code className="rounded bg-[var(--accent-minimal)] px-1">OPENAI_API_KEY</code> on the
              server).
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <label
                htmlFor={pathSelectId}
                className="text-[13px] font-medium text-[var(--foreground)]/80"
              >
                Simulate visitor path
              </label>
              <select
                id={pathSelectId}
                value={simulatedPath}
                onChange={(e) => setSimulatedPath(e.target.value)}
                className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-2 text-[13px] text-[var(--foreground)] outline-none focus:border-[var(--foreground)]/25"
              >
                {pathChoices.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <Link
                href="/dashboard/agent/triggers"
                className="text-[13px] font-medium text-[var(--button)] underline-offset-4 hover:underline"
              >
                Back to triggers
              </Link>
            </div>
          </div>

          <div className="w-full max-w-[392px]">
            <ConverdAgentWidget
              branding={branding}
              tonePreview={tonePreview}
              startCollapsed
              triggerPreviewMode
              simulatedPath={simulatedPath}
              chatMode="dashboard"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
