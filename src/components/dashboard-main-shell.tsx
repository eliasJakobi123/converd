"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DashboardNewsPanel } from "@/components/dashboard-news-panel";
import { DashboardRouteTransition } from "@/components/dashboard-route-transition";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { AgentUnsavedNavigationProvider } from "@/contexts/agent-unsaved-navigation-context";
import {
  DashboardNewsPanelProvider,
  useDashboardNewsPanel,
} from "@/contexts/dashboard-news-panel-context";

/** Temporary visual test: white sidebar palette for quick rollback. */
const WHITE_SIDEBAR_TEST = false;

function DashboardCloseNewsOnNavigate() {
  const pathname = usePathname();
  const { close } = useDashboardNewsPanel();
  useEffect(() => {
    close();
  }, [pathname, close]);
  return null;
}

export function DashboardMainShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);

  useEffect(() => {
    closeMobileNav();
  }, [pathname, closeMobileNav]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onResize = () => {
      if (window.matchMedia("(min-width: 768px)").matches) closeMobileNav();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [mobileNavOpen, closeMobileNav]);

  return (
    <AgentUnsavedNavigationProvider>
    <DashboardNewsPanelProvider>
    <DashboardCloseNewsOnNavigate />
    <div className="relative flex min-h-[100dvh] w-full flex-col bg-[var(--background)] md:block md:min-h-0">
      {/* Desktop sidebar — fixed, full height, opaque */}
      <div
        className={`fixed left-0 top-0 z-30 hidden h-[100dvh] w-[16.5rem] md:block ${
          WHITE_SIDEBAR_TEST ? "bg-white" : "bg-[var(--accent)]"
        }`}
      >
        <DashboardSidebar />
      </div>

      <DashboardNewsPanel />

      {/* Mobile drawer overlay + panel */}
      <div
        className={`fixed inset-0 z-40 md:hidden ${
          mobileNavOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <button
          type="button"
          className={`absolute inset-0 bg-[var(--foreground)]/30 backdrop-blur-[2px] transition-opacity duration-200 ease-out ${
            mobileNavOpen ? "opacity-100" : "opacity-0"
          }`}
          aria-label="Close menu"
          onClick={closeMobileNav}
          tabIndex={mobileNavOpen ? 0 : -1}
          aria-hidden={!mobileNavOpen}
        />
        <div
          id="dashboard-mobile-nav"
          className={`relative z-10 flex h-[100dvh] w-[min(18rem,calc(100vw-2.5rem))] max-w-[85vw] flex-col shadow-xl transition-all duration-200 ease-out ${
            WHITE_SIDEBAR_TEST
              ? "border-r border-slate-200 bg-white"
              : "border-r border-[var(--accent-minimal)] bg-[var(--accent)]"
          } ${
            mobileNavOpen
              ? "translate-x-0 opacity-100"
              : "-translate-x-3 opacity-0"
          }`}
          aria-hidden={!mobileNavOpen}
        >
          <div className="flex shrink-0 justify-end border-b border-[var(--accent-minimal)] px-2 pb-2 pt-2">
            <button
              type="button"
              onClick={closeMobileNav}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--foreground)]/55 transition-colors hover:bg-[var(--accent-minimal)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--foreground)]/15"
              aria-label="Close menu"
              tabIndex={mobileNavOpen ? 0 : -1}
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
            <DashboardSidebar
              onNavigate={closeMobileNav}
              embedInDrawer
            />
          </div>
        </div>
      </div>

      {/* Mobile topbar */}
      <header className="sticky top-0 z-20 flex shrink-0 items-center gap-3 border-b border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-2.5 md:hidden">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--foreground)]/15"
          aria-expanded={mobileNavOpen}
          aria-controls="dashboard-mobile-nav"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
        <span className="min-w-0 truncate text-sm font-semibold text-[var(--foreground)]">
          Dashboard
        </span>
      </header>

      {/* Content area — full width on mobile, offset by sidebar on desktop */}
      <main className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overscroll-y-contain md:h-[100dvh] md:flex-none md:pl-[16.5rem] md:bg-[var(--accent)]">
        <div className="min-h-full bg-[var(--background)] md:rounded-l-[8px]">
          <DashboardRouteTransition>{children}</DashboardRouteTransition>
        </div>
      </main>
    </div>
    </DashboardNewsPanelProvider>
    </AgentUnsavedNavigationProvider>
  );
}
