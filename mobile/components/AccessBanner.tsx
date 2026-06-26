import { useQuery } from "@tanstack/react-query";
import { Linking, Pressable, Text, View } from "react-native";

import { apiFetch } from "@/lib/api";
import { CONTACT } from "@shared/config/contact";
import type { GetUsageResponse } from "@shared/api-types";

// Shown when the business's trial has ended or its subscription is inactive.
// Payment happens on the website (keeps the app off Apple/Google IAP), so the
// app isn't a dead-end — it points the user to subscribe on visualbuild.ca.
// Access state is computed server-side (same source the generate routes
// enforce) and read from /api/usage, so mobile mirrors the web's checks.
export function AccessBanner() {
  const { data } = useQuery<GetUsageResponse>({
    queryKey: ["usage"],
    queryFn: () => apiFetch<GetUsageResponse>("/api/usage"),
    staleTime: 60_000,
  });

  // Only show when the server EXPLICITLY reports no access. If the field is
  // missing (e.g. app updated before the web API deploy), fail safe = hide.
  if (data?.hasAccess !== false) return null;

  const headline =
    data.accessState === "canceled"
      ? "Your subscription is inactive."
      : "Your free trial has ended.";

  return (
    <View className="bg-brand px-4 py-3">
      <Text className="text-brand-foreground text-sm font-bold">{headline}</Text>
      <Text className="text-brand-foreground text-xs mt-0.5">
        Subscribe on our website to keep generating. Your whole team stays unlocked.
      </Text>
      <Pressable
        onPress={() => Linking.openURL(`${CONTACT.website}/billing`)}
        className="mt-2.5 self-start rounded-lg bg-brand-foreground px-3.5 py-2 active:opacity-80"
      >
        <Text className="text-brand text-xs font-bold">
          Subscribe on visualbuild.ca →
        </Text>
      </Pressable>
    </View>
  );
}
