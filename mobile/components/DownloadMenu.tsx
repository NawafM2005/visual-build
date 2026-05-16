import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Share,
  Text,
  View,
} from "react-native";

import { supabase } from "@/lib/supabase";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL!;

type Props = {
  visible: boolean;
  generationId: string;
  outputUrl: string;
  onClose: () => void;
};

// Two-option sheet: save the after-image to camera roll, or download a
// branded before/after PDF (built server-side) and open the native share
// sheet so the user can save to Files or send via email.
export function DownloadMenu({
  visible,
  generationId,
  outputUrl,
  onClose,
}: Props) {
  const [busy, setBusy] = useState<"image" | "pdf" | null>(null);

  async function onSaveImage() {
    setBusy("image");
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "We need permission to save the image to your Photos.",
        );
        return;
      }
      const tmpPath = `${FileSystem.cacheDirectory}vb-${generationId}.jpg`;
      const dl = await FileSystem.downloadAsync(outputUrl, tmpPath);
      await MediaLibrary.saveToLibraryAsync(dl.uri);
      Alert.alert("Saved", "Image added to your Photos.");
      onClose();
    } catch (err) {
      Alert.alert(
        "Couldn't save",
        err instanceof Error ? err.message : "Try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function onDownloadPdf() {
    setBusy("pdf");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      const tmpPath = `${FileSystem.cacheDirectory}vb-${generationId}.pdf`;
      // expo-file-system handles the bearer auth via downloadAsync's headers.
      const dl = await FileSystem.downloadAsync(
        `${API_BASE}/api/generations/${generationId}/pdf`,
        tmpPath,
        token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
      );
      if (dl.status !== 200) {
        throw new Error(`PDF download failed (HTTP ${dl.status})`);
      }
      await Share.share({
        url: dl.uri,
        title: "VisualBuild before/after PDF",
      });
      onClose();
    } catch (err) {
      Alert.alert(
        "Couldn't download PDF",
        err instanceof Error ? err.message : "Try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable className="flex-1 bg-black/60" onPress={onClose}>
        <View className="mt-auto">
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="bg-card rounded-t-2xl px-4 pt-4 pb-8"
          >
            <View className="self-center w-10 h-1 rounded-full bg-border mb-4" />
            <Text className="text-base font-semibold text-foreground mb-3">
              Download
            </Text>
            <View className="gap-2">
              <Pressable
                onPress={onSaveImage}
                disabled={busy !== null}
                className="py-3 px-4 rounded-xl bg-muted active:opacity-80 flex-row items-center justify-between"
              >
                <View className="flex-1 pr-3">
                  <Text className="text-base font-medium text-foreground">
                    Save image
                  </Text>
                  <Text className="text-xs text-muted-foreground mt-0.5">
                    JPG of the after photo to your Photos.
                  </Text>
                </View>
                {busy === "image" ? <ActivityIndicator /> : null}
              </Pressable>
              <Pressable
                onPress={onDownloadPdf}
                disabled={busy !== null}
                className="py-3 px-4 rounded-xl bg-muted active:opacity-80 flex-row items-center justify-between"
              >
                <View className="flex-1 pr-3">
                  <Text className="text-base font-medium text-foreground">
                    Download PDF
                  </Text>
                  <Text className="text-xs text-muted-foreground mt-0.5">
                    Branded before/after, A4 landscape — opens the share sheet
                    so you can save to Files or send.
                  </Text>
                </View>
                {busy === "pdf" ? <ActivityIndicator /> : null}
              </Pressable>
            </View>
            <Pressable
              onPress={onClose}
              disabled={busy !== null}
              className="mt-3 py-3 rounded-xl active:opacity-60"
            >
              <Text className="text-center text-base text-muted-foreground">
                Cancel
              </Text>
            </Pressable>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}
