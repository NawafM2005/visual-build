import { Modal, Pressable, Text, View } from "react-native";

import { openPrivacy } from "@/components/PrivacyFooterLink";

type Props = {
  visible: boolean;
  onAccept: () => void;
  onCancel: () => void;
};

// First-run consent modal that explains what data is sent to Google
// Gemini and names the recipient before any bytes leave the device.
// Apple guideline 5.1.2(i) requires the user's explicit permission
// before sharing personal data with a third-party AI service.
export function AIConsentModal({ visible, onAccept, onCancel }: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View className="flex-1 bg-black/60 items-center justify-center px-6">
        <View className="bg-white rounded-2xl p-6 w-full max-w-md">
          <Text className="text-xl font-bold text-foreground mb-2">
            Heads up — your photo gets sent to Google&rsquo;s AI
          </Text>

          <Text className="text-sm text-neutral-700 leading-5 mb-3">
            When you tap{" "}
            <Text className="font-semibold text-foreground">Generate</Text>,
            VisualBuild sends the following to{" "}
            <Text className="font-semibold text-foreground">Google Gemini</Text>
            , a third-party AI service operated by Google LLC:
          </Text>

          <View className="mb-3">
            <View className="flex-row gap-2 mb-1.5">
              <View className="mt-1.5 size-1.5 rounded-full bg-brand shrink-0" />
              <Text className="text-sm text-neutral-700 flex-1 leading-5">
                Your uploaded house photo
              </Text>
            </View>
            <View className="flex-row gap-2 mb-1.5">
              <View className="mt-1.5 size-1.5 rounded-full bg-brand shrink-0" />
              <Text className="text-sm text-neutral-700 flex-1 leading-5">
                The material/category you picked, or your custom prompt text
              </Text>
            </View>
            <View className="flex-row gap-2">
              <View className="mt-1.5 size-1.5 rounded-full bg-brand shrink-0" />
              <Text className="text-sm text-neutral-700 flex-1 leading-5">
                An optional reference image (built-in or one you upload)
              </Text>
            </View>
          </View>

          <Text className="text-sm text-neutral-700 leading-5 mb-4">
            Gemini uses it once to create your before/after image and returns
            the result. We don&rsquo;t include your name, email, location, or
            any account info in that request.
          </Text>

          <Pressable onPress={openPrivacy} hitSlop={8} className="mb-5">
            <Text className="text-sm text-brand underline">
              Read our full privacy policy →
            </Text>
          </Pressable>

          <View className="gap-2">
            <Pressable
              onPress={onAccept}
              className="rounded-xl py-3 bg-brand active:opacity-90"
            >
              <Text className="text-center text-base font-semibold text-brand-foreground">
                I understand — continue
              </Text>
            </Pressable>
            <Pressable
              onPress={onCancel}
              className="rounded-xl py-3 border border-neutral-300 active:bg-neutral-50"
            >
              <Text className="text-center text-base font-medium text-neutral-700">
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
