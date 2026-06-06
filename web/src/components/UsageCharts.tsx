"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  CategoryUsagePoint,
  DailyGenerationPoint,
  MonthlyUsagePoint,
} from "@/lib/db/queries";

type Props = {
  monthly: MonthlyUsagePoint[];
  daily: DailyGenerationPoint[];
  byCategory: CategoryUsagePoint[];
  monthLabel: string;
};

// Brand-tinted palette for the category bars (cycled). Uses the brand hue plus a
// few complementary tones so adjacent categories stay distinguishable.
const CATEGORY_COLORS = [
  "var(--brand)",
  "#22a06b",
  "#e08c3b",
  "#9b59d0",
  "#d65a7a",
  "#3aa0c8",
  "#c0a02e",
];

const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" } as const;

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--foreground)",
} as const;

function ChartCard({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:p-6">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
      {label}
    </div>
  );
}

export default function UsageCharts({ monthly, daily, byCategory, monthLabel }: Props) {
  // Recharts' ResponsiveContainer can't measure during SSR (logs a width(-1)
  // warning), so render charts only after mount. The fixed-height boxes below
  // reserve the space, so there's no layout shift.
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  const monthlyHasData = monthly.some((m) => m.count > 0);
  const dailyHasData = daily.some((d) => d.count > 0);
  const categoryHasData = byCategory.length > 0;

  // Thin the daily axis labels so a 28–31 day month doesn't crowd the X axis.
  const dailyTickInterval = daily.length > 16 ? 2 : 0;

  return (
    <div className="space-y-4">
      <ChartCard title="Monthly trend" hint="Last 12 months">
        {monthlyHasData ? (
          <div className="h-[220px] w-full lg:h-[320px]">
            {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={32} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value}`, "Generations"]}
                />
                <Bar dataKey="count" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
            )}
          </div>
        ) : (
          <EmptyState label="No generations recorded yet." />
        )}
      </ChartCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Daily activity" hint={monthLabel}>
          {dailyHasData ? (
            <div className="h-[200px] w-full lg:h-[280px]">
              {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <XAxis
                    dataKey="label"
                    tick={axisTick}
                    tickLine={false}
                    axisLine={false}
                    interval={dailyTickInterval}
                  />
                  <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={32} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={tooltipStyle}
                    labelFormatter={(label) => `Day ${label}`}
                    formatter={(value) => [`${value}`, "Generations"]}
                  />
                  <Bar dataKey="count" fill="var(--brand)" radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          ) : (
            <EmptyState label="No activity this month yet." />
          )}
        </ChartCard>

        <ChartCard title="By category" hint={monthLabel}>
          {categoryHasData ? (
            <div className="h-[200px] w-full lg:h-[280px]">
              {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={byCategory}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
                >
                  <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    tick={axisTick}
                    tickLine={false}
                    axisLine={false}
                    width={96}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`${value}`, "Generations"]}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={26}>
                    {byCategory.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          ) : (
            <EmptyState label="No generations this month yet." />
          )}
        </ChartCard>
      </div>
    </div>
  );
}
