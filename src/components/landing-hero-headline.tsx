import type { LandingHeroVariant } from "@/lib/landing-hero-variant";

type LandingHeroHeadlineProps = {
  variant: LandingHeroVariant;
};

export function LandingHeroHeadline({ variant }: LandingHeroHeadlineProps) {
  if (variant === "3") {
    return (
      <>
        <h1 className="hero-rise w-full text-[var(--foreground)]">
          <span className="block text-pretty text-[clamp(2rem,4.4vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em]">
            Convert more visitors without hiring a sales team
          </span>
        </h1>

        <p className="hero-rise hero-rise-delay-1 mx-auto mt-5 max-w-[30rem] text-pretty text-[15px] leading-relaxed text-[var(--foreground)]/58 sm:mt-6 sm:max-w-xl sm:text-base sm:leading-relaxed">
          AI agents that sell, answer, and close — 24/7, without sounding like
          bots.
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="hero-rise w-full text-[var(--foreground)]">
        <span className="block text-pretty text-[clamp(2rem,4.4vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em]">
          Your website doesn&apos;t need more traffic.
        </span>
        <span className="mt-1.5 block text-pretty text-[clamp(2rem,4.4vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em] sm:mt-2">
          It needs better conversion.
        </span>
      </h1>

      <p className="hero-rise hero-rise-delay-1 mx-auto mt-5 max-w-[30rem] text-pretty text-[15px] leading-relaxed text-[var(--foreground)]/58 sm:mt-6 sm:max-w-xl sm:text-base sm:leading-relaxed">
        Our AI agent turns visitors into customers by handling objections in
        real time — like your best salesperson.
      </p>
    </>
  );
}
