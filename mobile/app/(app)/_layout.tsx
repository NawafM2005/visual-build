import { Redirect, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { useCategoriesRealtime } from "@/lib/categoriesQuery";
import { supabase } from "@/lib/supabase";

// Authed-only group. If there's no Supabase session, kick back to the
// homepage (`/`) — the homepage handles routing the user to /(auth)/login
// or /try from there. Subscribed to auth state so signing out from any
// screen below this layout kicks the user back to the landing flow.
export default function AppLayout() {
  const [status, setStatus] = useState<"loading" | "authed" | "unauthed">(
    "loading",
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setStatus(data.session ? "authed" : "unauthed");
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setStatus(session ? "authed" : "unauthed");
    });
    return () => subscription.unsubscribe();
  }, []);

  if (status === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color="#5558FF" />
      </View>
    );
  }
  if (status === "unauthed") {
    return <Redirect href="/" />;
  }
  return <AuthedStack />;
}

function AuthedStack() {
  // Single shared realtime channel for the whole authed session — listens to
  // hidden_categories / hidden_options / custom_categories / custom_options
  // and invalidates the categories query on any change a teammate makes.
  useCategoriesRealtime();
  // Inner stack — gestures enabled so the user can swipe back between
  // dashboard, /categories, /usage etc. The block-out from popping all the
  // way to the homepage lives on the ROOT stack's (app) Screen entry.
  return <Stack screenOptions={{ headerShown: false }} />;
}
