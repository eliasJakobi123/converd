import type { Metadata } from "next";
import { AgentResourcesContent } from "@/components/agent-resources-content";

export const metadata: Metadata = {
  title: "Knowledge",
  description: "Site knowledge and file uploads for your agent.",
};

export default function AgentKnowledgePage() {
  return <AgentResourcesContent />;
}
