import type { Metadata } from "next";
import { LandingCtaSection } from "@/components/landing-cta-section";
import { MarketingPageHero } from "@/components/marketing-page-hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why Converd exists: to turn unanswered visitor questions into real customer conversations.",
};

export default function AboutPage() {
  return (
    <div className="flex min-h-full w-full max-w-none flex-1 flex-col">
      <SiteHeader />
      <main className="flex min-h-0 w-full flex-1 flex-col">
        <MarketingPageHero
          title="About Converd"
          description="Built to stop high-intent visitors from leaving when their questions go unanswered."
        />

        <section className="mx-auto w-full max-w-[min(100%,60rem)] px-5 pb-6 pt-2 sm:px-8 md:px-10 lg:px-12">
          <div className="p-1 sm:p-2">
            <h2 className="text-balance text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              We started Converd because too many great products lose great people.
            </h2>
            <p className="mt-4 text-[0.98rem] leading-relaxed text-[var(--foreground)]/72 sm:text-[1.04rem]">
              Every day, potential customers arrive on websites with real intent and real questions.
              But when no one answers in the moment, they leave. Not because the product is wrong,
              but because uncertainty wins. Those missed conversations become missed trust, missed
              signups, and revenue left on the table.
            </p>
            <p className="mt-4 text-[0.98rem] leading-relaxed text-[var(--foreground)]/72 sm:text-[1.04rem]">
              Converd was founded to solve exactly that. We help teams respond instantly, guide each
              visitor with clarity, and turn hesitation into confident decisions. Our mission is
              simple: fewer lost opportunities, more meaningful customer relationships, and better
              conversion from the traffic you already worked hard to earn.
            </p>
          </div>
        </section>
        <LandingCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
