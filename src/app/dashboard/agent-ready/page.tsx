import type { Metadata } from "next";
import { AgentReadyCelebration } from "@/components/agent-ready-celebration";

export const metadata: Metadata = {
  title: "Agent ready",
  description: "Your Converd agent is ready.",
};

export default function AgentReadyPage() {
  return <AgentReadyCelebration />;
}
