import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "@/components/Logo";
import { PrivacyFooterLink } from "@/components/PrivacyFooterLink";
import { supabase } from "@/lib/supabase";
import { CONTACT } from "@shared/config/contact";
import { PLAN } from "@shared/config/pricing";

// Static images bundled with the app — copied from web/public.
const DEMO_IMAGES = {
  cleanupBefore: require("../assets/images/demo/cleanup-before.png"),
  cleanupAfter: require("../assets/images/demo/cleanup-after.png"),
  customBefore: require("../assets/images/demo/custom-before.png"),
  customAfter: require("../assets/images/demo/custom-after.png"),
  exampleOriginal: require("../assets/images/demo/example-original.jpg"),
  exampleRoof: require("../assets/images/demo/example-roof.jpg"),
};

// Reusable side-by-side before/after card.
function BeforeAfter({
  before,
  after,
  caption,
}: {
  before: number;
  after: number;
  caption: string;
}) {
  return (
    <View>
      <View className="flex-row gap-2">
        <View className="flex-1 rounded-xl overflow-hidden bg-muted aspect-square relative">
          <Image source={before} contentFit="cover" style={{ flex: 1 }} />
          <View className="absolute top-1.5 left-1.5 bg-black/60 px-1.5 py-0.5 rounded">
            <Text className="text-white text-[10px] font-semibold">BEFORE</Text>
          </View>
        </View>
        <View className="flex-1 rounded-xl overflow-hidden bg-muted aspect-square relative">
          <Image source={after} contentFit="cover" style={{ flex: 1 }} />
          <View className="absolute top-1.5 left-1.5 bg-brand px-1.5 py-0.5 rounded">
            <Text className="text-brand-foreground text-[10px] font-semibold">
              AFTER
            </Text>
          </View>
        </View>
      </View>
      <Text className="text-xs text-muted-foreground mt-2 leading-5">
        {caption}
      </Text>
    </View>
  );
}

// Root route.
// - Authed → straight to /(app)/dashboard.
// - Unauthed → marketing landing.
export default function Index() {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "authed" | "unauthed">(
    "loading",
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setStatus(data.session ? "authed" : "unauthed");
    });
  }, []);

  if (status === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color="#5558FF" />
      </View>
    );
  }
  if (status === "authed") {
    return <Redirect href="/(app)/dashboard" />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="pb-12">
        {/* ── Hero ── */}
        <View className="items-center pt-10 pb-6 px-6">
          <Logo size="lg" />
          <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-brand mt-6">
            For contractors & remodelers
          </Text>
          <Text className="text-3xl font-bold text-center text-foreground mt-2 leading-9">
            Sell with a picture,{"\n"}not a pitch.
          </Text>
          <Text className="text-base text-muted-foreground text-center mt-4 leading-6">
            Attach a photorealistic before/after of the customer&apos;s actual
            house to every quote.
          </Text>
        </View>

        {/* ── CTAs ── */}
        <View className="px-6 gap-3">
          <Pressable
            onPress={() => router.push("/try")}
            className="rounded-xl py-4 bg-brand active:opacity-90"
          >
            <Text className="text-brand-foreground text-center text-base font-semibold">
              Try it free
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(auth)/login")}
            className="rounded-xl py-4 border border-border bg-card active:opacity-80"
          >
            <Text className="text-foreground text-center text-base font-semibold">
              Sign in
            </Text>
          </Pressable>
        </View>

        {/* ── Demo: example material swap ── */}
        <View className="px-6 mt-10">
          <Text className="text-xs font-semibold uppercase tracking-wider text-brand mb-2">
            Demo · Roof swap
          </Text>
          <Text className="text-lg font-bold text-foreground mb-3">
            Same house. New roof. 30 seconds.
          </Text>
          <BeforeAfter
            before={DEMO_IMAGES.exampleOriginal}
            after={DEMO_IMAGES.exampleRoof}
            caption="Upload the customer's photo, pick a material, send the visual with your quote."
          />
        </View>

        {/* ── Photo cleanup demo ── */}
        <View className="px-6 mt-10">
          <Text className="text-xs font-semibold uppercase tracking-wider text-brand mb-2">
            AI photo cleanup
          </Text>
          <Text className="text-lg font-bold text-foreground mb-3">
            Messy photos, ready in one tap.
          </Text>
          <BeforeAfter
            before={DEMO_IMAGES.cleanupBefore}
            after={DEMO_IMAGES.cleanupAfter}
            caption="AI removes foliage and neighbouring buildings, centres the house, upscales — so the generation works on tough Street View shots too."
          />
        </View>

        {/* ── Custom prompt demo ── */}
        <View className="px-6 mt-10">
          <Text className="text-xs font-semibold uppercase tracking-wider text-brand mb-2">
            Custom prompts
          </Text>
          <Text className="text-lg font-bold text-foreground mb-3">
            Anything you can describe.
          </Text>
          <BeforeAfter
            before={DEMO_IMAGES.customBefore}
            after={DEMO_IMAGES.customAfter}
            caption='Type the material — "matte black metal roof with subtle weathering" — and we render it onto the house. Upload your own paver brands, shingle lines, doors as reference.'
          />
        </View>

        {/* ── How it works ── */}
        <View className="px-6 mt-10">
          <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            How it works
          </Text>
          {[
            { n: 1, title: "Snap a photo", body: "Or enter the customer's address." },
            { n: 2, title: "Pick the material", body: "Roof, driveway, door — or your own." },
            { n: 3, title: "Share the visual", body: "Send a before/after link or PDF." },
          ].map((s) => (
            <View key={s.n} className="flex-row items-center gap-3 mb-3">
              <View className="size-9 rounded-full bg-brand items-center justify-center">
                <Text className="text-brand-foreground font-bold">{s.n}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-foreground">
                  {s.title}
                </Text>
                <Text className="text-xs text-muted-foreground">
                  {s.body}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── Pricing ── */}
        <View className="px-6 mt-12">
          <Text className="text-xs font-semibold uppercase tracking-wider text-brand mb-2">
            Pricing
          </Text>
          <View className="rounded-2xl border border-brand/30 bg-brand/[0.04] p-5">
            <Text className="text-sm font-semibold text-foreground">
              {PLAN.name} plan
            </Text>
            <View className="flex-row items-baseline mt-1 mb-1">
              <Text className="text-4xl font-bold text-foreground">
                ${PLAN.monthly}
              </Text>
              <Text className="text-sm text-muted-foreground ml-1">/ month</Text>
            </View>
            <Text className="text-xs text-muted-foreground mb-4">
              One plan. Fixed price. {PLAN.generations} generations / month
              shared across the team.
            </Text>
            {PLAN.features.slice(0, 6).map((feat) => (
              <View key={feat} className="flex-row gap-2 mb-1.5">
                <View className="mt-1.5 size-1.5 rounded-full bg-brand shrink-0" />
                <Text className="text-xs text-foreground flex-1 leading-5">
                  {feat}
                </Text>
              </View>
            ))}
            <Pressable
              onPress={() => Linking.openURL(CONTACT.phoneHref)}
              className="mt-4 rounded-xl py-3 bg-brand active:opacity-90"
            >
              <Text className="text-brand-foreground text-center text-sm font-semibold">
                {PLAN.ctaLabel} — Call {CONTACT.phoneDisplay}
              </Text>
            </Pressable>
            <Text className="text-[10px] text-muted-foreground text-center mt-2">
              No self-serve sign-up · Cancel anytime
            </Text>
          </View>
        </View>

        {/* ── Footer ── */}
        <View className="px-6 mt-10 items-center">
          <Pressable
            onPress={() => router.push("/(auth)/login")}
            className="py-2"
          >
            <Text className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Text className="font-semibold text-brand">Sign in</Text>
            </Text>
          </Pressable>
          <Pressable
            onPress={() => Linking.openURL(CONTACT.phoneHref)}
            className="py-2 mt-2"
          >
            <Text className="text-xs text-muted-foreground text-center">
              Account setup is manual — call{" "}
              <Text className="font-semibold text-foreground">
                {CONTACT.phoneDisplay}
              </Text>
            </Text>
            <Text className="text-[10px] text-muted-foreground text-center mt-0.5">
              {CONTACT.hours}
            </Text>
          </Pressable>
          <PrivacyFooterLink className="py-2 mt-2" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
