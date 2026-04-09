"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  clearAgentSessionCache,
  clearConverdSessionStorage,
  clearLegacyConverdLocalStorage,
} from "@/lib/agent-session-cache";
import { fetchUserDataWithOwner } from "@/lib/user-data-client";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

/**
 * Loads `user_settings` from Supabase into the in-memory agent session cache.
 * Runs once per dashboard mount so `loadBranding()` / `loadTriggers()` never read another account’s legacy localStorage.
 */
export function ConverdUserDataHydration() {
  const fetchGenerationRef = useRef(0);

  useMemo(() => {
    if (typeof window === "undefined") return;
    clearLegacyConverdLocalStorage();
    clearConverdSessionStorage();
    clearAgentSessionCache();
  }, []);

  useEffect(() => {
    const generation = ++fetchGenerationRef.current;
    let cancelled = false;
    void (async () => {
      const payload = await fetchUserDataWithOwner();
      if (cancelled || generation !== fetchGenerationRef.current) return;
      if (payload) {
        applyConverdUserDataToAgentCaches(payload.data, payload.userId);
      } else {
        clearLegacyConverdLocalStorage();
        clearAgentSessionCache();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
