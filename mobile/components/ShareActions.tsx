import * as Clipboard from "expo-clipboard";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Share, Text, View } from "react-native";

import { apiFetch } from "@/lib/api";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL!;

type Props = {
  generationId: string;
  shareId: string | null;
  projectId: string;
  // Allow parent to refresh the generations query after share change.
  onChanged?: () => void;
};

function shareUrl(shareId: string): string {
  return `${API_BASE.replace(/\/$/, "")}/s/${shareId}`;
}

export function ShareActions({ generationId, shareId, projectId, onChanged }: Props) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<"share" | "copy" | "revoke" | null>(null);

  async function ensureShareId(): Promise<string | null> {
    if (shareId) return shareId;
    setBusy("share");
    try {
      const res = await apiFetch<{ shareId: string }>("/api/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generationId }),
      });
      // Bust the generations cache so the parent sees the new shareId.
      qc.invalidateQueries({ queryKey: ["generations", projectId] });
      onChanged?.();
      return res.shareId;
    } catch (err) {
      const e = err as { error?: string };
      Alert.alert("Couldn't create share", e.error ?? "Try again.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function onShare() {
    const id = await ensureShareId();
    if (!id) return;
    const url = shareUrl(id);
    try {
      await Share.share({
        url,
        message: `Check out this home renovation preview: ${url}`,
      });
    } catch {
      /* user dismissed share sheet — no-op */
    }
  }

  async function onCopy() {
    const id = await ensureShareId();
    if (!id) return;
    setBusy("copy");
    try {
      await Clipboard.setStringAsync(shareUrl(id));
      Alert.alert("Copied", "Share link copied to clipboard.");
    } finally {
      setBusy(null);
    }
  }

  async function onRevoke() {
    if (!shareId) return;
    Alert.alert("Revoke share?", "Anyone with the link will lose access.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Revoke",
        style: "destructive",
        onPress: async () => {
          setBusy("revoke");
          try {
            await apiFetch<unknown>(`/api/shares/${shareId}`, {
              method: "DELETE",
            });
            qc.invalidateQueries({ queryKey: ["generations", projectId] });
            onChanged?.();
          } catch (err) {
            const e = err as { error?: string };
            Alert.alert("Couldn't revoke", e.error ?? "Try again.");
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  return (
    <View className="flex-row items-center gap-2">
      <Pressable
        onPress={onShare}
        disabled={busy !== null}
        className="px-3 py-1.5 rounded-lg bg-brand active:opacity-90"
      >
        {busy === "share" ? (
          <ActivityIndicator size="small" color="#FAFAFA" />
        ) : (
          <Text className="text-xs font-semibold text-brand-foreground">
            Share
          </Text>
        )}
      </Pressable>
      {shareId ? (
        <>
          <Pressable
            onPress={onCopy}
            disabled={busy !== null}
            className="px-3 py-1.5 rounded-lg bg-muted active:opacity-80"
          >
            {busy === "copy" ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text className="text-xs font-medium text-foreground">
                Copy link
              </Text>
            )}
          </Pressable>
          <Pressable
            onPress={onRevoke}
            disabled={busy !== null}
            className="px-3 py-1.5 rounded-lg active:opacity-60"
          >
            {busy === "revoke" ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text className="text-xs font-medium text-muted-foreground">
                Revoke
              </Text>
            )}
          </Pressable>
        </>
      ) : null}
    </View>
  );
}
