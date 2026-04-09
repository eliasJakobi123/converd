"use client";

import type { ConverdUserData, UserDataSection } from "@/lib/user-data";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

export type UserDataWithOwner = { data: ConverdUserData; userId: string };

/**
 * Loads user settings and drops the response if it is not for the **current** session user.
 * This prevents in-flight `/api/user-data` from account B from overwriting the cache after switching to A.
 */
export async function fetchUserDataWithOwner(): Promise<UserDataWithOwner | null> {
  try {
    const [udRes, meRes] = await Promise.all([
      fetch("/api/user-data", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch("/api/auth/me", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      }),
    ]);

    const meJson = meRes.ok
      ? ((await meRes.json()) as { user?: { id?: string } | null })
      : null;
    const currentId = meJson?.user?.id ?? null;
    if (!currentId) return null;

    if (!udRes.ok) return null;
    const json = (await udRes.json()) as {
      data?: ConverdUserData;
      userId?: string;
      error?: string;
    };
    if (!json.data || typeof json.userId !== "string") return null;
    if (json.userId !== currentId) return null;

    return { data: json.data, userId: json.userId };
  } catch {
    return null;
  }
}

export async function fetchUserData(): Promise<ConverdUserData | null> {
  const r = await fetchUserDataWithOwner();
  return r?.data ?? null;
}

export type SaveUserDataOptions = {
  /**
   * When false, skip reloading `/api/user-data` into the session cache after save.
   * Use for batched writes, then call `fetchUserData` + `applyConverdUserDataToAgentCaches` once.
   */
  syncSession?: boolean;
};

export async function saveUserDataSection<T extends UserDataSection>(
  section: T,
  data: ConverdUserData[T],
  options?: SaveUserDataOptions,
): Promise<boolean> {
  try {
    const res = await fetch("/api/user-data", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ section, data }),
    });
    if (!res.ok) return false;
    if (options?.syncSession === false) return true;
    const fresh = await fetchUserDataWithOwner();
    if (fresh) {
      applyConverdUserDataToAgentCaches(fresh.data, fresh.userId);
    }
    return true;
  } catch {
    return false;
  }
}

export async function switchOrganization(organizationId: string): Promise<boolean> {
  try {
    const res = await fetch("/api/user-data", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ switchOrganizationId: organizationId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function addOrganization(
  domain: string,
): Promise<{ ok: true } | { ok: false; error?: string; status: number }> {
  try {
    const res = await fetch("/api/user-data", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ addOrganization: { domain } }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: body.error, status: res.status };
  } catch {
    return { ok: false, error: "Network error", status: 0 };
  }
}
