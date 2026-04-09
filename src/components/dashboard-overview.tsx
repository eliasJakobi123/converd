"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { OVERVIEW_DEFAULTS, type OverviewData } from "@/lib/user-data";
import { type ReactNode, useEffect, useState } from "react";

/** Distinct categorical colors for the question-categories donut (6 slices). */
const SLICE_COLORS = [
  "#3d5a4a",
  "#3d5a80",
  "#8b5e34",
  "#5c4d7d",
  "#2f6f6f",
  "#a14c3a",
];

function ObjectionBarTooltip(
  props: TooltipContentProps,
  objectionTotal: number,
) {
  const { active, payload } = props;
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const row = item.payload as { name?: string; count?: number } | undefined;
  const name = row?.name ?? "Category";
  const raw = item.value;
  const count =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw) || (row?.count ?? 0)
        : (row?.count ?? 0);
  const pct = objectionTotal > 0 ? Math.round((count / objectionTotal) * 100) : 0;
  const swatch = item.color ?? item.fill ?? "#373734";

  return (
    <div
      className="rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-2.5 shadow-md"
      style={{
        fontSize: 12,
        minWidth: 168,
        boxShadow: "0 6px 20px rgba(55, 55, 52, 0.14)",
      }}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="mt-[5px] h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: swatch }}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-[var(--foreground)]">
            {name}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[var(--foreground)]/65">
            <span className="font-medium text-[var(--foreground)]/90">
              {count}
            </span>
            <span className="mx-1 text-[var(--foreground)]/40">·</span>
            {pct}% of top objections
          </p>
        </div>
      </div>
    </div>
  );
}

function QuestionPieTooltip(props: TooltipContentProps) {
  const { active, payload } = props;
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const row = item.payload as { name?: string; value?: number } | undefined;
  const name = row?.name ?? "Category";
  const raw = item.value;
  const value =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw) || (row?.value ?? 0)
        : (row?.value ?? 0);
  const swatch = item.color ?? item.fill ?? "#373734";

  return (
    <div
      className="rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-2.5 shadow-md"
      style={{
        fontSize: 12,
        minWidth: 168,
        boxShadow: "0 6px 20px rgba(55, 55, 52, 0.14)",
      }}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="mt-[5px] h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: swatch }}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-[var(--foreground)]">{name}</p>
          <p className="mt-1 text-[11px] tabular-nums text-[var(--foreground)]/65">
            <span className="font-medium text-[var(--foreground)]/90">{value}%</span>
            <span className="mx-1 text-[var(--foreground)]/40">·</span>
            category share
          </p>
        </div>
      </div>
    </div>
  );
}

function DeltaLine({
  deltaPct,
  suffix,
}: {
  deltaPct: number;
  suffix: string;
}) {
  const positive = deltaPct >= 0;
  return (
    <p
      className={`mt-3 text-xs font-medium ${
        positive ? "text-emerald-800/90" : "text-red-800/85"
      }`}
    >
      {positive ? "+" : ""}
      {deltaPct}% {suffix}
    </p>
  );
}

function formatInt(n: number) {
  return n.toLocaleString("en-US");
}

function shortBarLabel(name: string) {
  return name.length > 14 ? `${name.slice(0, 13)}…` : name;
}

function ChartEmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex max-w-[18rem] flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent)]/35 ring-1 ring-[var(--accent-minimal)]">
          {icon}
        </div>
        <p className="mt-3 text-sm font-semibold text-[var(--foreground)]/90">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--foreground)]/55">{subtitle}</p>
      </div>
    </div>
  );
}

export function DashboardOverview() {
  const [overview, setOverview] = useState<OverviewData>(OVERVIEW_DEFAULTS);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/overview/stats", {
          method: "GET",
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as { data?: OverviewData };
        if (!cancelled && json.data) {
          setOverview(json.data);
        }
      } catch {
        // keep defaults on failure
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const objectionTotal = overview.objectionCategories.reduce(
    (sum, d) => sum + d.count,
    0,
  );
  const hasQuestionChartData = overview.questionCategories.some((item) => item.value > 0);
  const hasObjectionChartData = overview.objectionCategories.some((item) => item.count > 0);
  const hasConversationDelta = overview.kpi.conversations.value > 0;
  const hasMessagesDelta = overview.kpi.messages.value > 0;
  const hasAvgDurationDelta = overview.kpi.avgDuration.display !== "0m 00s";

  return (
    <div className="px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-8">
      <DashboardPageHeader
        title="Overview"
        description="Snapshot of your current agent activity."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/45 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]/50">
            Conversations
          </p>
          <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-[var(--foreground)]">
                {formatInt(overview.kpi.conversations.value)}
          </p>
          {hasConversationDelta ? (
            <DeltaLine
              deltaPct={overview.kpi.conversations.deltaPct}
              suffix="more than last week"
            />
          ) : null}
        </div>

        <div className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/45 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]/50">
            Total messages
          </p>
          <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-[var(--foreground)]">
            {formatInt(overview.kpi.messages.value)}
          </p>
          {hasMessagesDelta ? (
            <DeltaLine
              deltaPct={overview.kpi.messages.deltaPct}
              suffix={overview.kpi.messages.label}
            />
          ) : null}
        </div>

        <div className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/45 p-5 shadow-sm sm:col-span-2 lg:col-span-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]/50">
            Avg. conversation length
          </p>
          <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-[var(--foreground)]">
            {overview.kpi.avgDuration.display}
          </p>
          {hasAvgDurationDelta ? (
            <DeltaLine
              deltaPct={overview.kpi.avgDuration.deltaPct}
              suffix={overview.kpi.avgDuration.label}
            />
          ) : null}
        </div>

        <section className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-5 shadow-sm sm:col-span-2 sm:p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">
            Top question categories
          </h2>
          <p className="mt-0.5 text-xs text-[var(--foreground)]/55">
            Share of sessions by topic (top 6)
          </p>
          <div className="mt-4 h-64 w-full min-w-0 lg:h-72">
            {hasQuestionChartData ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                  <Pie
                    data={[...overview.questionCategories]}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius="38%"
                    outerRadius="68%"
                    paddingAngle={2}
                  >
                    {overview.questionCategories.map((_, i) => (
                      <Cell
                        key={overview.questionCategories[i].name}
                        fill={SLICE_COLORS[i % SLICE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={QuestionPieTooltip}
                    cursor={false}
                    wrapperStyle={{ outline: "none" }}
                    animationDuration={180}
                  />
                  <Legend
                    layout="horizontal"
                    verticalAlign="bottom"
                    align="center"
                    wrapperStyle={{ fontSize: "11px", paddingTop: "12px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmptyState
                icon={<PieChartIcon className="h-5 w-5 text-[var(--foreground)]/50" aria-hidden />}
                title="Not enough data yet"
                subtitle="Question categories appear here after more visitor conversations."
              />
            )}
          </div>
        </section>

        <section className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-5 shadow-sm sm:col-span-2 sm:p-6 lg:col-span-1">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">
              Top objection categories
            </h2>
            <p className="mt-0.5 text-xs text-[var(--foreground)]/55">
              Frequency across sessions (top 6)
            </p>
            <div className="mt-4 h-64 w-full min-w-0 sm:h-72 lg:h-72">
              {hasObjectionChartData ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={[...overview.objectionCategories]}
                    margin={{ top: 4, right: 4, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--accent-minimal)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 10, fill: "#373734" }}
                      axisLine={{ stroke: "var(--accent-minimal)" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={72}
                      tick={{ fontSize: 8, fill: "#373734" }}
                      tickFormatter={shortBarLabel}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={(props) => ObjectionBarTooltip(props, objectionTotal)}
                      cursor={{
                        fill: "var(--accent)",
                        fillOpacity: 0.45,
                      }}
                      wrapperStyle={{ outline: "none" }}
                      animationDuration={180}
                    />
                    <Bar
                      dataKey="count"
                      radius={[0, 8, 8, 0]}
                      barSize={16}
                      isAnimationActive
                      animationDuration={320}
                      animationEasing="ease-out"
                      activeBar={{
                        stroke: "var(--foreground)",
                        strokeWidth: 2,
                        strokeOpacity: 0.35,
                        style: {
                          filter:
                            "brightness(1.08) drop-shadow(0 2px 8px rgba(55, 55, 52, 0.2))",
                        },
                      }}
                    >
                      {overview.objectionCategories.map((_, i) => (
                        <Cell
                          key={overview.objectionCategories[i].name}
                          fill={SLICE_COLORS[i % SLICE_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ChartEmptyState
                  icon={<BarChart3 className="h-5 w-5 text-[var(--foreground)]/50" aria-hidden />}
                  title="Not enough data yet"
                  subtitle="Objection trends show up here once your agent handles more chats."
                />
              )}
            </div>
          </section>
      </div>
    </div>
  );
}
