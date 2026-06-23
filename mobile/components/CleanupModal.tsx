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
import type {
  PreprocessCommitResponse,
  PreprocessPreviewResponse,
} from "@shared/api-types/preprocess-image";

type Phase = "intro" | "running" | "preview" | "committing";

type Props = {
  visible: boolean;
  // The cleanup API works on either a projectId or an uploaded image. A freshly
  // picked photo is still local (photoUri); once it's been generated/cleaned it
  // lives server-side as a project (projectId). Exactly one is set at a time —
  // we prefer projectId so already-saved projects can be cleaned too.
  photoUri: string | null;
  photoMimeType: string;
  projectId: string | null;
  onClose: () => void;
  // Fired after a successful commit. Caller swaps its dashboard photo to the
  // cleaned originalUrl and stores the projectId so future generates reuse it.
  onCommitted: (out: PreprocessCommitResponse) => void;
};

// Two-step AI photo cleanup. Mirrors web's CleanupModal phases.
//   intro      → user confirms
//   running    → POST /api/preprocess-image/preview, returns cleanedDataUrl
//   preview    → user inspects, accepts or cancels
//   committing → write the cleaned bytes to a temp file, POST /api/preprocess-image/commit
export function CleanupModal({
  visible,
  photoUri,
  photoMimeType,
  projectId,
  onClose,
  onCommitted,
}: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [elapsed, setElapsed] = useState(0);
  const [cleanedDataUrl, setCleanedDataUrl] = useState<string | null>(null);

  // Reset state whenever the modal opens.
  useEffect(() => {
    if (visible) {
      setPhase("intro");
      setElapsed(0);
      setCleanedDataUrl(null);
    }
  }, [visible]);

  // Tick the elapsed counter while a request is in flight.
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
      // The route accepts either a projectId or an image, never both. Prefer
      // the server-side project when we have one (already-saved photos).
      if (projectId) {
        form.append("projectId", projectId);
      } else if (photoUri) {
        form.append("image", {
          uri: photoUri,
          name: "house.jpg",
          type: photoMimeType,
        } as unknown as Blob);
      }
      const out = await apiFetch<PreprocessPreviewResponse>(
        "/api/preprocess-image/preview",
        { method: "POST", body: form },
      );
      setCleanedDataUrl(out.cleanedDataUrl);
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
          : "Cleanup failed",
        e.error ?? "Try again in a moment.",
      );
      onClose();
    }
  }

  async function runCommit() {
    if (!cleanedDataUrl) return;
    setPhase("committing");
    setElapsed(0);
    try {
      // Strip data URL prefix to get raw base64.
      const base64 = cleanedDataUrl.replace(/^data:image\/\w+;base64,/, "");
      // Write to a temp file so FormData can stream it.
      const tmpPath = `${FileSystem.cacheDirectory}cleaned-${Date.now()}.jpg`;
      await FileSystem.writeAsStringAsync(tmpPath, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const form = new FormData();
      form.append("cleanedImage", {
        uri: tmpPath,
        name: "cleaned.jpg",
        type: "image/jpeg",
      } as unknown as Blob);
      // Reuse the existing project (overwrite its original) instead of spawning
      // a duplicate when cleaning an already-saved photo.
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
              <Text className="text-xl font-bold mb-2">Clean up photo?</Text>
              <Text className="text-sm text-neutral-600 mb-6 leading-5">
                AI removes foliage, neighboring houses, and clutter; centers the
                primary house; and upscales the image. Counts as one generation.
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
                    Clean up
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
                  ? `${loadingCopy("Cleaning up", elapsed).headline} ${elapsed}s`
                  : "Saving cleaned photo…"}
              </Text>
              {phase === "running" ? (
                <Text className="text-xs text-neutral-500 mt-1 text-center">
                  {loadingCopy("Cleaning up", elapsed).sub}
                </Text>
              ) : null}
            </View>
          ) : null}

          {phase === "preview" && cleanedDataUrl ? (
            <>
              <Text className="text-xl font-bold mb-3">Cleaned preview</Text>
              <View className="bg-neutral-100 rounded-xl overflow-hidden mb-4 aspect-square">
                <Image
                  source={{ uri: cleanedDataUrl }}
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
                    Keep cleaned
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
