"use client";

import Image from "next/image";

export function DashboardNewsContent() {
  return (
    <article className="space-y-3">
      <div className="mx-auto w-full max-w-[20.5rem] overflow-hidden rounded-lg border border-[var(--accent-minimal)]">
        <Image
          src="/slesagentgen2newspic.png"
          alt="New Sales Agent update"
          width={960}
          height={540}
          className="h-auto w-full object-cover"
          priority
        />
      </div>
      <p className="text-sm font-medium text-[var(--foreground)]">
        Meet the new Sales Agent, built to increase your conversion rate.
      </p>

      <div className="space-y-2 border-t border-[var(--accent-minimal)] pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--foreground)]/55">
          Update
        </p>
        <p className="text-sm text-[var(--foreground)]">
          Triggers now support scroll depth, so your agent can appear after a visitor
          scrolls a set percentage of the page. Use it to reach people who are
          actually reading, not just landing and leaving.
        </p>
      </div>
    </article>
  );
}
