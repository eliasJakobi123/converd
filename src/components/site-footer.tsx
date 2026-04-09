"use client";

import Link from "next/link";
import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { MarketingRise } from "@/components/marketing-rise";

const legalLinks = [
  { href: "/imprint", label: "Imprint" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

const companyLinks = [
  { href: "/pricing", label: "Pricing" },
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
] as const;

const toolsLinks = [{ href: "/tools", label: "Free to use tools" }] as const;

const careerLinks = [
  { href: "/career", label: "Career (coming soon)" },
] as const;

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { href: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-[var(--button-text)]/45">
        {title}
      </p>
      <ul className="flex flex-col gap-1.5">
        {links.map((item) => (
          <li key={item.href + item.label}>
            <Link
              href={item.href}
              className="text-[0.84rem] font-medium text-[var(--button-text)]/88 transition hover:text-[var(--button-text)]"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Matches previous Tailwind linear footer band; used with animated radial overlay */
const FOOTER_LINEAR_GRADIENT = `linear-gradient(180deg, var(--background) 0%, var(--background) 5%, color-mix(in srgb, #fdba74 52%, var(--background)) 20%, color-mix(in srgb, #fb923c 58%, #fdba74) 38%, #fb923c 62%, #f97316 76%, #ea580c 88%, #ea580c 96%, #c2410c 100%)`;

/** Warm highlight that “breathes” over the linear base */
const FOOTER_RADIAL_STOPS =
  "rgba(255, 247, 237, 0.28) 0%, rgba(253, 186, 116, 0.42) 18%, rgba(251, 146, 60, 0.22) 42%, rgba(234, 88, 12, 0.08) 62%, transparent 78%";

const FOOTER_BREATHING = {
  startingGap: 44,
  breathingRange: 11,
  animationSpeed: 0.06,
  topOffset: 20,
} as const;

function setFooterBackground(
  el: HTMLDivElement,
  radialWidth: number,
  topOffset: number,
) {
  const radial = `radial-gradient(${radialWidth}% ${radialWidth + topOffset}% at 50% 20%, ${FOOTER_RADIAL_STOPS})`;
  el.style.backgroundImage = `${FOOTER_LINEAR_GRADIENT}, ${radial}`;
}

function FooterBreathingGradientLayer({
  className,
  breathing = true,
}: {
  className?: string;
  breathing?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const { startingGap, breathingRange, animationSpeed, topOffset } =
      FOOTER_BREATHING;

    if (reduceMotion || !breathing) {
      setFooterBackground(el, startingGap, topOffset);
      return;
    }

    let width = startingGap;
    let directionWidth: 1 | -1 = 1;
    let raf = 0;

    const animateGradient = () => {
      const max = startingGap + breathingRange;
      const min = startingGap - breathingRange;
      if (width >= max) directionWidth = -1;
      if (width <= min) directionWidth = 1;
      width += directionWidth * animationSpeed;

      setFooterBackground(el, width, topOffset);
      raf = requestAnimationFrame(animateGradient);
    };

    raf = requestAnimationFrame(animateGradient);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion, breathing]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        backgroundImage: `${FOOTER_LINEAR_GRADIENT}, radial-gradient(${FOOTER_BREATHING.startingGap}% ${FOOTER_BREATHING.startingGap + FOOTER_BREATHING.topOffset}% at 50% 20%, ${FOOTER_RADIAL_STOPS})`,
      }}
    />
  );
}

export function SiteFooter() {
  return (
    <div className="mt-auto w-full min-w-0 shrink-0 self-stretch overflow-hidden bg-[var(--background)] px-5 pb-0 pt-12 sm:px-8 sm:pt-14 md:px-10 md:pt-16 lg:px-12 lg:pt-20">
      {/* overflow-hidden: gradient must not paint over the CTA above this footer block */}
      {/* Bottom padding lives inside so the gradient fills beneath the card (no white band) */}
      <div className="relative mx-auto w-full max-w-[min(100%,60rem)] pb-10 sm:pb-12 md:pb-14 lg:pb-16">
        <MarketingRise
          className="pointer-events-none absolute bottom-0 left-1/2 top-[-4rem] z-0 w-screen max-w-none -translate-x-1/2 sm:top-[-5rem] md:top-[-6rem] lg:top-[-7rem]"
          delay={0.24}
          viewportAmount={0.08}
          aria-hidden
        >
          <FooterBreathingGradientLayer className="absolute inset-0 size-full min-h-full" />
        </MarketingRise>

        <div className="relative z-[2] mt-6 sm:mt-7 md:mt-8 lg:mt-10">
          <footer>
            {/* Whole card uses same motion as hero headline (`marketing-rise-motion` ↔ `hero-rise` in globals.css) */}
            <MarketingRise
              className="relative isolate flex w-full flex-col gap-5 overflow-hidden rounded-2xl border border-white/12 bg-[var(--button)] px-5 py-6 sm:gap-5 sm:px-6 sm:py-7 md:px-7 md:py-7 lg:px-8 lg:py-8"
              viewportAmount={0.12}
            >
              <Link
                href="/"
                className="relative z-[1] flex h-12 max-w-[8rem] shrink-0 items-center justify-center overflow-hidden transition-opacity hover:opacity-85 sm:h-[3.25rem] sm:max-w-[8.25rem]"
                aria-label="Converd home"
              >
                <Image
                  src="/logo.png"
                  alt=""
                  width={240}
                  height={240}
                  className="h-11 w-auto max-w-full object-contain object-center brightness-0 invert sm:h-12"
                  aria-hidden
                />
              </Link>

              <div className="relative z-[1] grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                <FooterColumn title="Company" links={companyLinks} />
                <FooterColumn title="Tools" links={toolsLinks} />
                <FooterColumn title="Career" links={careerLinks} />
              </div>

              <div className="relative z-[1] border-t border-white/10 pt-4 sm:pt-5">
                <p className="text-[0.7rem] font-medium text-[var(--button-text)]/62">
                  © {new Date().getFullYear()} Converd
                </p>
              </div>

              <div className="relative z-[1] flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[0.62rem] font-medium text-[var(--button-text)]/50">
                <span className="uppercase tracking-[0.12em] text-[var(--button-text)]/40">
                  Legal
                </span>
                {legalLinks.map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    className="transition hover:text-[var(--button-text)]/70"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </MarketingRise>
          </footer>
        </div>
      </div>
    </div>
  );
}
