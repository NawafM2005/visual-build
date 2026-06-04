import { Image } from "expo-image";
import { Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Props = {
  visible: boolean;
  uri: string | null;
  onClose: () => void;
};

// Full-screen image overlay. Tap anywhere (including the backdrop) to
// close; small × button in the top-right as a discoverable fallback.
export function ImageLightbox({ visible, uri, onClose }: Props) {
  return (
    <Modal
      visible={visible && !!uri}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable className="flex-1 bg-black" onPress={onClose}>
        <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
          <View className="flex-row justify-end px-3 pt-1">
            <Pressable
              onPress={onClose}
              hitSlop={12}
              className="size-9 rounded-full bg-white/15 items-center justify-center active:bg-white/30"
              accessibilityLabel="Close image"
            >
              <Text className="text-white text-xl leading-6">×</Text>
            </Pressable>
          </View>
          <View className="flex-1 items-stretch justify-center px-3 pb-3">
            {uri ? (
              <Image
                source={{ uri }}
                contentFit="contain"
                style={{ flex: 1 }}
                transition={120}
                cachePolicy="memory-disk"
                recyclingKey={uri}
              />
            ) : null}
          </View>
          <Text className="text-white/50 text-xs text-center pb-2">
            Tap anywhere to close
          </Text>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}
