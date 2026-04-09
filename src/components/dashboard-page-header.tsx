import type { ReactNode } from "react";

type DashboardPageHeaderProps = {
  title: string;
  /** Shown before the title (e.g. alert dot). */
  titleDecoration?: ReactNode;
  description?: ReactNode;
  className?: string;
  /** Optional control (e.g. link) shown on the right on wide screens. */
  actions?: ReactNode;
};

/** Shared page title + subtitle for dashboard routes (matches Overview). */
export function DashboardPageHeader({
  title,
  titleDecoration,
  description,
  className,
  actions,
}: DashboardPageHeaderProps) {
  return (
    <div
      className={[
        "mb-6 flex flex-wrap items-start justify-between gap-4 sm:mb-8",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="min-w-0 flex-1">
        <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-[var(--foreground)] sm:text-2xl md:text-3xl">
          {titleDecoration}
          <span>{title}</span>
        </h1>
        {description ? (
          <p className="mt-1 max-w-full break-words text-sm text-[var(--foreground)]/80">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}
