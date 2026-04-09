"use client";

import { ArrowRight } from "lucide-react";

export function HeroBuildAgentSubmit() {
  return (
    <button
      type="submit"
      className="group relative grid shrink-0 place-items-center border-l border-slate-200/70 bg-[var(--button)] px-4 text-[12px] font-medium tracking-tight text-[var(--button-text)] transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.985] sm:px-5 sm:text-[13px]"
    >
      <span className="col-start-1 row-start-1 transition-opacity duration-200 ease-out group-hover:opacity-0">
        Build your agent
      </span>
      <span
        className="col-start-1 row-start-1 -translate-x-2 opacity-0 transition-all duration-200 ease-out group-hover:translate-x-0 group-hover:opacity-100"
        aria-hidden
      >
        <ArrowRight
          className="size-[1.12rem] origin-center scale-x-[1.28] sm:size-[1.2rem] sm:scale-x-[1.25]"
          strokeWidth={2.25}
        />
      </span>
    </button>
  );
}
