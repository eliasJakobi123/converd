import type { Metadata } from "next";
import Link from "next/link";
import { DashboardPageHeader } from "@/components/dashboard-page-header";

export const metadata: Metadata = {
  title: "Configure agent",
  description: "Configure your Converd agent.",
};

export default function ConfigureAgentPage() {
  return (
    <div className="px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-8">
      <DashboardPageHeader
        title="Configure agent"
        description="Agent settings will live here — behaviour, tone, and handoff rules are coming soon."
      />
      <Link
        href="/dashboard/onboarding/your-agent"
        className="mt-8 inline-block text-sm font-medium text-[var(--foreground)]/80 underline underline-offset-4 hover:text-[var(--foreground)]"
      >
        Back to your agent
      </Link>
    </div>
  );
}
