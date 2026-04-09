import type { Metadata } from "next";
import { Suspense } from "react";
import { TriggersPreviewClient } from "./triggers-preview-client";

export const metadata: Metadata = {
  title: "Trigger preview",
  description: "Preview saved triggers and the widget as visitors see them.",
};

function PreviewFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 text-sm text-[var(--foreground)]/55">
      Loading preview…
    </div>
  );
}

export default function TriggersPreviewPage() {
  return (
    <Suspense fallback={<PreviewFallback />}>
      <TriggersPreviewClient />
    </Suspense>
  );
}
