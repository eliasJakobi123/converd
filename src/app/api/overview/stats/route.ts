import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { OverviewData } from "@/lib/user-data";
import { QUESTION_CATEGORIES, OBJECTION_CATEGORIES } from "@/lib/ai/categories";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [thisWeekRes, prevWeekRes] = await Promise.all([
    supabase
      .from("conversations")
      .select("id,message_count,started_at,last_message_at,question_categories,objection_categories")
      .eq("owner_id", user.id)
      .gte("started_at", weekAgo.toISOString()),
    supabase
      .from("conversations")
      .select("id,message_count,started_at,last_message_at")
      .eq("owner_id", user.id)
      .gte("started_at", twoWeeksAgo.toISOString())
      .lt("started_at", weekAgo.toISOString()),
  ]);

  const thisWeek = thisWeekRes.data ?? [];
  const prevWeek = prevWeekRes.data ?? [];

  const conversations = thisWeek.length;
  const prevConversations = prevWeek.length;

  const messages = thisWeek.reduce(
    (sum, c) => sum + (c.message_count ?? 0),
    0,
  );
  const prevMessages = prevWeek.reduce(
    (sum, c) => sum + (c.message_count ?? 0),
    0,
  );

  function avgDurationMs(
    rows: { started_at: string; last_message_at: string }[],
  ): number {
    if (!rows.length) return 0;
    const total = rows.reduce((sum, c) => {
      const start = new Date(c.started_at).getTime();
      const end = new Date(c.last_message_at).getTime();
      return sum + Math.max(0, end - start);
    }, 0);
    return total / rows.length;
  }

  const avgMs = avgDurationMs(thisWeek);
  const prevAvgMs = avgDurationMs(prevWeek);

  function formatDuration(ms: number): string {
    const totalSec = Math.round(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}m ${String(s).padStart(2, "0")}s`;
  }

  function deltaPct(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Math.round(((current - previous) / previous) * 100);
  }

  const qCounts = new Map<string, number>(
    QUESTION_CATEGORIES.map((c) => [c, 0]),
  );
  const oCounts = new Map<string, number>(
    OBJECTION_CATEGORIES.map((c) => [c, 0]),
  );

  for (const conv of thisWeek) {
    const qArr = Array.isArray(conv.question_categories)
      ? (conv.question_categories as string[])
      : [];
    for (const q of qArr) {
      if (qCounts.has(q)) qCounts.set(q, (qCounts.get(q) ?? 0) + 1);
    }
    const oArr = Array.isArray(conv.objection_categories)
      ? (conv.objection_categories as string[])
      : [];
    for (const o of oArr) {
      if (oCounts.has(o)) oCounts.set(o, (oCounts.get(o) ?? 0) + 1);
    }
  }

  const totalQHits = [...qCounts.values()].reduce((a, b) => a + b, 0);

  const questionCategories = QUESTION_CATEGORIES.map((name) => ({
    name,
    value: totalQHits > 0
      ? Math.round(((qCounts.get(name) ?? 0) / totalQHits) * 100)
      : 0,
  }));

  const objectionCategories = OBJECTION_CATEGORIES.map((name) => ({
    name,
    count: oCounts.get(name) ?? 0,
  }));

  const overview: OverviewData = {
    kpi: {
      conversations: {
        value: conversations,
        deltaPct: deltaPct(conversations, prevConversations),
        label: "vs last week",
      },
      messages: {
        value: messages,
        deltaPct: deltaPct(messages, prevMessages),
        label: "vs last week",
      },
      avgDuration: {
        display: formatDuration(avgMs),
        deltaPct: deltaPct(avgMs, prevAvgMs),
        label: "vs last week",
      },
    },
    questionCategories,
    objectionCategories,
  };

  return NextResponse.json({ data: overview });
}
