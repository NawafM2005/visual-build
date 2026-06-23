import { Image } from "expo-image";
import * as FileSystem from "expo-file-system/legacy";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";

import { apiFetch } from "@/lib/api";
import { loadingCopy } from "@shared/utils";
import type { PreprocessCommitResponse } from "@shared/api-types/preprocess-image";

type Phase = "intro" | "running" | "preview" | "committing";

type EnhancePreviewResponse = {
  enhancedDataUrl: string;
  beforeUrl: string;
  usedBackupModel?: boolean;
};

type Props = {
  visible: boolean;
  // Either a freshly picked local photo (photoUri) or an already-saved project
  // (projectId). Exactly one is set; we prefer projectId so saved projects can
  // be enhanced too. Mirrors CleanupModal.
  photoUri: string | null;
  photoMimeType: string;
  projectId: string | null;
  onClose: () => void;
  onCommitted: (out: PreprocessCommitResponse) => void;
};

// Two-step AI photo enhance — mirrors CleanupModal but talks to
// /api/enhance-image/preview (sharpens the photo without re-composing it)
// and reuses /api/preprocess-image/commit for the save step.
export function EnhanceModal({
  visible,
  photoUri,
  photoMimeType,
  projectId,
  onClose,
  onCommitted,
}: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [elapsed, setElapsed] = useState(0);
  const [enhancedDataUrl, setEnhancedDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setPhase("intro");
      setElapsed(0);
      setEnhancedDataUrl(null);
    }
  }, [visible]);

  useEffect(() => {
    if (phase !== "running" && phase !== "committing") return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  async function runPreview() {
    if (!photoUri && !projectId) return;
    setPhase("running");
    setElapsed(0);
    try {
      const form = new FormData();
      // The route accepts either a projectId or an image, never both.
      if (projectId) {
        form.append("projectId", projectId);
      } else if (photoUri) {
        form.append("image", {
          uri: photoUri,
          name: "house.jpg",
          type: photoMimeType,
        } as unknown as Blob);
      }
      const out = await apiFetch<EnhancePreviewResponse>(
        "/api/enhance-image/preview",
        { method: "POST", body: form },
      );
      setEnhancedDataUrl(out.enhancedDataUrl);
      setPhase("preview");
    } catch (err) {
      const e = err as { error?: string; code?: string };
      Alert.alert(
        e.code === "MODEL_TIMEOUT"
          ? "Took too long"
          : e.code === "MODEL_UNAVAILABLE"
          ? "Model busy"
          : e.code === "SUBSCRIPTION_REQUIRED"
          ? "Free trial ended"
          : "Enhance failed",
        e.error ?? "Try again in a moment.",
      );
      onClose();
    }
  }

  async function runCommit() {
    if (!enhancedDataUrl) return;
    setPhase("committing");
    setElapsed(0);
    try {
      const base64 = enhancedDataUrl.replace(/^data:image\/\w+;base64,/, "");
      const tmpPath = `${FileSystem.cacheDirectory}enhanced-${Date.now()}.jpg`;
      await FileSystem.writeAsStringAsync(tmpPath, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Commit endpoint expects the field name `cleanedImage` — it just saves
      // whatever bytes you hand it, regardless of which preview produced them.
      const form = new FormData();
      form.append("cleanedImage", {
        uri: tmpPath,
        name: "enhanced.jpg",
        type: "image/jpeg",
      } as unknown as Blob);
      // Overwrite the existing project rather than creating a duplicate when
      // enhancing an already-saved photo.
      if (projectId) form.append("projectId", projectId);

      const out = await apiFetch<PreprocessCommitResponse>(
        "/api/preprocess-image/commit",
        { method: "POST", body: form },
      );
      onCommitted(out);
      onClose();
    } catch (err) {
      const e = err as { error?: string };
      Alert.alert("Save failed", e.error ?? "Try again in a moment.");
      setPhase("preview");
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/60 items-center justify-center px-6">
        <View className="bg-white rounded-2xl p-6 w-full max-w-md">
          {phase === "intro" ? (
            <>
              <Text className="text-xl font-bold mb-2">Enhance photo?</Text>
              <Text className="text-sm text-neutral-600 mb-6 leading-5">
                AI recovers fine detail, sharpens textures, and lifts noise from
                soft or low-res photos — without changing the scene. Counts as
                one generation.
              </Text>
              <View className="flex-row gap-3">
                <Pressable
                  className="flex-1 py-3 rounded-xl border border-neutral-300 active:bg-neutral-50"
                  onPress={onClose}
                >
                  <Text className="text-center text-base font-medium text-neutral-700">
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  className="flex-1 py-3 rounded-xl bg-brand active:opacity-90"
                  onPress={runPreview}
                >
                  <Text className="text-center text-base font-semibold text-brand-foreground">
                    Enhance
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}

          {phase === "running" || phase === "committing" ? (
            <View className="items-center py-4">
              <ActivityIndicator size="large" />
              <Text className="text-base font-semibold mt-4">
                {phase === "running"
                  ? `${loadingCopy("Enhancing", elapsed).headline} ${elapsed}s`
                  : "Saving enhanced photo…"}
              </Text>
              {phase === "running" ? (
                <Text className="text-xs text-neutral-500 mt-1 text-center">
                  {loadingCopy("Enhancing", elapsed).sub}
                </Text>
              ) : null}
            </View>
          ) : null}

          {phase === "preview" && enhancedDataUrl ? (
            <>
              <Text className="text-xl font-bold mb-3">Enhanced preview</Text>
              <View className="bg-neutral-100 rounded-xl overflow-hidden mb-4 aspect-square">
                <Image
                  source={{ uri: enhancedDataUrl }}
                  contentFit="cover"
                  style={{ flex: 1 }}
                />
              </View>
              <View className="flex-row gap-3">
                <Pressable
                  className="flex-1 py-3 rounded-xl border border-neutral-300 active:bg-neutral-50"
                  onPress={onClose}
                >
                  <Text className="text-center text-base font-medium text-neutral-700">
                    Discard
                  </Text>
                </Pressable>
                <Pressable
                  className="flex-1 py-3 rounded-xl bg-brand active:opacity-90"
                  onPress={runCommit}
                >
                  <Text className="text-center text-base font-semibold text-brand-foreground">
                    Keep enhanced
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
