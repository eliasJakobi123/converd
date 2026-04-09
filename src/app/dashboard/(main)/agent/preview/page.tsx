import type { Metadata } from "next";
import { Suspense } from "react";
import { TriggersPreviewClient } from "@/app/dashboard/(main)/agent/triggers/preview/triggers-preview-client";

export const metadata: Metadata = {
  title: "Agent preview",
  description: "Test your widget with trigger behavior and live chat replies.",
};

function PreviewFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 text-sm text-[var(--foreground)]/55">
      Loading preview…
    </div>
  );
}

export default function AgentPreviewPage() {
  return (
    <Suspense fallback={<PreviewFallback />}>
      <TriggersPreviewClient />
    </Suspense>
  );
}
