"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";

export function SignupForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = (await res.json()) as {
        error?: string;
        redirectTo?: string;
        requiresEmailConfirmation?: boolean;
        message?: string;
      };
      if (!res.ok) {
        setError(body.error ?? "Sign up failed.");
        return;
      }
      if (body.redirectTo) {
        router.replace(body.redirectTo);
        router.refresh();
        return;
      }
      if (body.requiresEmailConfirmation) {
        setSuccess(body.message ?? "Account created. Please verify your email.");
        return;
      }
      setSuccess("Account created.");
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
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-medium text-[var(--foreground)]"
        >
          Email
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
            aria-hidden
          />
          <input
            id="email"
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

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-[var(--foreground)]"
        >
          Password
        </label>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground)]/40"
            aria-hidden
          />
          <input
            id="password"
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
      {success ? <p className="text-sm text-emerald-700/90">{success}</p> : null}

      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center rounded-md bg-[var(--button)] py-3 text-sm font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
      >
        {busy ? "Creating account..." : "Create account"}
      </button>

      <p className="text-center text-sm text-[var(--foreground)]/65">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[var(--foreground)]">
          Sign in
        </Link>
      </p>
    </form>
  );
}
