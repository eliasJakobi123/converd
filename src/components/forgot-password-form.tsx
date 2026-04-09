"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail } from "lucide-react";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = (await res.json()) as { error?: string; ok?: boolean; message?: string };
      if (!res.ok) {
        setError(body.error ?? "Something went wrong.");
        return;
      }
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-[var(--accent-minimal)] bg-white p-8 text-center">
        <p className="text-sm leading-relaxed text-[var(--foreground)]/80">
          If an account exists for <span className="font-medium text-[var(--foreground)]">{email}</span>,
          we sent a reset link. Check your inbox and spam folder.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block text-sm font-medium text-[var(--foreground)] underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-xl border border-[var(--accent-minimal)] bg-white p-8"
    >
      <div>
        <label htmlFor="forgot-email" className="mb-2 block text-sm font-medium text-[var(--foreground)]">
          Email
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
            aria-hidden
          />
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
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
        {busy ? "Sending…" : "Send reset link"}
      </button>

      <p className="text-center text-sm text-[var(--foreground)]/60">
        <Link href="/login" className="font-medium text-[var(--foreground)]">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
