"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Palette } from "lucide-react";
import { CroppedLogoMark } from "@/components/cropped-logo-mark";
import { ConverdAgentWidget } from "@/components/converd-agent-widget";
import { getConverdEmbedSnippet } from "@/lib/embed-snippet";
import { AGENT_BRANDING_DEFAULTS, type AgentBrandingState } from "@/lib/agent-branding";
import {
  AGENT_TONE_DEFAULTS,
  buildTonePreview,
  type AgentWidgetTonePreview,
} from "@/lib/agent-tone";
import { fetchUserDataWithOwner } from "@/lib/user-data-client";
import { widgetBrandingFromUserData } from "@/lib/dashboard-widget-preview";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

export function YourAgentContent() {
  const [copied, setCopied] = useState(false);
  const [branding, setBranding] = useState<AgentBrandingState>(AGENT_BRANDING_DEFAULTS);
  const [tonePreview, setTonePreview] = useState<AgentWidgetTonePreview>(
    buildTonePreview(AGENT_TONE_DEFAULTS),
  );
  const [siteId, setSiteId] = useState("YOUR_SITE_ID");
  const [embedOrganizationId, setEmbedOrganizationId] = useState<string | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const hydrateGenRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const requestId = ++hydrateGenRef.current;
      const payload = await fetchUserDataWithOwner();
      if (cancelled || requestId !== hydrateGenRef.current) return;
      const userData = payload?.data;
      if (payload) {
        applyConverdUserDataToAgentCaches(payload.data, payload.userId, {
          dispatchEvent: false,
        });
      }
      if (userData?.activeOrganizationId) {
        setEmbedOrganizationId(userData.activeOrganizationId);
      }
      if (userData) {
        setBranding(widgetBrandingFromUserData(userData));
      }
      if (userData?.tone) {
        setTonePreview(buildTonePreview(userData.tone));
      }
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (cancelled || requestId !== hydrateGenRef.current) return;
      if (res.ok) {
        const body = (await res.json()) as { user?: { id?: string } | null };
        const id = body.user?.id;
        if (id) setSiteId(id);
      }
      if (requestId !== hydrateGenRef.current) return;
      setPreviewReady(true);
    }

    void hydrate();

    function onBrandingUpdated() {
      /* Avoid setBranding(loadBranding()) — local cache can miss the logo briefly
         (stale org, quota strip, or crawl null vs upload). Cloud hydrate is source of truth. */
      void hydrate();
    }
    window.addEventListener("converd:branding-updated", onBrandingUpdated);
    window.addEventListener("focus", onBrandingUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener("converd:branding-updated", onBrandingUpdated);
      window.removeEventListener("focus", onBrandingUpdated);
    };
  }, []);

  const snippet = getConverdEmbedSnippet(siteId, embedOrganizationId);

  const copySnippet = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [snippet]);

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

      <section
        className="relative flex shrink-0 flex-col justify-end px-5 pb-8 pt-[calc(6.25rem+env(safe-area-inset-top))] sm:px-8 sm:pb-10 sm:pt-[calc(6.75rem+env(safe-area-inset-top))] md:pb-12 md:pt-[calc(7rem+env(safe-area-inset-top))]"
        aria-labelledby="your-agent-title"
      >
        <div className="relative mx-auto w-full max-w-3xl text-center lg:max-w-4xl">
          <h1
            id="your-agent-title"
            className="hero-rise text-pretty text-[clamp(1.85rem,4.2vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-[var(--foreground)]"
          >
            Your agent
          </h1>
          <p className="hero-rise hero-rise-delay-1 mx-auto mt-4 max-w-[26rem] text-pretty text-[15px] leading-relaxed text-[var(--foreground)]/58 sm:mt-5 sm:text-base sm:leading-relaxed">
            Add this snippet to your site to load the Converd widget.
          </p>
        </div>
      </section>

      <div className="relative flex min-h-0 w-full flex-1 flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1 sm:px-6 sm:pb-10 sm:pt-2">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-7 md:flex-row md:items-start md:gap-8 lg:gap-10">
          <div className="hero-rise hero-rise-delay-2 flex min-w-0 flex-col gap-6 md:flex-1">
            <section className="rounded-2xl border border-[var(--accent-minimal)] bg-[var(--accent)]/45 p-4 shadow-sm sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0 text-left">
                  <h2 className="text-sm font-semibold text-[var(--foreground)] sm:text-base">
                    Embed snippet
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--foreground)]/60">
                    Place before{" "}
                    <code className="rounded bg-[var(--background)] px-1 py-0.5 text-[10px] sm:text-xs">{`</body>`}</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copySnippet}
                  className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)] sm:h-auto sm:w-auto sm:justify-center sm:py-2"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-4 max-w-full touch-pan-x overflow-x-auto rounded-xl border border-[var(--accent-minimal)] bg-[var(--background)] p-3 text-left text-[10px] leading-relaxed text-[var(--foreground)]/90 shadow-inner sm:p-4 sm:text-xs">
                <code className="block min-w-min whitespace-pre">{snippet}</code>
              </pre>
            </section>

            <div className="flex flex-col items-stretch gap-3">
              <Link
                href="/dashboard/overview"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--accent-minimal)] bg-[var(--accent)]/60 px-5 py-3 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)] active:scale-[0.99]"
              >
                Go to dashboard
              </Link>
              <Link
                href="/dashboard/agent/branding"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--button)] px-5 py-3 text-sm font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 active:scale-[0.99]"
              >
                <Palette className="h-4 w-4 shrink-0" aria-hidden />
                Customize branding
              </Link>
            </div>
          </div>

          <div className="hero-rise hero-rise-delay-3 mx-auto w-full max-w-[min(100%,392px)] shrink-0 md:mx-0">
            {previewReady ? (
              <ConverdAgentWidget
                branding={branding}
                tonePreview={tonePreview}
                chatMode="dashboard"
              />
            ) : (
              <div
                className="flex min-h-[min(420px,65vh)] w-full max-w-[392px] items-center justify-center rounded-[12px] border border-[var(--accent-minimal)] bg-[var(--background)] text-[12px] text-[var(--foreground)]/45"
                aria-busy
              >
                Loading preview…
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
