import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AIConsentModal } from "@/components/AIConsentModal";
import { CategoryPicker } from "@/components/CategoryPicker";
import { GenerateButton } from "@/components/GenerateButton";
import { HouseViewer } from "@/components/HouseViewer";
import { Logo } from "@/components/Logo";
import { PhotoSourceTabs } from "@/components/PhotoSourceTabs";
import {
  GenerateCaption,
  PrivacyFooterLink,
} from "@/components/PrivacyFooterLink";
import { TryLockedPanel } from "@/components/TryLockedPanel";
import { hasAcceptedAIConsent, recordAIConsent } from "@/lib/aiConsent";
import type { CategoryId } from "@shared/categories";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL!;
const MAX_TRIES = 3;
const COUNT_KEY = "vb_try_count";

// /try uses the unauthed try-flavored Google endpoints.
const TRY_ADDRESS_ENDPOINTS = {
  autocomplete: "/api/try/places-autocomplete",
  streetView: "/api/try/street-view",
};

type LocalPhoto = {
  uri: string;
  mimeType: string;
  fileName: string;
};

export default function TryScreen() {
  const router = useRouter();
  const [tries, setTries] = useState<number | null>(null);
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  const [categoryId, setCategoryId] = useState<CategoryId>("roof");
  const [optionId, setOptionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [outputDataUrl, setOutputDataUrl] = useState<string | null>(null);
  const [consentVisible, setConsentVisible] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(COUNT_KEY).then((v) => {
      const n = v ? parseInt(v, 10) : 0;
      setTries(Number.isFinite(n) ? Math.max(0, n) : 0);
    });
  }, []);

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [busy]);

  async function pickFromLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need access to your photo library to pick a house photo.",
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      exif: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setPhoto({
        uri: a.uri,
        mimeType: a.mimeType ?? "image/jpeg",
        fileName: a.fileName ?? "house.jpg",
      });
      setOutputDataUrl(null);
    }
  }

  async function takeWithCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "We need camera access.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      exif: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setPhoto({
        uri: a.uri,
        mimeType: a.mimeType ?? "image/jpeg",
        fileName: a.fileName ?? "house.jpg",
      });
      setOutputDataUrl(null);
    }
  }

  function onChoosePhoto() {
    Alert.alert("Add a house photo", undefined, [
      { text: "Take photo", onPress: takeWithCamera },
      { text: "Pick from library", onPress: pickFromLibrary },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function onGenerate() {
    if (busy || !photo || !optionId) return;
    if (tries != null && tries >= MAX_TRIES) {
      Alert.alert(
        "Free trial used",
        "You've used all 3 free tries. Sign in to a contractor account to keep going.",
      );
      return;
    }

    // Apple guideline 5.1.2(i): obtain consent before sending data to
    // the third-party AI (Google Gemini).
    if (!(await hasAcceptedAIConsent())) {
      setConsentVisible(true);
      return;
    }
    await runGenerate();
  }

  async function runGenerate() {
    if (!photo || !optionId) return;
    setBusy(true);
    setElapsed(0);
    try {
      const form = new FormData();
      form.append("image", {
        uri: photo.uri,
        name: photo.fileName,
        type: photo.mimeType,
      } as unknown as Blob);
      form.append("categoryId", categoryId);
      form.append("optionId", optionId);

      // Server reads vb_try_count from a Cookie header. RN's fetch doesn't
      // persist cookies, so we send it explicitly each request.
      const cookieHeader = `vb_try_count=${tries ?? 0}`;

      const res = await fetch(`${API_BASE}/api/try`, {
        method: "POST",
        headers: { Cookie: cookieHeader },
        body: form,
      });

      if (res.status === 429) {
        await AsyncStorage.setItem(COUNT_KEY, String(MAX_TRIES));
        setTries(MAX_TRIES);
        Alert.alert(
          "Free trial used",
          "You've used all 3 free tries. Sign in to a contractor account to keep going.",
        );
        return;
      }

      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as { error?: string; code?: string };
          if (typeof body?.error === "string") message = body.error;
        } catch {}
        Alert.alert("Generation failed", message);
        return;
      }

      const body = (await res.json()) as {
        outputDataUrl: string;
        usedBackupModel: boolean;
      };
      setOutputDataUrl(body.outputDataUrl);

      const next = (tries ?? 0) + 1;
      await AsyncStorage.setItem(COUNT_KEY, String(next));
      setTries(next);

      if (body.usedBackupModel) {
        Alert.alert(
          "Used backup model",
          "Pro was busy — we used Flash. Output quality is still solid.",
        );
      }
    } catch (err) {
      Alert.alert(
        "Network error",
        err instanceof Error ? err.message : "Try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }

  const canGenerate = !busy && !!photo && !!optionId;
  const triesLeft = tries == null ? 3 : Math.max(0, MAX_TRIES - tries);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center justify-between px-4 py-2 border-b border-border">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-2 px-2 py-1 -ml-2"
        >
          <Text className="text-base text-muted-foreground">‹</Text>
          <Logo size="sm" />
        </Pressable>
        <Text className="text-lg font-bold text-foreground">Try free</Text>
        <View className="bg-muted px-2 py-1 rounded-md">
          <Text className="text-xs font-medium text-muted-foreground">
            {triesLeft} {triesLeft === 1 ? "try" : "tries"} left
          </Text>
        </View>
      </View>

      {photo ? (
        <>
          <HouseViewer
            originalUrl={photo.uri}
            outputUrl={outputDataUrl}
            onChoosePhoto={onChoosePhoto}
            busy={busy}
            elapsed={elapsed}
          />

          <View className="px-3 pt-2 pb-1 flex-row items-center justify-end">
            <Pressable
              onPress={onChoosePhoto}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-muted active:opacity-80"
            >
              <Text className="text-xs font-medium text-foreground">
                Replace photo
              </Text>
            </Pressable>
          </View>

          <CategoryPicker
            apiBase={API_BASE}
            selectedCategoryId={categoryId}
            selectedOptionId={optionId}
            onSelectCategory={(id) => {
              setCategoryId(id);
              setOptionId(null);
            }}
            onSelectOption={setOptionId}
            disabled={busy}
          />

          <GenerateButton
            disabled={!canGenerate}
            busy={busy}
            elapsed={elapsed}
            onPress={onGenerate}
          />
          <GenerateCaption />

          <TryLockedPanel />
        </>
      ) : (
        <ScrollView contentContainerClassName="pb-6" keyboardShouldPersistTaps="handled">
          <PhotoSourceTabs
            onChoosePhoto={onChoosePhoto}
            onPickedFromAddress={(asset) => {
              setPhoto(asset);
              setOutputDataUrl(null);
            }}
            addressEndpoints={TRY_ADDRESS_ENDPOINTS}
          />
          <TryLockedPanel />
          <View className="items-center mt-4 mb-2">
            <PrivacyFooterLink />
          </View>
        </ScrollView>
      )}

      <AIConsentModal
        visible={consentVisible}
        onAccept={async () => {
          setConsentVisible(false);
          await recordAIConsent();
          await runGenerate();
        }}
        onCancel={() => setConsentVisible(false)}
      />
    </SafeAreaView>
  );
}
