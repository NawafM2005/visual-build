import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

// Shown on /try as a hint about paid-only features. Mirrors web's
// TryLockedFreeformPanel + the "Custom material library and custom categories
// are part of the paid plan" banner in TryDashboardClient.
export function TryLockedPanel() {
  const router = useRouter();
  return (
    <View className="mx-3 my-3 rounded-2xl border border-brand/30 bg-brand/[0.04] p-4">
      <Text className="text-xs font-semibold uppercase tracking-wider text-brand mb-1">
        With a paid account
      </Text>
      <Text className="text-sm text-foreground leading-5 mb-3">
        Custom prompts, your own material library, custom categories, address
        auto-cleanup, and unlimited generations — all unlocked.
      </Text>
      <Pressable
        onPress={() => router.push("/(auth)/login")}
        className="self-start rounded-lg bg-brand px-3 py-1.5 active:opacity-90"
      >
        <Text className="text-xs font-semibold text-brand-foreground">
          Sign in →
        </Text>
      </Pressable>
    </View>
  );
}
