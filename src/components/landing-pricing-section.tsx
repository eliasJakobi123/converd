"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { MarketingRise } from "@/components/marketing-rise";
import {
  marketingHeroRiseHidden,
  marketingHeroRiseSlowTransition,
  marketingHeroRiseVisible,
} from "@/lib/marketing-rise-motion";

export type LandingPricingPlan = {
  name: string;
  price: string;
  description: string;
  cta: string;
  points: readonly string[];
  featured: boolean;
};

const listVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.14,
      delayChildren: 0.12,
    },
  },
};

const cardVariants = {
  hidden: marketingHeroRiseHidden,
  visible: {
    ...marketingHeroRiseVisible,
    transition: marketingHeroRiseSlowTransition,
  },
};

export function LandingPricingSection({
  plans,
  showSectionIntro = true,
}: {
  plans: readonly LandingPricingPlan[];
  showSectionIntro?: boolean;
}) {
  const reduce = useReducedMotion();

  return (
    <section id="pricing" className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        {showSectionIntro ? (
          <MarketingRise
            viewportAmount={0.12}
            duration={marketingHeroRiseSlowTransition.duration}
          >
            <header className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] md:text-[1.75rem]">
                Launch your AI sales agent in under 5 minutes
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--foreground)]/70 md:text-base">
                Built for SaaS founders who want more conversions — without more traffic.
              </p>
            </header>
          </MarketingRise>
        ) : null}

        {reduce ? (
          <ul
            className={`grid list-none gap-4 p-0 md:grid-cols-2 md:gap-6${showSectionIntro ? " mt-12" : ""}`}
          >
            {plans.map((plan) => (
              <li
                key={plan.name}
                className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#e8e8e6] bg-[#f5f5f4] p-5 text-[var(--foreground)] shadow-[0_16px_40px_-28px_rgba(15,23,42,0.2)] sm:p-6 md:min-h-[410px] md:rounded-2xl md:p-7 md:shadow-[0_20px_50px_-34px_rgba(15,23,42,0.22)]"
              >
                <div className="relative z-10">
                  <h3 className="text-[1.625rem] font-semibold tracking-tight md:text-[2rem]">
                    {plan.name}
                  </h3>
                  <p className="mt-2.5 max-w-[18rem] text-sm leading-relaxed text-[var(--foreground)]/72 md:mt-3 md:text-base">
                    {plan.description}
                  </p>
                  <div className="mt-4 flex items-end gap-1.5 md:mt-5">
                    <span className="text-[2.1rem] font-semibold leading-none tracking-tight md:text-[2.65rem]">
                      {plan.price}
                    </span>
                    <span className="mb-0.5 text-[0.95rem] text-[var(--foreground)]/75 md:mb-1 md:text-[1.1rem]">
                      {plan.price === "Custom" ? "" : "/mo"}
                    </span>
                  </div>
                </div>
                <ul className="relative z-10 mt-4 space-y-2 md:mt-5 md:space-y-2.5">
                  {plan.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-[0.875rem] md:gap-2.5 md:text-[0.97rem]"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111] md:h-4 md:w-4"
                        aria-hidden
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="relative z-10 mt-auto pt-6 md:pt-8">
                  <a
                    href="/signup"
                    className="inline-flex h-10 w-fit items-center justify-center rounded-full bg-[#0f172a] px-5 text-[13px] font-medium text-white transition hover:brightness-110 md:h-11 md:px-6 md:text-sm"
                  >
                    {plan.cta}
                  </a>
                </div>
                <div
                  className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 md:h-32 ${
                    plan.featured
                      ? "bg-[linear-gradient(180deg,rgba(186,230,253,0)_0%,rgba(186,230,253,0.58)_100%)]"
                      : "bg-[linear-gradient(180deg,rgba(251,191,124,0)_0%,rgba(251,191,124,0.58)_100%)]"
                  }`}
                  aria-hidden
                />
              </li>
            ))}
          </ul>
        ) : (
          <motion.ul
            className={`grid list-none gap-4 p-0 md:grid-cols-2 md:gap-6${showSectionIntro ? " mt-12" : ""}`}
            variants={listVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            {plans.map((plan) => (
              <motion.li
                key={plan.name}
                variants={cardVariants}
                className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#e8e8e6] bg-[#f5f5f4] p-5 text-[var(--foreground)] shadow-[0_16px_40px_-28px_rgba(15,23,42,0.2)] sm:p-6 md:min-h-[410px] md:rounded-2xl md:p-7 md:shadow-[0_20px_50px_-34px_rgba(15,23,42,0.22)]"
              >
                <div className="relative z-10">
                  <h3 className="text-[1.625rem] font-semibold tracking-tight md:text-[2rem]">
                    {plan.name}
                  </h3>
                  <p className="mt-2.5 max-w-[18rem] text-sm leading-relaxed text-[var(--foreground)]/72 md:mt-3 md:text-base">
                    {plan.description}
                  </p>
                  <div className="mt-4 flex items-end gap-1.5 md:mt-5">
                    <span className="text-[2.1rem] font-semibold leading-none tracking-tight md:text-[2.65rem]">
                      {plan.price}
                    </span>
                    <span className="mb-0.5 text-[0.95rem] text-[var(--foreground)]/75 md:mb-1 md:text-[1.1rem]">
                      {plan.price === "Custom" ? "" : "/mo"}
                    </span>
                  </div>
                </div>
                <ul className="relative z-10 mt-4 space-y-2 md:mt-5 md:space-y-2.5">
                  {plan.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-[0.875rem] md:gap-2.5 md:text-[0.97rem]"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111] md:h-4 md:w-4"
                        aria-hidden
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="relative z-10 mt-auto pt-6 md:pt-8">
                  <a
                    href="/signup"
                    className="inline-flex h-10 w-fit items-center justify-center rounded-full bg-[#0f172a] px-5 text-[13px] font-medium text-white transition hover:brightness-110 md:h-11 md:px-6 md:text-sm"
                  >
                    {plan.cta}
                  </a>
                </div>
                <div
                  className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 md:h-32 ${
                    plan.featured
                      ? "bg-[linear-gradient(180deg,rgba(186,230,253,0)_0%,rgba(186,230,253,0.58)_100%)]"
                      : "bg-[linear-gradient(180deg,rgba(251,191,124,0)_0%,rgba(251,191,124,0.58)_100%)]"
                  }`}
                  aria-hidden
                />
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </section>
  );
}
