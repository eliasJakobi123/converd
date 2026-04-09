"use client";

import dynamic from "next/dynamic";

const TriggersContent = dynamic(
  () =>
    import("@/components/triggers-content").then((mod) => ({
      default: mod.TriggersContent,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 sm:mb-8">
            <div className="h-7 w-40 max-w-full animate-pulse rounded-md bg-[var(--accent-minimal)] sm:h-8" />
            <div className="mt-2 h-4 w-full max-w-xl animate-pulse rounded-md bg-[var(--accent-minimal)]/80" />
          </div>
          <div className="space-y-4">
            <div className="h-56 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/15" />
            <div className="h-40 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/15" />
            <div className="h-36 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/15" />
          </div>
        </div>
      </div>
    ),
  },
);

export function TriggersClient() {
  return <TriggersContent />;
}
