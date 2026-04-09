"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  marketingHeroRiseHidden,
  marketingHeroRiseSlowTransition,
  marketingHeroRiseVisible,
} from "@/lib/marketing-rise-motion";

const ctaListVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.04,
    },
  },
};

const ctaItemVariants = {
  hidden: marketingHeroRiseHidden,
  visible: {
    ...marketingHeroRiseVisible,
    transition: marketingHeroRiseSlowTransition,
  },
};

export function LandingCtaSection() {
  const reduce = useReducedMotion();

  const staticBlock = (
    <div className="flex flex-col items-center p-6 text-center sm:p-8 md:p-10">
      <h2 className="text-balance text-[clamp(1.6rem,3.5vw,2.35rem)] font-semibold leading-tight tracking-[-0.02em] text-slate-900">
        Don&apos;t let interested visitors leave without buying.
      </h2>
      <p className="mx-auto mt-3 max-w-2xl text-pretty text-[0.98rem] leading-relaxed text-slate-600 sm:text-[1.02rem]">
        Answer their questions, handle objections, and convert them — instantly.
      </p>
      <div className="mt-6">
        <Link
          href="/signup"
          className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--button)] px-6 text-[0.9rem] font-semibold text-[var(--button-text)] transition hover:brightness-110"
        >
          Build your agent
        </Link>
      </div>
    </div>
  );

  return (
    <section className="bg-white px-5 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8 md:px-10 lg:px-12">
      <div className="mx-auto w-full max-w-[min(100%,60rem)]">
        {reduce ? (
          staticBlock
        ) : (
          <motion.div
            className="flex flex-col items-center p-6 text-center sm:p-8 md:p-10"
            variants={ctaListVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.12 }}
          >
            <motion.h2
              variants={ctaItemVariants}
              className="text-balance text-[clamp(1.6rem,3.5vw,2.35rem)] font-semibold leading-tight tracking-[-0.02em] text-slate-900"
            >
              Don&apos;t let interested visitors leave without buying.
            </motion.h2>
            <motion.p
              variants={ctaItemVariants}
              className="mx-auto mt-3 max-w-2xl text-pretty text-[0.98rem] leading-relaxed text-slate-600 sm:text-[1.02rem]"
            >
              Answer their questions, handle objections, and convert them — instantly.
            </motion.p>
            <motion.div variants={ctaItemVariants} className="mt-6">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--button)] px-6 text-[0.9rem] font-semibold text-[var(--button-text)] transition hover:brightness-110"
              >
                Build your agent
              </Link>
            </motion.div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
