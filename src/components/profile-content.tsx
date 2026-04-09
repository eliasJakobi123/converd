"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  CreditCard,
  Download,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Mail,
  User,
  X,
} from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import {
  CONVERD_LEGACY_LOCAL_STORAGE_KEYS,
  clearAgentSessionCache,
  clearLegacyConverdLocalStorage,
  setSessionProfile,
} from "@/lib/agent-session-cache";
import { fetchUserDataWithOwner, saveUserDataSection } from "@/lib/user-data-client";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

const DELETE_CONFIRM_PHRASE = "DELETE";

type ProfileStored = {
  name: string;
  email: string;
  companyName: string;
  companyWebsite: string;
};

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: ReactNode;
}) {
  const cls =
    "mb-1.5 block text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--foreground)]/45";
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className={cls}>
        {children}
      </label>
    );
  }
  return <span className={cls}>{children}</span>;
}

function ProfileSection({
  title,
  description,
  children,
  variant = "default",
}: {
  title: string;
  description?: string;
  children: ReactNode;
  variant?: "default" | "danger";
}) {
  return (
    <section
      className={`rounded-[8px] border p-5 sm:p-6 ${
        variant === "danger"
          ? "border-red-200/90 bg-[var(--background)]"
          : "border-[var(--accent-minimal)] bg-[var(--background)]"
      }`}
    >
      <h2 className="text-sm font-semibold text-[var(--foreground)]">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-sm text-[var(--foreground)]/55">
          {description}
        </p>
      ) : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProfileContent() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [savedSection, setSavedSection] = useState<
    null | "personal" | "company"
  >(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const payload = await fetchUserDataWithOwner();
      const userData = payload?.data;
      if (!cancelled && payload) {
        applyConverdUserDataToAgentCaches(payload.data, payload.userId, {
          dispatchEvent: false,
        });
        const p = payload.data.profile;
        setName(p.name);
        setEmail(p.email);
        setCompanyName(p.companyName);
        setCompanyWebsite(p.companyWebsite);
      }
      if (
        !cancelled &&
        userData?.siteKnowledge &&
        (!userData.profile?.companyName || !userData.profile?.companyWebsite)
      ) {
        setCompanyName((prev) => prev || userData.siteKnowledge?.companyName || "");
        setCompanyWebsite((prev) => prev || userData.siteKnowledge?.sourceUrl || "");
      }
      if (!cancelled && (!userData?.profile?.email || !email)) {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (meRes.ok) {
          const me = (await meRes.json()) as { user?: { email?: string } | null };
          const authEmail = me.user?.email ?? "";
          if (authEmail) setEmail((prev) => prev || authEmail);
        }
      }
      if (!cancelled) setMounted(true);
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const inputClass =
    "w-full min-w-0 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 pl-10 text-[13px] text-[var(--foreground)] outline-none transition-shadow placeholder:text-[var(--foreground)]/35 focus:border-[var(--foreground)]/20 focus:ring-1 focus:ring-inset focus:ring-[var(--foreground)]/12";

  const primaryBtn =
    "inline-flex items-center justify-center gap-2 rounded-[8px] bg-[var(--button)] px-5 py-2.5 text-[13px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15 disabled:pointer-events-none disabled:opacity-50";

  const secondaryBtn =
    "inline-flex items-center justify-center gap-2 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-4 py-2.5 text-[13px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15";

  const saveProfileFields = useCallback(
    (section: "personal" | "company") => {
      setSessionProfile({
        name: name.trim(),
        email: email.trim(),
        companyName: companyName.trim(),
        companyWebsite: companyWebsite.trim(),
      });
      void saveUserDataSection("profile", {
        name: name.trim(),
        email: email.trim(),
        companyName: companyName.trim(),
        companyWebsite: companyWebsite.trim(),
      });
      setSavedSection(section);
      window.setTimeout(() => setSavedSection(null), 2500);
    },
    [name, email, companyName, companyWebsite],
  );

  const handlePasswordSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!newPassword || newPassword !== confirmPassword) {
        setPasswordMessage("New password and confirmation do not match.");
        return;
      }
      if (newPassword.length < 8) {
        setPasswordMessage("New password must be at least 8 characters.");
        return;
      }
      void (async () => {
        const res = await fetch("/api/account/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: newPassword, currentPassword }),
        });
        if (!res.ok) {
          const body = (await res.json()) as { error?: string };
          setPasswordMessage(body.error ?? "Password update failed.");
          return;
        }
        setPasswordMessage("Password updated.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      })();
    },
    [newPassword, confirmPassword, currentPassword],
  );

  const buildExportPayload = useCallback(() => {
    const legacy: Record<string, string | null> = {};
    for (const key of CONVERD_LEGACY_LOCAL_STORAGE_KEYS) {
      legacy[key] =
        typeof window !== "undefined" ? localStorage.getItem(key) : null;
    }
    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      profile: {
        name: name.trim(),
        email: email.trim(),
        companyName: companyName.trim(),
        companyWebsite: companyWebsite.trim(),
      },
      legacyLocalStorageSnapshot: legacy,
      note: "Agent settings are stored in Supabase per user; legacy keys are cleared on sign-in.",
    };
  }, [name, email, companyName, companyWebsite]);

  const handleExport = useCallback(() => {
    setExportBusy(true);
    setExportMessage(null);
    void (async () => {
      try {
        const [authRes, userDataRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/user-data", { cache: "no-store" }),
        ]);

        const authBody = authRes.ok
          ? ((await authRes.json()) as { user?: { id?: string; email?: string } | null })
          : null;

        const userDataBody = userDataRes.ok
          ? ((await userDataRes.json()) as { data?: unknown })
          : null;

        const payload = {
          ...buildExportPayload(),
          authUser: authBody?.user ?? null,
          serverUserData: userDataBody?.data ?? null,
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `converd-export-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } catch {
        setExportMessage("Export failed. Please try again.");
      } finally {
        setExportBusy(false);
      }
    })();
  }, [buildExportPayload]);

  const handleLogout = useCallback(() => {
    setLogoutBusy(true);
    setLogoutMessage(null);
    void (async () => {
      try {
        const res = await fetch("/api/auth/logout", { method: "POST" });
        if (!res.ok) {
          setLogoutMessage("Logout failed. Please try again.");
          return;
        }
        clearLegacyConverdLocalStorage();
        clearAgentSessionCache();
        router.replace("/login");
        router.refresh();
      } catch {
        setLogoutMessage("Logout failed. Please try again.");
      } finally {
        setLogoutBusy(false);
      }
    })();
  }, [router]);

  const handleDeleteAccount = useCallback(() => {
    if (deleteConfirm.trim().toUpperCase() !== DELETE_CONFIRM_PHRASE) return;
    setDeleteMessage(null);
    void (async () => {
      try {
        const res = await fetch("/api/account/delete-data", { method: "POST" });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          setDeleteMessage(body?.error ?? "Delete account failed. Please try again.");
          return;
        }
        clearLegacyConverdLocalStorage();
        clearAgentSessionCache();
        setDeleteOpen(false);
        setDeleteConfirm("");
        router.replace("/login");
        router.refresh();
      } catch {
        setDeleteMessage("Delete account failed. Please try again.");
      }
    })();
  }, [deleteConfirm, router]);

  const deletePhraseOk = useMemo(
    () => deleteConfirm.trim().toUpperCase() === DELETE_CONFIRM_PHRASE,
    [deleteConfirm],
  );

  if (!mounted) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center px-4 py-12">
        <Loader2
          className="h-8 w-8 animate-spin text-[var(--foreground)]/35"
          aria-hidden
        />
        <span className="sr-only">Loading profile…</span>
      </div>
    );
  }

  return (
    <>
      <div className="px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-8">
        <div className="mx-auto max-w-2xl">
          <DashboardPageHeader
            title="Profile"
            description="Account details, password, billing, data export, and account deletion."
          />

          <div className="space-y-6">
            <ProfileSection
              title="Personal details"
              description="Your display name and account email. Email is managed with your sign-in and cannot be changed here."
            >
              <div className="space-y-4">
                <div>
                  <FieldLabel htmlFor="profile-name">Name</FieldLabel>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="profile-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Sam James"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="profile-email">Email</FieldLabel>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-2.5 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="profile-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      readOnly
                      aria-readonly="true"
                      title="Email cannot be changed here"
                      placeholder="you@company.com"
                      className={`${inputClass} cursor-default bg-[var(--accent)]/20 text-[var(--foreground)]/70`}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--foreground)]/45">
                    Contact support if you need to use a different email.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => saveProfileFields("personal")}
                    className={primaryBtn}
                  >
                    Save
                  </button>
                  {savedSection === "personal" ? (
                    <span className="text-sm text-emerald-700/90">Saved.</span>
                  ) : null}
                </div>
              </div>
            </ProfileSection>

            <ProfileSection
              title="Company settings"
              description="Company name and website for your organization. Saved to your secure account data."
            >
              <div className="space-y-4">
                <div>
                  <FieldLabel htmlFor="profile-company-name">
                    Company name
                  </FieldLabel>
                  <div className="relative">
                    <Building2
                      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="profile-company-name"
                      name="companyName"
                      type="text"
                      autoComplete="organization"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme Inc."
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="profile-company-website">
                    Website
                  </FieldLabel>
                  <div className="relative">
                    <Globe
                      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="profile-company-website"
                      name="companyWebsite"
                      type="url"
                      autoComplete="url"
                      inputMode="url"
                      value={companyWebsite}
                      onChange={(e) => setCompanyWebsite(e.target.value)}
                      placeholder="https://example.com"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => saveProfileFields("company")}
                    className={primaryBtn}
                  >
                    Save
                  </button>
                  {savedSection === "company" ? (
                    <span className="text-sm text-emerald-700/90">Saved.</span>
                  ) : null}
                </div>
              </div>
            </ProfileSection>

            <ProfileSection
              title="Change password"
              description="Update your account password."
            >
              <form className="space-y-4" onSubmit={handlePasswordSubmit}>
                <div>
                  <FieldLabel htmlFor="current-password">
                    Current password
                  </FieldLabel>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="current-password"
                      name="currentPassword"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="new-password">New password</FieldLabel>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="new-password"
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="confirm-password">
                    Confirm new password
                  </FieldLabel>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
                      aria-hidden
                    />
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
                {passwordMessage ? (
                  <p className="text-sm text-[var(--foreground)]/70">
                    {passwordMessage}
                  </p>
                ) : null}
                <button type="submit" className={primaryBtn}>
                  Update password
                </button>
              </form>
            </ProfileSection>

            <ProfileSection
              title="Session"
              description="Sign out from your current account."
            >
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logoutBusy}
                  className={secondaryBtn}
                >
                  {logoutBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <LogOut className="h-4 w-4 opacity-80" aria-hidden />
                  )}
                  Logout
                </button>
                {logoutMessage ? (
                  <p className="text-sm text-red-700">{logoutMessage}</p>
                ) : null}
              </div>
            </ProfileSection>

            <ProfileSection
              title="Billing"
              description="Plan and payment method — payment provider integration comes next."
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25">
                    <CreditCard
                      className="h-5 w-5 text-[var(--foreground)]/55"
                      aria-hidden
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--foreground)]">
                      Plan: Starter (demo)
                    </p>
                    <p className="mt-0.5 text-sm text-[var(--foreground)]/55">
                      No card on file. Invoices will show here once billing is
                      live.
                    </p>
                  </div>
                </div>
                <button type="button" className={secondaryBtn} disabled>
                  Manage billing
                </button>
              </div>
            </ProfileSection>

            <ProfileSection
              title="Export data"
              description="Download your profile and locally stored agent settings as JSON."
            >
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  disabled={exportBusy}
                  className={secondaryBtn}
                >
                  <Download className="h-4 w-4 opacity-80" aria-hidden />
                  Download export
                </button>
                {exportMessage ? (
                  <p className="text-sm text-red-700">{exportMessage}</p>
                ) : null}
              </div>
            </ProfileSection>

            <ProfileSection
              variant="danger"
              title="Delete account"
              description="Permanently remove your saved Converd data and sign out."
            >
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="rounded-[8px] border border-red-300/90 bg-[var(--background)] px-4 py-2.5 text-[13px] font-medium text-red-800 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-400/35"
              >
                Delete account
              </button>
            </ProfileSection>
          </div>
        </div>
      </div>

      {/* Export data confirmation popup */}
      <AnimatePresence>
        {exportOpen ? (
          <div
            key="export-backdrop"
            className="fixed inset-0 z-[150] flex items-end justify-center bg-[var(--foreground)]/30 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] sm:items-center sm:p-4"
            role="presentation"
            onClick={() => setExportOpen(false)}
          >
            <motion.div
              key="export-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="export-data-title"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="relative w-full max-w-md overflow-hidden rounded-t-[14px] border border-[var(--accent-minimal)] border-b-0 bg-[var(--background)] shadow-2xl ring-1 ring-[var(--foreground)]/[0.05] sm:rounded-[14px] sm:border-b"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 justify-end border-b border-[var(--accent-minimal)] px-3 py-2 sm:px-4">
                <button
                  type="button"
                  onClick={() => setExportOpen(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[var(--foreground)]/45 transition-colors hover:bg-[var(--accent)]/50 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>

              <div className="px-5 pb-2 pt-3 sm:px-6">
                <div className="flex gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25">
                    <Download
                      className="h-5 w-5 text-[var(--foreground)]/55"
                      aria-hidden
                    />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="export-data-title"
                      className="text-base font-semibold text-[var(--foreground)]"
                    >
                      Export your data
                    </h2>
                    <p className="mt-2 text-sm text-[var(--foreground)]/65">
                      A JSON file containing your profile, agent branding, tone
                      settings, triggers, resources, and site knowledge will be
                      downloaded to your device.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse items-center justify-center gap-2 border-t border-[var(--accent-minimal)] p-4 sm:flex-row sm:justify-center sm:gap-3 sm:p-5">
                <button
                  type="button"
                  className={secondaryBtn}
                  onClick={() => setExportOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={exportBusy}
                  className={primaryBtn}
                  onClick={() => {
                    handleExport();
                    setExportOpen(false);
                  }}
                >
                  {exportBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Download className="h-4 w-4 opacity-80" aria-hidden />
                  )}
                  Download
                </button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Delete account confirmation popup */}
      <AnimatePresence>
        {deleteOpen ? (
          <div
            key="delete-backdrop"
            className="fixed inset-0 z-[150] flex items-end justify-center bg-[var(--foreground)]/30 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] sm:items-center sm:p-4"
            role="presentation"
            onClick={() => {
              setDeleteOpen(false);
              setDeleteConfirm("");
            }}
          >
            <motion.div
              key="delete-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-account-title"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="relative w-full max-w-md overflow-hidden rounded-t-[14px] border border-[var(--accent-minimal)] border-b-0 bg-[var(--background)] shadow-2xl ring-1 ring-[var(--foreground)]/[0.05] sm:rounded-[14px] sm:border-b"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 justify-end border-b border-[var(--accent-minimal)] px-3 py-2 sm:px-4">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteOpen(false);
                    setDeleteConfirm("");
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[var(--foreground)]/45 transition-colors hover:bg-[var(--accent)]/50 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>

              <div className="px-5 pb-2 pt-3 sm:px-6">
                <div className="flex gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-red-100 text-red-700">
                    <AlertTriangle className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="delete-account-title"
                      className="text-base font-semibold text-[var(--foreground)]"
                    >
                      Delete account?
                    </h2>
                    <p className="mt-2 text-sm text-[var(--foreground)]/65">
                      All Converd data in this browser (profile, agent branding,
                      tone, triggers, resources, site knowledge) will be
                      permanently removed. This action cannot be undone.
                    </p>
                    <p className="mt-3 text-sm text-[var(--foreground)]/65">
                      Type{" "}
                      <kbd className="rounded-[6px] border border-[var(--accent-minimal)] bg-[var(--accent)]/40 px-1.5 py-0.5 font-mono text-xs">
                        {DELETE_CONFIRM_PHRASE}
                      </kbd>{" "}
                      to confirm.
                    </p>
                    <input
                      type="text"
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      autoComplete="off"
                      className="mt-2 w-full min-w-0 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 text-[13px] text-[var(--foreground)] outline-none placeholder:text-[var(--foreground)]/35 focus:border-[var(--foreground)]/20 focus:ring-1 focus:ring-inset focus:ring-[var(--foreground)]/12"
                      placeholder={DELETE_CONFIRM_PHRASE}
                      aria-label={`Type ${DELETE_CONFIRM_PHRASE} to confirm`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse items-center justify-center gap-2 border-t border-[var(--accent-minimal)] p-4 sm:flex-row sm:justify-center sm:gap-3 sm:p-5">
                <button
                  type="button"
                  className={secondaryBtn}
                  onClick={() => {
                    setDeleteOpen(false);
                    setDeleteConfirm("");
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!deletePhraseOk}
                  className="rounded-[8px] bg-red-700 px-5 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-900/30 disabled:pointer-events-none disabled:opacity-40"
                  onClick={handleDeleteAccount}
                >
                  Delete permanently
                </button>
              </div>
              {deleteMessage ? (
                <p className="px-4 pb-4 text-sm text-red-700 sm:px-5">
                  {deleteMessage}
                </p>
              ) : null}
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
