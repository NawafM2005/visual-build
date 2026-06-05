import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  Alert,
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

// iOS InputAccessoryView nativeID. Tagging the TextInput with the same id
// makes iOS render this view as a toolbar pinned above the keyboard.
const ACCESSORY_ID = "custom-prompt-done";

export type CustomPromptState = {
  text: string;
  refAsset: { uri: string; mimeType: string; fileName: string } | null;
};

type Props = {
  value: CustomPromptState;
  onChange: (next: CustomPromptState) => void;
  disabled?: boolean;
};

// Freeform-prompt mode. Maps 1:1 to web's CustomPromptPanel: text input
// (8–600 chars) + optional reference image. Submits via /api/generate with
// the customPromptText field set (and customRefImage if provided).
export function CustomPromptPanel({ value, onChange, disabled }: Props) {
  const [focused, setFocused] = useState(false);

  async function pickReference() {
    const { status } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need access to your photo library to attach a reference image.",
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      exif: false,
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      onChange({
        ...value,
        refAsset: {
          uri: asset.uri,
          mimeType: asset.mimeType ?? "image/jpeg",
          fileName: asset.fileName ?? "reference.jpg",
        },
      });
    }
  }

  function clearReference() {
    onChange({ ...value, refAsset: null });
  }

  const len = value.text.trim().length;
  const valid = len >= 8 && len <= 600;

  return (
    <View
      className="border-t border-border bg-background px-3 pt-3 pb-3"
      style={{ minHeight: 220 }}
    >
      <View className="flex-row items-center justify-between mb-1">
        <Text className="text-xs font-medium text-neutral-600">
          Describe the material or finish
        </Text>
        {focused ? (
          <Pressable onPress={() => Keyboard.dismiss()}>
            <Text className="text-xs font-semibold text-blue-600 px-2 py-0.5">
              Done
            </Text>
          </Pressable>
        ) : null}
      </View>
      <TextInput
        value={value.text}
        onChangeText={(t) => onChange({ ...value, text: t })}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputAccessoryViewID={Platform.OS === "ios" ? ACCESSORY_ID : undefined}
        placeholder="e.g. matte black metal roof with subtle texture and slate-grey trim"
        placeholderTextColor="#9CA3AF"
        multiline
        numberOfLines={3}
        editable={!disabled}
        maxLength={600}
        className="border border-border rounded-xl px-3 py-2 text-sm min-h-[72px]"
        style={{ textAlignVertical: "top", maxHeight: 140 }}
      />

      {Platform.OS === "ios" ? (
        <InputAccessoryView nativeID={ACCESSORY_ID}>
          <View className="flex-row justify-end items-center px-4 py-2 bg-neutral-100 border-t border-neutral-300">
            <Pressable onPress={() => Keyboard.dismiss()}>
              <Text className="text-base font-semibold text-blue-600">
                Done
              </Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
      <View className="flex-row items-center justify-between mt-1 mb-2">
        <Text
          className={`text-xs ${
            len === 0 ? "text-neutral-400" : valid ? "text-neutral-500" : "text-red-600"
          }`}
        >
          {len === 0 ? "8–600 characters" : `${len} characters`}
        </Text>
        {value.refAsset ? (
          <Pressable onPress={clearReference} disabled={disabled}>
            <Text className="text-xs text-neutral-600 underline">
              Remove reference
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={pickReference}
            disabled={disabled}
            className="px-2 py-1 rounded-md bg-neutral-100 active:bg-neutral-200"
          >
            <Text className="text-xs font-medium text-neutral-700">
              + Add reference image
            </Text>
          </Pressable>
        )}
      </View>

      {value.refAsset ? (
        <View className="flex-row items-center gap-2 mt-1">
          <View className="w-12 h-12 rounded-lg overflow-hidden bg-neutral-100">
            <Image
              source={{ uri: value.refAsset.uri }}
              contentFit="cover"
              style={{ width: 48, height: 48 }}
            />
          </View>
          <Text className="text-xs text-neutral-500 flex-1" numberOfLines={2}>
            Reference attached — Gemini will use this as the visual target.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
