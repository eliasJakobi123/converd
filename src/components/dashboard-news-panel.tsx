"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect } from "react";
import { DashboardNewsContent } from "@/components/dashboard-news-content";
import {
  DASHBOARD_NEWS_PANEL_ID,
  useDashboardNewsPanel,
} from "@/contexts/dashboard-news-panel-context";

const FADE_EASE = [0.4, 0, 0.2, 1] as const;

export function DashboardNewsPanel() {
  const { isOpen, close } = useDashboardNewsPanel();
  const reduceMotion = useReducedMotion();
  const fadeDuration = reduceMotion ? 0 : 0.22;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  const fade = reduceMotion
    ? { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 } }
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.button
            key="news-backdrop"
            type="button"
            className="fixed inset-0 z-[34] hidden bg-[var(--foreground)]/20 backdrop-blur-[1px]"
            aria-label="Close news"
            onClick={close}
            {...fade}
            transition={{ duration: fadeDuration, ease: FADE_EASE }}
          />

          <motion.aside
            key="news-panel"
            id={DASHBOARD_NEWS_PANEL_ID}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dashboard-news-panel-title"
            className="fixed bottom-4 left-[calc(16.5rem+0.75rem)] z-[35] hidden h-[50dvh] max-h-[50dvh] w-[min(22rem,calc(100vw-16.5rem-0.75rem-1.5rem))] max-w-[24rem] flex-col overflow-hidden rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)] shadow-lg md:flex"
            {...fade}
            transition={{ duration: fadeDuration, ease: FADE_EASE }}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--accent-minimal)] px-4 py-3">
              <h2
                id="dashboard-news-panel-title"
                className="text-sm font-semibold text-[var(--foreground)]"
              >
                News
              </h2>
              <button
                type="button"
                onClick={close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--foreground)]/55 transition-colors hover:bg-[var(--accent-minimal)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--foreground)]/15"
                aria-label="Close news"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-4">
              <DashboardNewsContent />
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
