"use client";

import dynamic from "next/dynamic";

const ToneContent = dynamic(
  () =>
    import("@/components/tone-content-v2").then((mod) => ({
      default: mod.ToneContentV2,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 sm:mb-8">
            <div className="h-7 w-48 max-w-full animate-pulse rounded-md bg-[var(--accent-minimal)] sm:h-8" />
            <div className="mt-2 h-4 w-full max-w-xl animate-pulse rounded-md bg-[var(--accent-minimal)]/80" />
          </div>
          <div className="flex w-full min-w-0 flex-col gap-4 lg:flex-row lg:gap-8">
            <div className="h-96 min-w-0 flex-1 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/15" />
            <div className="h-56 w-full shrink-0 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/10 lg:h-[28rem] lg:w-[392px]" />
          </div>
        </div>
      </div>
    ),
  },
);

export function ToneClient() {
  return <ToneContent />;
}
