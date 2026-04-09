"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { MarketingRise } from "@/components/marketing-rise";
import {
  marketingHeroRiseEase,
  marketingHeroRiseSlowTransition,
} from "@/lib/marketing-rise-motion";

export type LandingFaqItem = {
  question: string;
  answer: string;
};

const faqListVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.12,
    },
  },
};

const faqItemVariants = {
  hidden: {
    opacity: 0,
    y: 14,
    filter: "blur(5px)",
  },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: {
      duration: 0.72,
      ease: marketingHeroRiseEase,
    },
  },
};

const faqCardClass =
  "group rounded-2xl border border-[var(--foreground)]/[0.07] bg-[var(--background)] shadow-[0_1px_0_rgba(255,255,255,0.88)_inset,0_8px_32px_-12px_rgba(15,23,42,0.1)] transition-[box-shadow,border-color,transform] duration-300 ease-out hover:border-[var(--foreground)]/[0.1] hover:shadow-[0_1px_0_rgba(255,255,255,0.92)_inset,0_16px_48px_-16px_rgba(15,23,42,0.14)]";

function FaqDetailsBody({ item }: { item: LandingFaqItem }) {
  return (
    <>
      <summary className="flex cursor-pointer list-none items-start gap-4 px-5 py-4 marker:content-none sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 text-left text-[0.94rem] font-semibold leading-snug tracking-[-0.02em] text-[var(--foreground)] sm:text-[0.98rem]">
          {item.question}
        </span>
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--foreground)]/[0.05] text-[var(--foreground)]/45 ring-1 ring-[var(--foreground)]/[0.06] transition-[background-color,color,transform] duration-300 group-open:bg-[var(--foreground)]/[0.08] group-open:text-[var(--foreground)]/70">
          <ChevronDown
            className="size-4 shrink-0 transition-transform duration-300 ease-out group-open:rotate-180"
            aria-hidden
          />
        </span>
      </summary>
      <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out group-open:grid-rows-[1fr]">
        <div className="overflow-hidden">
          <div className="border-t border-[var(--foreground)]/[0.06] bg-[color-mix(in_srgb,var(--accent)_65%,var(--background))] px-5 pb-5 pt-4 opacity-0 -translate-y-1 transition-[opacity,transform] duration-300 ease-out group-open:translate-y-0 group-open:opacity-100 sm:px-6 sm:pb-6 sm:pt-5">
            <p className="text-[0.9rem] leading-[1.65] text-[var(--foreground)]/64 sm:text-[0.92rem]">
              {item.answer}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

export function LandingFaqSection({ items }: { items: readonly LandingFaqItem[] }) {
  const reduce = useReducedMotion();

  return (
    <section id="faq" className="relative z-20 bg-white py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-5 sm:px-6">
        <MarketingRise
          viewportAmount={0.12}
          duration={marketingHeroRiseSlowTransition.duration}
        >
          <header className="mx-auto max-w-3xl text-center">
            <h2 className="text-balance tracking-[-0.03em] text-[var(--foreground)]">
              <span className="block text-[clamp(1.35rem,3vw,1.65rem)] font-semibold leading-tight text-[var(--foreground)]/88">
                Questions?
              </span>
              <span className="mt-2 block text-[clamp(1.65rem,3.8vw,2.25rem)] font-semibold leading-[1.12] md:mt-2.5">
                We&apos;re Glad You Asked.
              </span>
            </h2>
          </header>
        </MarketingRise>

        {reduce ? (
          <div className="mt-12 flex flex-col gap-4 sm:mt-14">
            {items.map((item) => (
              <details key={item.question} className={`${faqCardClass} overflow-hidden`}>
                <FaqDetailsBody item={item} />
              </details>
            ))}
          </div>
        ) : (
          <motion.div
            className="mt-12 flex flex-col gap-4 sm:mt-14"
            variants={faqListVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.18 }}
          >
            {items.map((item) => (
              <motion.details
                key={item.question}
                variants={faqItemVariants}
                className={`${faqCardClass} overflow-hidden`}
              >
                <FaqDetailsBody item={item} />
              </motion.details>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
}
