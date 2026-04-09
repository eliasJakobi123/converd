"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** DOM id for the news flyout (sidebar `aria-controls`). */
export const DASHBOARD_NEWS_PANEL_ID = "dashboard-news-panel";

type DashboardNewsPanelContextValue = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
};

const DashboardNewsPanelContext =
  createContext<DashboardNewsPanelContextValue | null>(null);

export function DashboardNewsPanelProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((o) => !o), []);

  const value = useMemo(
    () => ({ isOpen, open, close, toggle }),
    [isOpen, open, close, toggle],
  );

  return (
    <DashboardNewsPanelContext.Provider value={value}>
      {children}
    </DashboardNewsPanelContext.Provider>
  );
}

export function useDashboardNewsPanel() {
  const ctx = useContext(DashboardNewsPanelContext);
  if (!ctx) {
    throw new Error(
      "useDashboardNewsPanel must be used within DashboardNewsPanelProvider",
    );
  }
  return ctx;
}

export function useOptionalDashboardNewsPanel() {
  return useContext(DashboardNewsPanelContext);
}
