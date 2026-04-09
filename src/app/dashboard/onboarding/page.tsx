import type { Metadata } from "next";
import { OnboardingWizard } from "@/components/onboarding-wizard";

export const metadata: Metadata = {
  title: "Onboarding",
  description: "Set up your Converd agent.",
};

export default function DashboardOnboardingPage() {
  return <OnboardingWizard />;
}
