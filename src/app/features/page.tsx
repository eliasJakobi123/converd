import type { Metadata } from "next";
import type { FeatureItem } from "@/components/features-page-grid";
import { FeaturesPageGrid } from "@/components/features-page-grid";
import { LandingCtaSection } from "@/components/landing-cta-section";
import { MarketingPageHero } from "@/components/marketing-page-hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore Converd: triggers, tone and branding, knowledge ingestion, widget capabilities, analytics, and more.",
};

const FEATURES: FeatureItem[] = [
  {
    tag: "Engagement",
    title: "Triggers",
    description:
      "Define proactive prompts and nudges based on pages, visitor behavior, or custom rules so conversations start when they matter most.",
  },
  {
    tag: "Agent",
    title: "Tone settings",
    description:
      "Shape how your agent speaks—formal, friendly, concise, or bold—so every reply feels like your brand, not a generic chatbot.",
  },
  {
    tag: "Agent",
    title: "Branding settings",
    description:
      "Match colors, logo, and widget styling to your site so the experience feels native to your product and marketing.",
  },
  {
    tag: "Knowledge",
    title: "Website scraping",
    description:
      "Pull key pages and content from your site into a structured knowledge base the agent can cite with accurate, up-to-date answers.",
  },
  {
    tag: "Knowledge",
    title: "PDF upload",
    description:
      "Add brochures, specs, policies, and long-form docs alongside web content so the agent can ground answers in your files.",
  },
  {
    tag: "Widget",
    title: "Voice input in the widget",
    description:
      "Let visitors speak instead of typing; their speech is transcribed in the flow so the agent can respond without breaking the conversation.",
  },
  {
    tag: "Widget",
    title: "Image upload in the widget",
    description:
      "Visitors can share screenshots or photos for support and sales scenarios where a visual makes the problem or request obvious.",
  },
  {
    tag: "Insights",
    title: "Analytics",
    description:
      "Track volume, engagement, and outcomes over time so you can see how the agent contributes to pipeline and customer experience.",
  },
  {
    tag: "Insights",
    title: "Top question categories",
    description:
      "Surface the themes visitors ask about most—pricing, onboarding, bugs, and more—so you can improve copy, docs, and the product.",
  },
  {
    tag: "Widget",
    title: "Embeddable snippet",
    description:
      "Drop a single script on your site to go live quickly; configuration updates roll out without another deploy cycle.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="flex min-h-full w-full max-w-none flex-1 flex-col bg-[var(--background)]">
      <SiteHeader />
      <main className="flex min-h-0 w-full flex-1 flex-col">
        <MarketingPageHero
          title="Top Features"
          description="Explore the capabilities that help you convert more visitors—and keep full control of your agent."
        />

        <section className="relative z-0 mx-auto w-full max-w-6xl bg-[var(--background)] px-5 pb-16 pt-10 sm:px-8 md:pb-20 md:pt-12 lg:px-10">
          <FeaturesPageGrid items={FEATURES} />
        </section>
        <LandingCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
