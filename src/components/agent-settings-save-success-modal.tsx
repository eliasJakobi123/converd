"use client";

import { AnimatePresence, motion } from "framer-motion";
import Lottie from "lottie-react";
import { Check, Copy, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import greenCheckSuccess from "@/assets/lottie/green-check-success.json";
import { getConverdEmbedSnippet } from "@/lib/embed-snippet";
import { fetchUserData } from "@/lib/user-data-client";

type Phase = "check" | "script";

/**
 * White check in the same coordinate space as `green-check-success.json` (comp 160×160,
 * circle centered at 80,80, diameter 100). Guarantees alignment with the Lottie circle
 * when both scale with `preserveAspectRatio="xMidYMid meet"` inside the same square box.
 */
function WhiteCheckDraw({
  delaySec,
  durationSec,
}: {
  delaySec: number;
  durationSec: number;
}) {
  return (
    <svg
      viewBox="0 0 160 160"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      style={{ overflow: "visible" }}
      aria-hidden
    >
      <motion.path
        d="M 52 84 L 74 104 L 110 62"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: {
            delay: delaySec,
            duration: durationSec,
            ease: [0.22, 1, 0.36, 1],
          },
          opacity: { delay: delaySec, duration: 0.12 },
        }}
      />
    </svg>
  );
}

/** ~op/fr + small buffer if onComplete does not fire (some Lottie builds). */
const LOTTIE_FALLBACK_MS = Math.ceil((56 / 60) * 1000) + 350;

export function AgentSettingsSaveSuccessModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("check");
  const [copied, setCopied] = useState(false);
  const [siteId, setSiteId] = useState("YOUR_SITE_ID");
  const [embedOrganizationId, setEmbedOrganizationId] = useState<string | null>(null);
  const advancedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setPhase("check");
      advancedRef.current = false;
      return;
    }
    setPhase("check");
    advancedRef.current = false;
    void (async () => {
      try {
        const [meRes, userData] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetchUserData(),
        ]);
        if (meRes.ok) {
          const body = (await meRes.json()) as { user?: { id?: string } } | null;
          const id = body?.user?.id;
          if (id) setSiteId(id);
        }
        if (userData?.activeOrganizationId) {
          setEmbedOrganizationId(userData.activeOrganizationId);
        }
      } catch {
        /* ignore */
      }
    })();
  }, [open]);

  useEffect(() => {
    if (!open || phase !== "check") return;
    const id = window.setTimeout(() => {
      if (advancedRef.current) return;
      advancedRef.current = true;
      setPhase("script");
    }, LOTTIE_FALLBACK_MS);
    return () => window.clearTimeout(id);
  }, [open, phase]);

  const onLottieComplete = useCallback(() => {
    if (advancedRef.current) return;
    advancedRef.current = true;
    window.setTimeout(() => setPhase("script"), 120);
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          key="agent-save-success-backdrop"
          className="fixed inset-0 z-[150] flex items-end justify-center bg-[var(--foreground)]/30 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] sm:items-center sm:p-4"
          role="presentation"
          onClick={onClose}
        >
          <motion.div
            key="agent-save-success-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={
              phase === "script" ? "embed-snippet-title" : undefined
            }
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="relative flex max-h-[min(92dvh,calc(100dvh-1rem))] w-full max-w-md flex-col overflow-hidden rounded-t-[14px] border border-[var(--accent-minimal)] border-b-0 bg-[var(--background)] shadow-2xl ring-1 ring-[var(--foreground)]/[0.05] sm:max-h-[min(90dvh,36rem)] sm:rounded-[14px] sm:border-b"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 justify-end border-b border-[var(--accent-minimal)] px-3 py-2 sm:px-4">
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[var(--foreground)]/45 transition-colors hover:bg-[var(--accent)]/50 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="flex min-h-[22rem] min-w-0 flex-1 flex-col sm:min-h-[23rem]">
              <AnimatePresence mode="wait">
              {phase === "check" ? (
                <motion.div
                  key="phase-check"
                  role="img"
                  aria-label="Success"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  style={{ overflow: "visible" }}
                  className="flex flex-1 flex-col items-center justify-center px-5 pb-4 pt-2"
                >
                  <div className="relative h-[108px] w-[108px] overflow-visible sm:h-[112px] sm:w-[112px]">
                    {/* One square: Lottie + SVG share identical 160→N scaling so the check stays on the circle center. */}
                    <div className="absolute inset-0">
                      <Lottie
                        animationData={greenCheckSuccess}
                        loop={false}
                        onComplete={onLottieComplete}
                        className="h-full w-full [&_svg]:overflow-visible"
                      />
                    </div>
                    <WhiteCheckDraw delaySec={0.28} durationSec={0.42} />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="phase-script"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain px-5 pb-2 pt-3">
                    <div className="rounded-[10px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p
                            id="embed-snippet-title"
                            className="text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/40"
                          >
                            Embed code
                          </p>
                          <p className="mt-1 text-[11px] text-[var(--foreground)]/45">
                            Paste before{" "}
                            <code className="rounded bg-[var(--background)] px-1 py-0.5 text-[10px]">{`</body>`}</code>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={copySnippet}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 text-[11px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/12"
                        >
                          {copied ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-emerald-600"
                                aria-hidden
                              />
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

                    <Link
                      href="/dashboard/onboarding/your-agent"
                      onClick={onClose}
                      className="inline-flex text-[12px] font-medium text-[var(--foreground)]/55 underline decoration-[var(--foreground)]/25 underline-offset-[0.2em] transition-colors hover:text-[var(--foreground)]/85 hover:decoration-[var(--foreground)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/12"
                    >
                      Learn how to insert it
                    </Link>
                  </div>

                  <div className="flex shrink-0 justify-center border-t border-[var(--accent-minimal)] px-5 py-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-w-[9rem] rounded-[8px] bg-[var(--button)] px-8 py-2.5 text-[13px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                    >
                      Done
                    </button>
                  </div>
                </motion.div>
              )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
