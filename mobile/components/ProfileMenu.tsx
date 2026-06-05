import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";

import { apiFetch } from "@/lib/api";
import { openPrivacy } from "@/components/PrivacyFooterLink";
import { supabase } from "@/lib/supabase";
import type { GetUsageResponse } from "@shared/api-types";

type Props = {
  visible: boolean;
  onClose: () => void;
};

function barColor(pct: number): string {
  if (pct >= 85) return "bg-red-500";
  if (pct >= 60) return "bg-amber-400";
  return "bg-brand";
}

export function ProfileMenu({ visible, onClose }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  // iOS only allows one presented view controller at a time. Opening the
  // in-app browser (SFSafariViewController) while this Modal is still on screen
  // crashes the app, so we close the Modal first and defer the open to its
  // onDismiss callback (fired after the dismissal animation completes).
  const pendingPrivacy = useRef(false);

  function onPressPrivacy() {
    if (Platform.OS === "ios") {
      pendingPrivacy.current = true;
      onClose();
    } else {
      // Android has no single-presented-VC restriction — open directly.
      onClose();
      openPrivacy();
    }
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
    });
  }, []);

  // Fetch usage eagerly on mount (this component is mounted by the dashboard
  // and only its Modal toggles via `visible`). Combined with 5-min staleTime
  // and persistence in _layout.tsx, the menu opens to a warm cache.
  const usage = useQuery<GetUsageResponse>({
    queryKey: ["usage"],
    queryFn: () => apiFetch<GetUsageResponse>("/api/usage"),
  });

  function go(path: "/(app)/usage" | "/(app)/categories") {
    onClose();
    router.push(path);
  }

  const pct =
    usage.data && usage.data.cap > 0
      ? Math.min(100, Math.round((usage.data.thisMonth / usage.data.cap) * 100))
      : 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={() => {
        // iOS-only — runs once the Modal is fully off screen, so it's now safe
        // to present the in-app browser.
        if (pendingPrivacy.current) {
          pendingPrivacy.current = false;
          openPrivacy();
        }
      }}
    >
      <Pressable className="flex-1 bg-black/60" onPress={onClose}>
        <View className="mt-auto">
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="bg-card rounded-t-2xl px-4 pt-4 pb-8"
          >
            <View className="self-center w-10 h-1 rounded-full bg-border mb-4" />

            <Text
              className="text-base font-semibold text-foreground"
              numberOfLines={1}
            >
              {usage.data?.businessName ?? "Your business"}
            </Text>
            <Text
              className="text-xs text-muted-foreground mt-0.5"
              numberOfLines={1}
            >
              {email ?? "…"}
            </Text>

            {/* Usage progress mini-bar */}
            <View className="mt-3 mb-4">
              {usage.isLoading ? (
                <ActivityIndicator size="small" color="#5558FF" />
              ) : usage.data ? (
                <>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-xs text-muted-foreground">
                      This month
                    </Text>
                    <Text className="text-xs font-medium text-foreground tabular-nums">
                      {usage.data.thisMonth} / {usage.data.cap}
                    </Text>
                  </View>
                  <View className="h-2 rounded-full bg-muted overflow-hidden">
                    <View
                      className={`h-full rounded-full ${barColor(pct)}`}
                      style={{ width: `${pct}%` }}
                    />
                  </View>
                </>
              ) : null}
            </View>

            <View className="gap-1">
              <Pressable
                onPress={() => go("/(app)/usage")}
                className="py-3 px-3 rounded-xl active:bg-muted"
              >
                <Text className="text-base font-medium text-foreground">
                  Usage details
                </Text>
              </Pressable>
              <Pressable
                onPress={() => go("/(app)/categories")}
                className="py-3 px-3 rounded-xl active:bg-muted"
              >
                <Text className="text-base font-medium text-foreground">
                  Manage categories
                </Text>
              </Pressable>
              <Pressable
                onPress={onPressPrivacy}
                className="py-3 px-3 rounded-xl active:bg-muted"
              >
                <Text className="text-base font-medium text-foreground">
                  Privacy policy
                </Text>
              </Pressable>
              <View className="h-px bg-border my-1" />
              <Pressable
                onPress={() => {
                  onClose();
                  supabase.auth.signOut();
                }}
                className="py-3 px-3 rounded-xl active:bg-muted"
              >
                <Text className="text-base font-medium text-red-600">
                  Sign out
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={onClose}
              className="mt-3 py-3 rounded-xl active:opacity-60"
            >
              <Text className="text-center text-base text-muted-foreground">
                Close
              </Text>
            </Pressable>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}
