import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useCreateCustomCategory } from "@/lib/categoriesQuery";

const ACCESSORY_ID = "custom-cat-form";

type Props = { visible: boolean; onClose: () => void };

export function AddCustomCategoryModal({ visible, onClose }: Props) {
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const [preserve, setPreserve] = useState("");

  const create = useCreateCustomCategory();

  useEffect(() => {
    if (visible) {
      setLabel("");
      setTarget("");
      setPreserve("");
    }
  }, [visible]);

  const canSubmit =
    label.trim().length > 0 &&
    label.trim().length <= 60 &&
    target.trim().length > 0 &&
    target.trim().length <= 200 &&
    preserve.trim().length > 0 &&
    preserve.trim().length <= 400 &&
    !create.isPending;

  async function onSubmit() {
    if (!canSubmit) return;
    try {
      await create.mutateAsync({
        label: label.trim(),
        targetDescription: target.trim(),
        preserveHints: preserve.trim(),
      });
      onClose();
    } catch (err) {
      const e = err as { error?: string };
      Alert.alert("Failed", e.error ?? "Could not create custom category.");
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1"
        >
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
          <Pressable onPress={onClose} disabled={create.isPending} hitSlop={8}>
            <Text className="text-base text-muted-foreground">Cancel</Text>
          </Pressable>
          <Text className="text-base font-semibold text-foreground">
            New custom category
          </Text>
          <Pressable
            onPress={onSubmit}
            disabled={!canSubmit}
            className="min-w-[50px]"
          >
            {create.isPending ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text
                className={`text-base font-semibold text-right ${
                  canSubmit ? "text-brand" : "text-neutral-300"
                }`}
              >
                Save
              </Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerClassName="px-4 py-4"
          keyboardShouldPersistTaps="handled"
        >
          <Text className="text-xs font-medium text-muted-foreground mb-1">
            Label (shown in the picker)
          </Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="e.g. Pool patio"
            maxLength={60}
            inputAccessoryViewID={
              Platform.OS === "ios" ? ACCESSORY_ID : undefined
            }
            placeholderTextColor="#9CA3AF"
            className="border border-border rounded-xl px-3 py-2.5 text-base text-foreground mb-4"
          />

          <Text className="text-xs font-medium text-muted-foreground mb-1">
            Target description (what the AI should edit)
          </Text>
          <TextInput
            value={target}
            onChangeText={setTarget}
            placeholder="e.g. the pool deck and surrounding patio surface"
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={3}
            maxLength={200}
            inputAccessoryViewID={
              Platform.OS === "ios" ? ACCESSORY_ID : undefined
            }
            className="border border-border rounded-xl px-3 py-2.5 text-base text-foreground mb-1 min-h-[72px]"
            style={{ textAlignVertical: "top" }}
          />
          <Text className="text-xs text-muted-foreground mb-4">
            {target.trim().length}/200 characters
          </Text>

          <Text className="text-xs font-medium text-muted-foreground mb-1">
            Preserve hints (what to leave alone)
          </Text>
          <TextInput
            value={preserve}
            onChangeText={setPreserve}
            placeholder="e.g. the house facade, roof, windows, doors, fences, and any vehicles"
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={4}
            maxLength={400}
            inputAccessoryViewID={
              Platform.OS === "ios" ? ACCESSORY_ID : undefined
            }
            className="border border-border rounded-xl px-3 py-2.5 text-base text-foreground mb-1 min-h-[96px]"
            style={{ textAlignVertical: "top" }}
          />
          <Text className="text-xs text-muted-foreground">
            {preserve.trim().length}/400 characters
          </Text>
        </ScrollView>

        {Platform.OS === "ios" ? (
          <InputAccessoryView nativeID={ACCESSORY_ID}>
            <View className="flex-row justify-end px-4 py-2 bg-muted border-t border-border">
              <Pressable onPress={() => Keyboard.dismiss()}>
                <Text className="text-base font-semibold text-brand">
                  Done
                </Text>
              </Pressable>
            </View>
          </InputAccessoryView>
        ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
