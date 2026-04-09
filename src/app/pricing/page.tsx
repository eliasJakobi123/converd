import type { Metadata } from "next";
import { LandingFaqSection } from "@/components/landing-faq-section";
import { LandingPricingSection } from "@/components/landing-pricing-section";
import { LandingCtaSection } from "@/components/landing-cta-section";
import { MarketingPageHero } from "@/components/marketing-page-hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { landingFaqItems, landingPricingPlans } from "@/lib/landing-marketing-content";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Converd plans for SaaS teams. Start with a 2-week free trial.",
};

export default function PricingPage() {
  return (
    <div className="flex min-h-full w-full max-w-none flex-1 flex-col">
      <SiteHeader />
      <main className="flex min-h-0 w-full flex-1 flex-col">
        <MarketingPageHero
          title="Pricing"
          description="Plans built for SaaS teams. Start with a two-week free trial."
        />
        <LandingPricingSection plans={landingPricingPlans} showSectionIntro={false} />
        <LandingFaqSection items={landingFaqItems} />
        <LandingCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
