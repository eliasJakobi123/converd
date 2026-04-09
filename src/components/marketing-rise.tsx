"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { HTMLAttributes } from "react";
import {
  marketingHeroRiseHidden,
  marketingHeroRiseTransition,
  marketingHeroRiseVisible,
} from "@/lib/marketing-rise-motion";

type MarketingRiseProps = {
  children?: React.ReactNode;
  className?: string;
  delay?: number;
  /** Overrides default rise duration (seconds). */
  duration?: number;
  /** Larger = animation starts earlier while scrolling */
  viewportAmount?: number | "some";
} & Pick<HTMLAttributes<HTMLDivElement>, "aria-hidden">;

export function MarketingRise({
  children,
  className,
  delay = 0,
  duration,
  viewportAmount = 0.22,
  "aria-hidden": ariaHidden,
}: MarketingRiseProps) {
  const reduce = useReducedMotion();

  if (reduce) {
    return (
      <div className={className} aria-hidden={ariaHidden}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      aria-hidden={ariaHidden}
      initial={marketingHeroRiseHidden}
      whileInView={marketingHeroRiseVisible}
      viewport={{ once: true, amount: viewportAmount }}
      transition={{
        ...marketingHeroRiseTransition,
        delay,
        ...(duration !== undefined ? { duration } : {}),
      }}
    >
      {children}
    </motion.div>
  );
}
