import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { loadingCopy } from "@shared/utils";
import { ImageLightbox } from "./ImageLightbox";
import { Logo } from "./Logo";

type Props = {
  originalUrl: string | null;
  outputUrl: string | null;
  onChoosePhoto: () => void;
  busy?: boolean;
  busyAction?: "Generating" | "Cleaning up";
  elapsed?: number;
};

// Generation overlay — full backdrop on top of the photo area. Mirrors
// web's pattern (DashboardClient.tsx:1058) with a brand-colored spinner,
// progressive copy from shared/utils, and an animated progress bar.
function BusyOverlay({
  action,
  elapsed,
}: {
  action: "Generating" | "Cleaning up";
  elapsed: number;
}) {
  const copy = loadingCopy(action, elapsed);
  // Linear progress: fills toward 100% at ~45s (when backup kicks in), then
  // sits at 95% until the result lands.
  const pct = Math.min(95, Math.round((elapsed / 45) * 95));
  return (
    <View className="absolute inset-3 z-10 items-center justify-center rounded-2xl bg-background/85">
      <ActivityIndicator size="large" color="#5558FF" />
      <View className="items-center gap-1 mt-4">
        <Text className="text-sm font-semibold text-foreground">
          {copy.headline}{" "}
          <Text className="tabular-nums text-muted-foreground">{elapsed}s</Text>
        </Text>
        <Text className="text-xs text-muted-foreground">{copy.sub}</Text>
      </View>
      <View className="mt-4 h-1 w-48 overflow-hidden rounded-full bg-muted">
        <View
          className="h-full bg-brand"
          style={{ width: `${pct}%` }}
        />
      </View>
    </View>
  );
}

// Mirrors the web HouseViewer's split-pane pattern: before-only when no
// generation, side-by-side before+after once a generation lands. Tapping
// any rendered photo opens it in a full-screen lightbox.
export function HouseViewer({
  originalUrl,
  outputUrl,
  onChoosePhoto,
  busy = false,
  busyAction = "Generating",
  elapsed = 0,
}: Props) {
  const [lightbox, setLightbox] = useState<string | null>(null);

  if (!originalUrl) {
    return (
      <Pressable
        onPress={onChoosePhoto}
        className="flex-1 m-3 rounded-2xl border-2 border-dashed border-border items-center justify-center bg-muted active:opacity-80"
      >
        <View className="mb-4 opacity-90">
          <Logo size="md" />
        </View>
        <Text className="text-lg font-semibold text-foreground mb-1">
          Add a house photo
        </Text>
        <Text className="text-sm text-muted-foreground px-8 text-center">
          Tap to pick from camera roll or take a new shot.
        </Text>
      </Pressable>
    );
  }

  if (!outputUrl) {
    return (
      <View className="flex-1 relative">
        <Pressable
          onPress={() => !busy && setLightbox(originalUrl)}
          disabled={busy}
          className="flex-1 m-3 rounded-2xl overflow-hidden bg-muted active:opacity-90"
        >
          <Image
            source={{ uri: originalUrl }}
            contentFit="contain"
            style={{ flex: 1 }}
            transition={120}
            cachePolicy="memory-disk"
            recyclingKey={originalUrl}
          />
        </Pressable>
        {busy ? <BusyOverlay action={busyAction} elapsed={elapsed} /> : null}
        <ImageLightbox
          visible={!!lightbox}
          uri={lightbox}
          onClose={() => setLightbox(null)}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 relative">
      <View className="flex-1 flex-row gap-2 m-3">
        <Pressable
          onPress={() => !busy && setLightbox(originalUrl)}
          disabled={busy}
          className="flex-1 rounded-2xl overflow-hidden bg-muted active:opacity-90"
        >
          <Image
            source={{ uri: originalUrl }}
            contentFit="cover"
            style={{ flex: 1 }}
            transition={120}
            cachePolicy="memory-disk"
            recyclingKey={originalUrl}
          />
          <View className="absolute top-2 left-2 bg-black/60 px-2 py-1 rounded-md">
            <Text className="text-white text-xs font-medium">Before</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => !busy && setLightbox(outputUrl)}
          disabled={busy}
          className="flex-1 rounded-2xl overflow-hidden bg-muted active:opacity-90"
        >
          <Image
            source={{ uri: outputUrl }}
            contentFit="cover"
            style={{ flex: 1 }}
            transition={120}
            cachePolicy="memory-disk"
            recyclingKey={outputUrl}
          />
          <View className="absolute top-2 left-2 bg-brand px-2 py-1 rounded-md">
            <Text className="text-brand-foreground text-xs font-medium">
              After
            </Text>
          </View>
        </Pressable>
      </View>
      {busy ? <BusyOverlay action={busyAction} elapsed={elapsed} /> : null}
      <ImageLightbox
        visible={!!lightbox}
        uri={lightbox}
        onClose={() => setLightbox(null)}
      />
    </View>
  );
}
