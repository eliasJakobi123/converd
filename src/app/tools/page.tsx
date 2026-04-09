import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LandingCtaSection } from "@/components/landing-cta-section";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = { title: "Free tools" };

export default function ToolsPage() {
  return (
    <div className="flex min-h-full w-full max-w-none flex-1 flex-col bg-[var(--background)]">
      <div className="flex min-h-0 w-full flex-1 flex-col">
        <div className="border-b border-[var(--accent-minimal)] px-6 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--foreground)]/80 transition-colors hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to home
          </Link>
        </div>
        <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Free tools
          </h1>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-[var(--foreground)]/65">
            We’re preparing this page. Please check back soon.
          </p>
        </main>
        <LandingCtaSection />
      </div>
      <SiteFooter />
    </div>
  );
}
