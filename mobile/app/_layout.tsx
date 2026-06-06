import AsyncStorage from "@react-native-async-storage/async-storage";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { QueryClient } from "@tanstack/react-query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  Pressable,
  Text as RNText,
  TextInput as RNTextInput,
  ScrollView,
  Text,
  View,
} from "react-native";
import "react-native-reanimated";
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from "@expo-google-fonts/geist";
import "../global.css";

import { useColorScheme } from "@/hooks/use-color-scheme";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      // 5 min — tab/screen switches don't refetch while data is fresh.
      // Realtime channels invalidate on actual DB changes, so the staleness
      // window only matters when realtime can't deliver (offline, etc.).
      staleTime: 1000 * 60 * 5,
      // gcTime must be ≥ persist maxAge so hydrated queries aren't immediately
      // garbage-collected before TanStack Query treats them as still-valid.
      gcTime: 1000 * 60 * 60 * 24,
    },
  },
});

// The default persister serializes with plain JSON.stringify, which silently
// turns a Set/Map/Date into `{}` / `{}` / a string. The categories query caches
// `hiddenCategoryIds` / `hiddenOptionKeys` as Sets, so a rehydrated cache would
// hand consumers a plain `{}` and `.has()` would blow up ("undefined is not a
// function") on the first render after the app is reopened. These tagged
// replacer/reviver helpers round-trip Sets and Maps so the rehydrated data
// keeps the exact shape the queryFn produced.
function rqReplacer(_key: string, value: unknown) {
  if (value instanceof Set) return { __rq: "Set", v: Array.from(value) };
  if (value instanceof Map) return { __rq: "Map", v: Array.from(value) };
  return value;
}
function rqReviver(_key: string, value: unknown) {
  if (value && typeof value === "object" && "__rq" in value) {
    const tagged = value as { __rq: string; v: unknown };
    if (tagged.__rq === "Set") return new Set(tagged.v as unknown[]);
    if (tagged.__rq === "Map") return new Map(tagged.v as [unknown, unknown][]);
  }
  return value;
}

const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "vb-rq-cache",
  serialize: (client) => JSON.stringify(client, rqReplacer),
  deserialize: (cached) => JSON.parse(cached, rqReviver),
});

// Persist projects + categories + usage so cold start renders without a
// network round-trip. Generations are project-scoped and refetched when a
// project is opened, so they don't need to be on disk.
const PERSISTED_KEYS = new Set(["projects", "categories-data", "usage"]);
const persistOptions = {
  persister: queryPersister,
  maxAge: 1000 * 60 * 60 * 24, // 24h
  // Bump when the persisted shape/filter changes. A mismatched buster makes
  // restore discard the old cache (no hydrate) instead of trying to rehydrate
  // a stale/corrupt payload — which clears any bad caches already on devices.
  // v3: Set/Map-aware serializer — evicts pre-v3 caches that stored Sets as `{}`.
  buster: "v3",
  dehydrateOptions: {
    shouldDehydrateQuery: (q: {
      queryKey: readonly unknown[];
      state: { status: string };
    }) =>
      // Only persist *settled, successful* queries. The default predicate does
      // this; our custom one replaced it and accidentally also persisted
      // pending queries. A pending query carries an in-flight `promise`, which
      // AsyncStorage JSON-serializes into a broken non-thenable object — so the
      // next cold start crashes in hydrate() ("promise.then is not a function")
      // and the persist provider gets stuck in isRestoring, blocking every
      // query from ever fetching.
      q.state.status === "success" &&
      Array.isArray(q.queryKey) &&
      typeof q.queryKey[0] === "string" &&
      PERSISTED_KEYS.has(q.queryKey[0]),
  },
};

SplashScreen.preventAutoHideAsync().catch(() => {
  /* ignore — re-running prevention is harmless */
});

// Default every Text/TextInput in the app to Geist Regular. Individual
// styles still win via NativeWind's font-* classes, so this is just the
// "if you didn't say otherwise" fallback.
type WithDefaultProps = { defaultProps?: { style?: unknown } };
const RNTextWithDefaults = RNText as unknown as WithDefaultProps;
RNTextWithDefaults.defaultProps = RNTextWithDefaults.defaultProps ?? {};
(RNTextWithDefaults.defaultProps as { style?: unknown }).style = [
  { fontFamily: "Geist_400Regular" },
  (RNTextWithDefaults.defaultProps as { style?: unknown }).style,
];
const RNInputWithDefaults = RNTextInput as unknown as WithDefaultProps;
RNInputWithDefaults.defaultProps = RNInputWithDefaults.defaultProps ?? {};
(RNInputWithDefaults.defaultProps as { style?: unknown }).style = [
  { fontFamily: "Geist_400Regular" },
  (RNInputWithDefaults.defaultProps as { style?: unknown }).style,
];

// expo-router renders this instead of crashing to a blank/dead screen when a
// route throws during render. It also logs the error so it shows up in
// `npx expo start` / device logs / EAS — giving us something to check when the
// app "randomly breaks." `retry` re-mounts the route tree.
export function ErrorBoundary({
  error,
  retry,
}: {
  error: Error;
  retry: () => Promise<void>;
}) {
  useEffect(() => {
    console.error("[RootErrorBoundary]", error);
  }, [error]);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#fff",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 8 }}>
        Something went wrong
      </Text>
      <ScrollView
        style={{ maxHeight: 200, alignSelf: "stretch", marginBottom: 16 }}
      >
        <Text style={{ fontSize: 12, color: "#666" }}>
          {error?.message ?? "Unknown error"}
        </Text>
      </ScrollView>
      <Pressable
        onPress={() => retry()}
        style={{
          backgroundColor: "#5558FF",
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 12,
        }}
      >
        <Text style={{ color: "#fff", fontWeight: "600" }}>Try again</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });
  // Safety valve: if useFonts never resolves (it has been observed to hang on
  // some cold starts), don't leave the app stuck on the splash forever. After
  // 4s we give up waiting and render with the system font fallback.
  const [fontTimedOut, setFontTimedOut] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setFontTimedOut(true), 4000);
    return () => clearTimeout(id);
  }, []);

  const fontsReady = fontsLoaded || !!fontError || fontTimedOut;

  useEffect(() => {
    if (fontsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady]);

  // Hold rendering until fonts resolve (success OR error OR timeout — the
  // fallback path lets us drop to system fonts rather than hanging forever).
  if (!fontsReady) return null;

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
    >
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          {/* Authed group can never be popped back to the homepage by an
              iOS edge-swipe — `gestureEnabled: false` on the ROOT stack's
              entry is what blocks it. (Inside (app) the inner stack still
              has gestures so dashboard ↔ categories ↔ usage works.) */}
          <Stack.Screen name="(app)" options={{ gestureEnabled: false }} />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
}
