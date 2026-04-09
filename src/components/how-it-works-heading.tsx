"use client";

import { MarketingRise } from "@/components/marketing-rise";
import { marketingHeroRiseSlowTransition } from "@/lib/marketing-rise-motion";

export function HowItWorksHeading() {
  return (
    <MarketingRise viewportAmount={0.12} duration={marketingHeroRiseSlowTransition.duration}>
      <header className="mx-auto max-w-2xl text-center">
        <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] md:text-[1.75rem]">
          Set up your AI sales agent in under 5 minutes and convert visitors 24/7.
        </h2>
      </header>
    </MarketingRise>
  );
}
