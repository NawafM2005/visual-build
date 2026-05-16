import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Text, View } from "react-native";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://visualbuild.app";

// Public share routes are first-class web URLs. Rather than re-implementing
// the full share UI in RN, we open the web URL in an in-app browser. Mobile
// users (contractors previewing their own shares, or links forwarded between
// installs) get the actual production share page.
export default function ShareScreen() {
  const params = useLocalSearchParams<{ shareId: string }>();
  const router = useRouter();
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const url = `${API_BASE.replace(/\/$/, "")}/s/${params.shareId}`;
    void WebBrowser.openBrowserAsync(url).finally(() => {
      // Once the in-app browser closes, pop this route so the user returns
      // to wherever they came from.
      router.back();
    });
  }, [params.shareId, router]);

  return (
    <View className="flex-1 bg-white items-center justify-center">
      <ActivityIndicator />
      <Text className="text-sm text-neutral-500 mt-3">Opening share…</Text>
    </View>
  );
}
