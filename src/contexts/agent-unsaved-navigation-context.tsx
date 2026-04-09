"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

export type AgentUnsavedGuard = {
  isDirty: boolean;
  /** Reset UI to last saved data (from the in-memory agent session cache / server). */
  discard: () => void;
};

type PendingNav = { href: string; onNavigate?: () => void };

type AgentUnsavedNavigationContextValue = {
  /** Called from agent settings pages when dirty state or discard changes. */
  registerUnsavedGuard: (guard: AgentUnsavedGuard | null) => void;
  /** Returns true if navigation was blocked (caller should have called preventDefault). */
  tryNavigate: (
    e: MouseEvent<HTMLAnchorElement>,
    href: string,
    onNavigate?: () => void,
  ) => boolean;
};

const AgentUnsavedNavigationContext =
  createContext<AgentUnsavedNavigationContextValue | null>(null);

export function AgentUnsavedNavigationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const guardRef = useRef<AgentUnsavedGuard | null>(null);
  const [pendingNav, setPendingNav] = useState<PendingNav | null>(null);

  const registerUnsavedGuard = useCallback((guard: AgentUnsavedGuard | null) => {
    guardRef.current = guard;
  }, []);

  const tryNavigate = useCallback(
    (e: MouseEvent<HTMLAnchorElement>, href: string, onNavigate?: () => void) => {
      if (e.defaultPrevented) return false;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return false;
      }
      if (href === pathname) {
        onNavigate?.();
        return false;
      }
      const g = guardRef.current;
      if (g?.isDirty) {
        e.preventDefault();
        setPendingNav({ href, onNavigate });
        return true;
      }
      return false;
    },
    [pathname],
  );

  const cancelLeave = useCallback(() => {
    setPendingNav(null);
  }, []);

  const confirmLeave = useCallback(() => {
    if (!pendingNav) return;
    const { href, onNavigate } = pendingNav;
    guardRef.current?.discard();
    setPendingNav(null);
    onNavigate?.();
    router.push(href);
  }, [pendingNav, router]);

  const value: AgentUnsavedNavigationContextValue = {
    registerUnsavedGuard,
    tryNavigate,
  };

  return (
    <AgentUnsavedNavigationContext.Provider value={value}>
      {children}
      {pendingNav ? (
        <div
          className="fixed inset-0 z-[200] flex items-end justify-center bg-[var(--foreground)]/30 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] sm:items-center sm:p-4"
          role="presentation"
          onClick={cancelLeave}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unsaved-leave-title"
            aria-describedby="unsaved-leave-desc"
            className="w-full max-w-md rounded-t-[12px] border border-[var(--accent-minimal)] border-b-0 bg-[var(--background)] p-5 shadow-xl ring-1 ring-[var(--foreground)]/[0.04] sm:rounded-[12px] sm:border-b"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="unsaved-leave-title"
              className="text-base font-semibold text-[var(--foreground)]"
            >
              Unsaved changes
            </h2>
            <p
              id="unsaved-leave-desc"
              className="mt-2 text-[13px] leading-relaxed text-[var(--foreground)]/60"
            >
              You have not saved your updates. If you leave now, those edits will be
              lost and the last saved version will be used.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cancelLeave}
                className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-4 py-2.5 text-[13px] font-medium text-[var(--foreground)]/90 transition-colors hover:bg-[var(--accent)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={confirmLeave}
                className="rounded-[8px] bg-[var(--button)] px-4 py-2.5 text-[13px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
              >
                Leave without saving
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AgentUnsavedNavigationContext.Provider>
  );
}

export function useAgentUnsavedNavigation() {
  const ctx = useContext(AgentUnsavedNavigationContext);
  if (!ctx) {
    throw new Error(
      "useAgentUnsavedNavigation must be used within AgentUnsavedNavigationProvider",
    );
  }
  return ctx;
}

/** Optional: use in pages that may render outside the provider (no-op). */
export function useOptionalAgentUnsavedNavigation() {
  return useContext(AgentUnsavedNavigationContext);
}

export function useRegisterAgentUnsavedGuard(isDirty: boolean, discard: () => void) {
  const { registerUnsavedGuard } = useAgentUnsavedNavigation();

  useEffect(() => {
    if (!isDirty) {
      registerUnsavedGuard(null);
      return () => registerUnsavedGuard(null);
    }
    registerUnsavedGuard({ isDirty: true, discard });
    return () => registerUnsavedGuard(null);
  }, [isDirty, discard, registerUnsavedGuard]);
}

export function useWarnBeforeUnloadWhenDirty(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);
}
