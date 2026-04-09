import type { LandingFaqItem } from "@/components/landing-faq-section";
import type { LandingPricingPlan } from "@/components/landing-pricing-section";

export const landingPricingPlans: readonly LandingPricingPlan[] = [
  {
    name: "Growth",
    price: "$49",
    description:
      "For founders who want one high-performing sales agent on one website—with full control.",
    cta: "Start 2-week free trial",
    points: [
      "1 AI agent on 1 website",
      "Full branding customization",
      "Full tone settings",
      "Full trigger settings",
      "Up to 1,000 conversations / month",
    ],
    featured: true,
  },
  {
    name: "Scale",
    price: "$129",
    description:
      "For agencies and multi-brand teams: run a dedicated agent per client site—separate knowledge, branding, and tone for each website.",
    cta: "Start 2-week free trial",
    points: [
      "Everything in Growth",
      "Up to 10 AI agents (multiple websites)",
      "Up to 2,500 conversations / month per agent",
      "Priority support",
    ],
    featured: false,
  },
];

export const landingFaqItems: readonly LandingFaqItem[] = [
  {
    question: "How quickly can I launch my first agent?",
    answer:
      "Most teams go live the same day. Paste your URL, review the suggested setup, and publish.",
  },
  {
    question: "Can I control tone, triggers, and qualification logic?",
    answer:
      "Yes. You can configure brand voice, trigger behavior, and qualification flows from the dashboard.",
  },
  {
    question: "Do I need a developer to set it up?",
    answer:
      "No. The default setup is no-code. If you want custom integrations, your team can extend it later.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Yes. Every plan includes a 2-week free trial. You can explore the product and validate performance before you are billed.",
  },
  {
    question: "Can I start free and upgrade later?",
    answer:
      "Absolutely. Use the 2-week trial on any plan, then stay on Growth or move to Scale when you manage more sites and agents.",
  },
];
