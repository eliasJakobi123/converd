"use client";

import dynamic from "next/dynamic";

const BrandingContent = dynamic(
  () =>
    import("@/components/branding-content").then((mod) => ({
      default: mod.BrandingContent,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 sm:mb-8">
            <div className="h-7 w-40 max-w-full animate-pulse rounded-md bg-[var(--accent-minimal)] sm:h-8" />
          </div>
          <div className="flex w-full min-w-0 flex-col gap-4 lg:flex-row lg:gap-8 xl:gap-10">
            <div className="h-64 min-w-0 w-full flex-1 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/15 sm:h-72" />
            <div className="h-56 w-full shrink-0 animate-pulse rounded-xl border border-[var(--accent-minimal)] bg-[var(--accent)]/10 shadow-sm lg:h-[28rem] lg:w-[392px] lg:border-0 lg:bg-[var(--accent)]/15 lg:shadow-lg lg:ring-1 lg:ring-[var(--foreground)]/[0.06]" />
          </div>
        </div>
      </div>
    ),
  },
);

export function BrandingClient() {
  return <BrandingContent />;
}
