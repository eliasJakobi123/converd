import type { ReactNode } from "react";

type MarketingPageHeroProps = {
  title: ReactNode;
  description?: ReactNode;
};

/**
 * Same sky gradient + dot grid as the landing hero (`src/app/page.tsx`), with a taller marketing block.
 * Headline area uses a fixed two-line slot (`min-height: 2lh`) so short titles (e.g. Pricing) align with two-line titles (e.g. Top Features).
 */
export function MarketingPageHero({ title, description }: MarketingPageHeroProps) {
  return (
    <section
      className="relative isolate flex min-h-[min(62vh,520px)] flex-col justify-center overflow-hidden bg-white px-5 pb-24 pt-40 sm:px-8 sm:pb-28 sm:pt-44 md:min-h-[min(70vh,600px)] md:pb-32 md:pt-52"
      aria-labelledby="marketing-page-hero-title"
    >
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,#7dd3fc_0%,#ffffff_54%,#ffffff_86%,#ffffff_100%)] marketing-hero-gradient-fade-in"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 z-[1] opacity-[0.28] [background-image:radial-gradient(color-mix(in_srgb,var(--foreground)_9%,transparent)_1px,transparent_1px)] [background-size:20px_20px]"
        aria-hidden
      />

      <div className="relative z-[2] mx-auto w-full max-w-3xl text-center lg:max-w-4xl">
        <div
          className="hero-rise mx-auto flex min-h-[2lh] w-full flex-col justify-center text-[clamp(2.15rem,4.9vw,3.35rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[var(--foreground)]"
        >
          <h1 id="marketing-page-hero-title" className="text-pretty font-inherit text-inherit">
            {title}
          </h1>
        </div>
        {description ? (
          <div className="hero-rise hero-rise-delay-1 mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed text-[var(--foreground)]/58 sm:mt-6 sm:text-[1.05rem]">
            {description}
          </div>
        ) : null}
      </div>
    </section>
  );
}
