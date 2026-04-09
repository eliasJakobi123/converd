"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  marketingHeroRiseHidden,
  marketingHeroRiseSlowTransition,
  marketingHeroRiseVisible,
} from "@/lib/marketing-rise-motion";

export type FeatureItem = {
  tag?: string;
  title: string;
  description: string;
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

function FeatureCard({ tag, title, description }: FeatureItem) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-[var(--accent-minimal)] bg-[var(--accent)] p-6 shadow-[0_1px_0_rgba(255,255,255,0.65)_inset] transition-[box-shadow,transform] duration-200 hover:shadow-[0_18px_40px_-28px_rgba(15,23,42,0.22)] sm:p-7">
      {tag ? (
        <span className="mb-4 inline-flex w-fit rounded-full border border-[var(--foreground)]/12 bg-[var(--background)]/60 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-[var(--foreground)]/55">
          {tag}
        </span>
      ) : null}
      <h2 className="text-[1.05rem] font-semibold leading-snug tracking-tight text-[var(--foreground)] sm:text-lg">
        {title}
      </h2>
      <p className="mt-2.5 flex-1 text-[0.9rem] leading-relaxed text-[var(--foreground)]/68 sm:text-[0.92rem]">
        {description}
      </p>
    </article>
  );
}

export function FeaturesPageGrid({ items }: { items: readonly FeatureItem[] }) {
  const reduce = useReducedMotion();

  if (reduce) {
    return (
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-6">
        {items.map((item) => (
          <FeatureCard key={item.title} {...item} />
        ))}
      </div>
    );
  }

  return (
    <motion.div
      className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-6"
      variants={listVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
    >
      {items.map((item) => (
        <motion.div key={item.title} variants={cardVariants} className="h-full min-h-0">
          <FeatureCard {...item} />
        </motion.div>
      ))}
    </motion.div>
  );
}
