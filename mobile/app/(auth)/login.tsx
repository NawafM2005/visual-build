import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { Logo } from "@/components/Logo";
import { PrivacyFooterLink } from "@/components/PrivacyFooterLink";
import { supabase } from "@/lib/supabase";

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    email.trim().length > 3 && password.length > 0 && !submitting;

  async function onSignIn() {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      router.replace("/(app)/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  }

  function onTryFree() {
    router.push("/try");
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-white"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-6 pt-16 pb-12"
      >
        <View className="items-center mb-8">
          <Logo size="lg" />
        </View>
        <Text className="text-3xl font-bold mb-2">Sign in</Text>
        <Text className="text-base text-muted-foreground mb-10">
          VisualBuild contractor app
        </Text>

        <Text className="text-sm font-medium mb-2 text-neutral-700">Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          editable={!submitting}
          className="border border-neutral-300 rounded-xl px-4 py-3 mb-4 text-base"
        />

        <Text className="text-sm font-medium mb-2 text-neutral-700">
          Password
        </Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          editable={!submitting}
          onSubmitEditing={onSignIn}
          returnKeyType="go"
          className="border border-neutral-300 rounded-xl px-4 py-3 mb-2 text-base"
        />

        {error ? (
          <Text className="text-sm text-red-600 mb-2">{error}</Text>
        ) : (
          <View className="mb-2 h-5" />
        )}

        <Pressable
          disabled={!canSubmit}
          className={`rounded-xl py-4 mt-2 ${
            canSubmit ? "bg-brand active:opacity-90" : "bg-neutral-300"
          }`}
          onPress={onSignIn}
        >
          {submitting ? (
            <ActivityIndicator color="#FAFAFA" />
          ) : (
            <Text className="text-brand-foreground text-center text-base font-semibold">
              Sign in
            </Text>
          )}
        </Pressable>

        <View className="flex-row items-center my-8">
          <View className="flex-1 h-px bg-neutral-200" />
          <Text className="mx-3 text-xs text-neutral-400">or</Text>
          <View className="flex-1 h-px bg-neutral-200" />
        </View>

        <Pressable
          className="rounded-xl py-4 border border-neutral-300 active:bg-neutral-50"
          onPress={onTryFree}
          disabled={submitting}
        >
          <Text className="text-center text-base font-semibold text-neutral-900">
            Try free without signup
          </Text>
        </Pressable>

        <Text className="text-xs text-neutral-400 mt-6 text-center">
          New here? Account creation is manual — contact us by phone.
        </Text>

        <View className="items-center mt-6">
          <PrivacyFooterLink />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
