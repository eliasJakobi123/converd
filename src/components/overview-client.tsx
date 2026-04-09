"use client";

import { useEffect, useState } from "react";
import { DashboardOverview } from "@/components/dashboard-overview";

export function OverviewClient() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="p-8 text-sm text-[var(--foreground)]/60">Loading overview…</div>
    );
  }

  return <DashboardOverview />;
}
