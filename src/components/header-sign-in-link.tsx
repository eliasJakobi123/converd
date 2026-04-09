"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeaderSignInLink({
  className = "",
  onClick,
}: {
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href="/login"
      onClick={onClick}
      className={`group relative inline-grid shrink-0 place-items-center rounded-lg bg-[var(--button)] px-4 py-2 text-sm font-medium tracking-tight text-[var(--button-text)] transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.985] ${className}`}
    >
      <span className="col-start-1 row-start-1 transition-opacity duration-200 ease-out group-hover:opacity-0">
        Sign in
      </span>
      <span
        className="col-start-1 row-start-1 -translate-x-2 opacity-0 transition-all duration-200 ease-out group-hover:translate-x-0 group-hover:opacity-100"
        aria-hidden
      >
        <ArrowRight
          className="size-[1.05rem] origin-center scale-x-[1.28] sm:size-[1.1rem] sm:scale-x-[1.25]"
          strokeWidth={2.25}
        />
      </span>
    </Link>
  );
}
