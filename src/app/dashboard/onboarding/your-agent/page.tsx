import type { Metadata } from "next";
import { YourAgentContent } from "@/components/your-agent-content";

export const metadata: Metadata = {
  title: "Your agent",
  description: "Embed your Converd sales agent on your website.",
};

export default function OnboardingYourAgentPage() {
  return <YourAgentContent />;
}
