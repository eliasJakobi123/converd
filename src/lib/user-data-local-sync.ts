"use client";

import {
  applyConverdUserDataToSessionCache,
  clearAgentSessionCache,
  clearLegacyConverdLocalStorage,
} from "@/lib/agent-session-cache";
import type { ConverdUserData } from "@/lib/user-data";

type ApplyCachesOptions = { dispatchEvent?: boolean };

/**
 * Push cloud agent state into the in-memory session cache (and strip legacy localStorage keys).
 * `ownerUserId` must be the current Supabase user id (from `fetchUserDataWithOwner`), never a stale fetch.
 */
export function applyConverdUserDataToAgentCaches(
  data: ConverdUserData,
  ownerUserId: string,
  options?: ApplyCachesOptions,
) {
  clearLegacyConverdLocalStorage();
  clearAgentSessionCache();
  applyConverdUserDataToSessionCache(data, ownerUserId);
  const dispatch = options?.dispatchEvent !== false;
  if (dispatch && typeof window !== "undefined") {
    window.dispatchEvent(new Event("converd:branding-updated"));
  }
}

/** @deprecated Use `applyConverdUserDataToAgentCaches` — name kept for gradual migration. */
export const applyConverdUserDataToAgentLocalCaches = applyConverdUserDataToAgentCaches;
