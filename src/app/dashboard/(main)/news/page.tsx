import type { Metadata } from "next";
import { DashboardNewsContent } from "@/components/dashboard-news-content";
import { DashboardPageHeader } from "@/components/dashboard-page-header";

export const metadata: Metadata = {
  title: "News",
  description: "Latest updates for your dashboard.",
};

export default function DashboardNewsPage() {
  return (
    <div className="flex min-h-full flex-col px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
      <div className="mx-auto w-full max-w-5xl">
        <DashboardPageHeader
          title="News"
          description="Product updates and feature highlights in one place."
        />
        <section className="max-w-md rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-4 sm:p-5">
          <DashboardNewsContent />
        </section>
      </div>
    </div>
  );
}
