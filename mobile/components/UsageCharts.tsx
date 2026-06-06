import { Text, View } from "react-native";

import type { UsageCategoryPoint, UsageTrendPoint } from "@shared/api-types";

// Lightweight, dependency-free charts built from Views — mirrors the web usage
// analytics (monthly trend, daily activity, by-category) for the small-screen
// mobile layout. Vertical bars for time series, horizontal bars for categories.

const CHART_HEIGHT = 128;

// Brand-tinted palette for category bars (cycled).
const CATEGORY_COLORS = [
  "#5558FF",
  "#22a06b",
  "#e08c3b",
  "#9b59d0",
  "#d65a7a",
  "#3aa0c8",
  "#c0a02e",
];

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View className="rounded-2xl border border-border p-4 mb-4">
      <View className="flex-row items-baseline justify-between mb-3">
        <Text className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </Text>
        {hint ? (
          <Text className="text-[11px] text-muted-foreground">{hint}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <View className="h-[120px] items-center justify-center">
      <Text className="text-sm text-muted-foreground">{label}</Text>
    </View>
  );
}

// Vertical bar chart. `labelEvery` thins the x-axis ticks so a 30-day month
// doesn't crowd the labels (1 = every bar).
function VerticalBars({
  data,
  labelEvery = 1,
}: {
  data: UsageTrendPoint[];
  labelEvery?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <View>
      <View
        className="flex-row items-end"
        style={{ height: CHART_HEIGHT, gap: data.length > 14 ? 2 : 4 }}
      >
        {data.map((d, i) => (
          <View key={i} className="flex-1 justify-end" style={{ height: "100%" }}>
            <View
              className="rounded-t bg-brand"
              style={{
                height: Math.max(2, (d.count / max) * CHART_HEIGHT),
                opacity: d.count === 0 ? 0.25 : 1,
              }}
            />
          </View>
        ))}
      </View>
      <View className="flex-row mt-1.5" style={{ gap: data.length > 14 ? 2 : 4 }}>
        {data.map((d, i) => (
          <View key={i} className="flex-1 items-center">
            <Text className="text-[9px] text-muted-foreground" numberOfLines={1}>
              {i % labelEvery === 0 ? d.label : ""}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function HorizontalBars({ data }: { data: UsageCategoryPoint[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <View className="gap-2.5">
      {data.map((d, i) => (
        <View key={i} className="flex-row items-center gap-2">
          <Text
            className="text-xs text-foreground w-24"
            numberOfLines={1}
          >
            {d.label}
          </Text>
          <View className="flex-1 h-4 bg-muted rounded-md overflow-hidden">
            <View
              className="h-full rounded-md"
              style={{
                width: `${Math.max(4, (d.count / max) * 100)}%`,
                backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
              }}
            />
          </View>
          <Text className="text-xs font-medium tabular-nums text-foreground w-6 text-right">
            {d.count}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function UsageCharts({
  monthly,
  daily,
  byCategory,
  monthLabel,
}: {
  monthly: UsageTrendPoint[];
  daily: UsageTrendPoint[];
  byCategory: UsageCategoryPoint[];
  monthLabel: string;
}) {
  const monthlyHasData = monthly.some((m) => m.count > 0);
  const dailyHasData = daily.some((d) => d.count > 0);

  return (
    <>
      <Card title="Monthly trend" hint="Last 12 months">
        {monthlyHasData ? (
          <VerticalBars data={monthly} labelEvery={1} />
        ) : (
          <Empty label="No generations recorded yet." />
        )}
      </Card>

      <Card title="Daily activity" hint={monthLabel}>
        {dailyHasData ? (
          <VerticalBars data={daily} labelEvery={daily.length > 16 ? 5 : 2} />
        ) : (
          <Empty label="No activity this month yet." />
        )}
      </Card>

      <Card title="By category" hint={monthLabel}>
        {byCategory.length > 0 ? (
          <HorizontalBars data={byCategory} />
        ) : (
          <Empty label="No generations this month yet." />
        )}
      </Card>
    </>
  );
}
