import { headers } from "next/headers";
import { RevenueFeaturesSection } from "@/components/revenue-features-section";
import { ConversionStepsSection } from "@/components/conversion-steps-section";
import { LandingFaqSection } from "@/components/landing-faq-section";
import { LandingToolsCompatSection } from "@/components/landing-tools-compat-section";
import { LandingPricingSection } from "@/components/landing-pricing-section";
import { LandingCtaSection } from "@/components/landing-cta-section";
import { HeroBuildAgentSubmit } from "@/components/hero-build-agent-submit";
import { HowItWorksHeading } from "@/components/how-it-works-heading";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { StickyScrollHeadline } from "@/components/sticky-scroll-headline";
import { landingFaqItems, landingPricingPlans } from "@/lib/landing-marketing-content";
import { LandingHeroHeadline } from "@/components/landing-hero-headline";
import {
  LANDING_HERO_VARIANT_HEADER,
  parseLandingHeroVariant,
} from "@/lib/landing-hero-variant";

const conversionSteps = [
  {
    title: "Step 1: Enter your URL",
    description:
      "Paste your website URL and we'll start setting up your AI agent right away.",
    imageSrc: "/4.png",
    imageAlt: "Step 1: Enter your website URL",
  },
  {
    title: "Step 2: AI scans your site",
    description:
      "The AI scans your key pages and creates a reliable knowledge base for your agent.",
    imageSrc: "/5.png",
    imageAlt: "Step 2: AI scans your website content",
  },
  {
    title: "Step 3: Add the snippet",
    description:
      "Copy the code snippet, add it to your site, and launch your AI agent in minutes.",
    imageSrc: "/6.png",
    imageAlt: "Step 3: Copy and embed the code snippet",
  },
] as const;

export default async function LandingPage() {
  const requestHeaders = await headers();
  const heroVariant = parseLandingHeroVariant(
    requestHeaders.get(LANDING_HERO_VARIANT_HEADER),
  );

  return (
    <div className="flex min-h-full w-full max-w-none flex-1 flex-col">
      <SiteHeader />
      <main className="flex min-h-0 w-full flex-1 flex-col">
        <section className="relative isolate flex min-h-[min(92vh,900px)] flex-col justify-center overflow-hidden bg-white px-5 py-36 sm:px-8 sm:py-40 md:min-h-[min(96vh,980px)] md:py-48">
          <div
            className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,#7dd3fc_0%,#ffffff_54%,#ffffff_86%,#ffffff_100%)] marketing-hero-gradient-fade-in"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 z-[1] opacity-[0.28] [background-image:radial-gradient(color-mix(in_srgb,var(--foreground)_9%,transparent)_1px,transparent_1px)] [background-size:20px_20px]"
            aria-hidden
          />

          <div className="relative z-[2] mx-auto mt-10 w-full max-w-5xl text-center sm:mt-12 lg:mt-14 lg:max-w-6xl">
            <LandingHeroHeadline variant={heroVariant} />

            <form
              className="hero-rise hero-rise-delay-2 mx-auto mt-8 max-w-lg sm:mt-9"
              action="/signup"
              method="get"
            >
              <label htmlFor="hero-site-url" className="sr-only">
                Website URL
              </label>
              <div className="flex h-12 items-stretch overflow-hidden rounded-full border border-slate-300/80 bg-white/75 pl-3.5 shadow-[0_12px_40px_-16px_rgba(15,23,42,0.18),0_0_0_1px_rgba(255,255,255,0.65)_inset] backdrop-blur-xl transition-[box-shadow,border-color] duration-200 focus-within:border-slate-300/90 focus-within:shadow-[0_14px_38px_-16px_rgba(15,23,42,0.22),0_0_0_1px_rgba(255,255,255,0.7)_inset] sm:h-[3.25rem] sm:pl-4">
                <input
                  id="hero-site-url"
                  name="url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="yoursite.com"
                  className="min-w-0 flex-1 border-0 bg-transparent py-1.5 pr-2 text-[14px] text-[var(--foreground)] outline-none ring-0 placeholder:text-[var(--foreground)] placeholder:opacity-[0.38] placeholder:transition-opacity placeholder:duration-200 placeholder:ease-out focus:placeholder:opacity-0 sm:text-[15px]"
                />
                <HeroBuildAgentSubmit />
              </div>
            </form>
          </div>
        </section>

        <StickyScrollHeadline
          className="bg-white pb-2 pt-20 md:pb-4 md:pt-28"
          text={`Built for SaaS founders with everything they
need to drive more revenue.`}
        />

        <section id="features" className="bg-white pt-10 pb-10 md:pt-20 lg:pb-0">
          <RevenueFeaturesSection />
        </section>

        <section id="how-it-works" className="relative z-20 bg-white py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-6">
            <HowItWorksHeading />

            <ConversionStepsSection steps={conversionSteps} />
          </div>
        </section>

        <LandingToolsCompatSection />

        <LandingPricingSection plans={landingPricingPlans} />

        <LandingFaqSection items={landingFaqItems} />
        <LandingCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
