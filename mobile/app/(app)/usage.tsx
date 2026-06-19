import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { apiFetch } from "@/lib/api";
import { UsageCharts } from "@/components/UsageCharts";
import type { GetUsageResponse } from "@shared/api-types";

export default function UsageScreen() {
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } =
    useQuery<GetUsageResponse>({
      queryKey: ["usage"],
      queryFn: () => apiFetch<GetUsageResponse>("/api/usage"),
    });

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator color="#5558FF" />
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    const message =
      (error as { error?: string } | null)?.error ??
      (error instanceof Error ? error.message : "Failed to load usage");
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center px-6">
        <Text className="text-base text-foreground mb-2">
          Couldn&apos;t load usage.
        </Text>
        <Text className="text-xs text-muted-foreground mb-4 text-center">
          {message}
        </Text>
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => refetch()}
            className="px-4 py-2 rounded-lg bg-brand active:opacity-90"
          >
            <Text className="text-brand-foreground font-semibold">Retry</Text>
          </Pressable>
          <Pressable
            onPress={() => router.back()}
            className="px-4 py-2 rounded-lg bg-muted active:opacity-80"
          >
            <Text className="text-foreground font-semibold">Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const monthLabel = new Date().toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
  const employeesSorted = [...data.employees].sort((a, b) => b.used - a.used);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center justify-between px-4 py-2 border-b border-border">
        <Pressable onPress={() => router.back()} className="px-2 py-1 -ml-2">
          <Text className="text-base text-muted-foreground">‹ Back</Text>
        </Pressable>
        <Text className="text-lg font-bold text-foreground">Usage</Text>
        <View className="w-12" />
      </View>

      <ScrollView contentContainerClassName="px-4 py-4 pb-12">
        <View className="rounded-2xl border border-border p-4 mb-4">
          <Text className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            This month · {data.businessName}
          </Text>
          <View className="flex-row items-end justify-between mt-1">
            <View>
              <Text className="text-3xl font-bold tabular-nums text-foreground">
                {data.thisMonth}
                <Text className="text-lg font-normal text-muted-foreground">
                  {" "}generation{data.thisMonth === 1 ? "" : "s"}
                </Text>
              </Text>
              <Text className="text-sm text-muted-foreground">
                Unlimited on your plan — generate as much as you need.
              </Text>
            </View>
            {data.lastMonth > 0 ? (
              <View className="items-end">
                <Text className="text-xs text-muted-foreground">Last month</Text>
                <Text className="text-lg font-semibold tabular-nums text-foreground">
                  {data.lastMonth}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <UsageCharts
          monthly={data.monthlyTrend ?? []}
          daily={data.daily ?? []}
          byCategory={data.byCategory ?? []}
          monthLabel={monthLabel}
        />

        <View className="rounded-2xl border border-border overflow-hidden">
          <View className="border-b border-border px-4 py-3">
            <Text className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Team usage this month
            </Text>
          </View>
          {employeesSorted.length === 0 ? (
            <Text className="px-4 py-6 text-center text-sm text-muted-foreground">
              No team members yet.
            </Text>
          ) : (
            employeesSorted.map((emp) => {
              const display = emp.name?.trim() || `Member (${emp.role})`;
              return (
                <View
                  key={emp.userId}
                  className="flex-row items-center gap-3 px-4 py-3 border-b border-border last:border-b-0"
                >
                  <View className="size-8 rounded-full bg-muted items-center justify-center">
                    <Text className="text-xs font-semibold uppercase text-foreground">
                      {display[0]}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text
                      className="text-sm font-medium text-foreground"
                      numberOfLines={1}
                    >
                      {display}
                    </Text>
                    <Text className="text-xs text-muted-foreground capitalize">
                      {emp.role}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-sm font-semibold tabular-nums text-foreground">
                      {emp.used}
                    </Text>
                    <Text className="text-[10px] text-muted-foreground">
                      this month
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
