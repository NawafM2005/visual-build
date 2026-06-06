import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Share, Text } from "react-native";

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

// Single button → native iOS share sheet. Creates the public share link on
// first tap if one doesn't exist yet, then hands the URL to Apple's share UI
// (which already covers copy / message / mail). No separate copy/revoke here.
export function ShareActions({ generationId, shareId, projectId, onChanged }: Props) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function ensureShareId(): Promise<string | null> {
    if (shareId) return shareId;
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
    }
  }

  async function onShare() {
    setBusy(true);
    try {
      const id = await ensureShareId();
      if (!id) return;
      const url = shareUrl(id);
      await Share.share({
        url,
        message: `Check out this home renovation preview: ${url}`,
      });
    } catch {
      /* user dismissed the share sheet — no-op */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={onShare}
      disabled={busy}
      className="px-3 py-1.5 rounded-lg bg-brand active:opacity-90"
    >
      {busy ? (
        <ActivityIndicator size="small" color="#FAFAFA" />
      ) : (
        <Text className="text-xs font-semibold text-brand-foreground">Share</Text>
      )}
    </Pressable>
  );
}
