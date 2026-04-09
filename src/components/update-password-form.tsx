"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export function UpdatePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Could not update password.");
        return;
      }
      router.replace("/dashboard/overview");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-xl border border-[var(--accent-minimal)] bg-white p-8"
    >
      <div>
        <label htmlFor="new-password" className="mb-2 block text-sm font-medium text-[var(--foreground)]">
          New password
        </label>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
            aria-hidden
          />
          <input
            id="new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="min. 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="w-full rounded-md border border-[var(--accent-minimal)] bg-white py-2.5 pl-10 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground)]/40 outline-none ring-[var(--button)]/20 transition-[box-shadow] focus:border-[var(--button)]/30 focus:ring-2"
          />
        </div>
      </div>

      {error ? <p className="text-sm text-red-700/90">{error}</p> : null}

      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center rounded-md bg-[var(--button)] py-3 text-sm font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
      >
        {busy ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
