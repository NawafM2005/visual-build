import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js";
import { AppState } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY missing from mobile/.env.local",
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // Required for React Native: the default lock uses the Web Locks API
    // (navigator.locks), which doesn't exist in Hermes/RN. Without it, the
    // several getSession()/refresh calls that fire near-simultaneously on cold
    // start (app/index.tsx, app/(app)/_layout.tsx, every apiFetch, and the
    // direct supabase.from() categories queries) race while the session is
    // still being read from AsyncStorage — the auth gate wins but data calls go
    // out unauthenticated, so "nothing loads" on every launch after the first.
    lock: processLock,
  },
});

// Per the Supabase React Native guide: only run the token auto-refresh timer
// while the app is foregrounded. RN doesn't tick timers reliably in the
// background, so without this the access token can go stale and not refresh on
// resume. (app/(app)/dashboard.tsx has its own AppState listener for refetching
// — that's unrelated; multiple listeners are fine.)
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
