"use client";

import { useEffect, useState } from "react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { getConverdEmbedSnippet } from "@/lib/embed-snippet";
import { fetchUserData } from "@/lib/user-data-client";

export default function ProfileHowToStartPage() {
  const [siteId, setSiteId] = useState("YOUR_SITE_ID");
  const [embedOrganizationId, setEmbedOrganizationId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [meRes, userData] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetchUserData(),
        ]);
        if (meRes.ok) {
          const body = (await meRes.json()) as { user?: { id?: string } } | null;
          const id = body?.user?.id;
          if (id) setSiteId(id);
        }
        if (userData?.activeOrganizationId) {
          setEmbedOrganizationId(userData.activeOrganizationId);
        }
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const snippet = getConverdEmbedSnippet(siteId, embedOrganizationId);

  return (
    <div className="px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <DashboardPageHeader
          title="How to start"
          description="How to add the Converd script to your website."
        />

        <div className="space-y-6">
          <section className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              Step 1: Copy the script
            </h2>
            <p className="mt-1 text-sm text-[var(--foreground)]/60">
              Paste this snippet into your website. Your site ID is already
              filled in.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/30 p-4 text-[11px] leading-relaxed text-[var(--foreground)]/90 shadow-inner sm:text-xs">
              <code>{snippet}</code>
            </pre>
          </section>

          <section className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              Step 2: Add it to your website
            </h2>
            <p className="mt-1 text-sm text-[var(--foreground)]/60">
              Add the snippet once per page, ideally right before{" "}
              <code className="rounded bg-[var(--accent)] px-1 py-0.5 text-xs">{`</body>`}</code>
              .
            </p>
            <pre className="mt-4 overflow-x-auto rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/30 p-4 text-[11px] leading-relaxed text-[var(--foreground)]/90 shadow-inner sm:text-xs">
              <code>{`<!-- your HTML -->
...
${snippet}
</body>`}</code>
            </pre>
          </section>

          <section className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              Step 3: Verify it works
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--foreground)]/70">
              <li>Reload your website and open any page.</li>
              <li>Check whether the chat button or widget is visible.</li>
              <li>
                If nothing appears, verify your site ID and clear your browser
                cache once.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
