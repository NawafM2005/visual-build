import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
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

import { useCreateCustomOption, type CustomCategoryRow } from "@/lib/categoriesQuery";
import { CATEGORIES, type CategoryId } from "@shared/categories";

const ACCESSORY_ID = "custom-opt-form";

type ParentKind = { kind: "builtin"; id: CategoryId } | { kind: "custom"; id: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  // Optional preselected parent. If omitted, user picks from a list.
  presetParent?: ParentKind;
  customCategories: CustomCategoryRow[];
};

export function AddCustomOptionModal({
  visible,
  onClose,
  presetParent,
  customCategories,
}: Props) {
  const [parent, setParent] = useState<ParentKind | null>(presetParent ?? null);
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [refAsset, setRefAsset] = useState<{
    uri: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  const create = useCreateCustomOption();

  useEffect(() => {
    if (visible) {
      setParent(presetParent ?? null);
      setLabel("");
      setDescription("");
      setRefAsset(null);
    }
  }, [visible, presetParent]);

  async function pickReference() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need access to your photo library for the reference image.",
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      exif: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setRefAsset({
        uri: a.uri,
        mimeType: a.mimeType ?? "image/jpeg",
        fileName: a.fileName ?? "reference.jpg",
      });
    }
  }

  const canSubmit =
    parent != null &&
    label.trim().length > 0 &&
    refAsset != null &&
    !create.isPending;

  async function onSubmit() {
    if (!canSubmit || !parent || !refAsset) return;
    try {
      const form = new FormData();
      form.append("image", {
        uri: refAsset.uri,
        name: refAsset.fileName,
        type: refAsset.mimeType,
      } as unknown as Blob);
      form.append("label", label.trim());
      if (description.trim()) {
        form.append("description", description.trim());
      }
      if (parent.kind === "builtin") {
        form.append("categoryId", parent.id);
      } else {
        form.append("customCategoryId", parent.id);
      }
      await create.mutateAsync(form);
      onClose();
    } catch (err) {
      const e = err as { error?: string };
      Alert.alert("Failed", e.error ?? "Could not create custom option.");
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
            New custom option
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
          contentContainerClassName="px-4 py-4 pb-12"
          keyboardShouldPersistTaps="handled"
        >
          {!presetParent ? (
            <>
              <Text className="text-xs font-medium text-muted-foreground mb-2">
                Parent category
              </Text>
              <View className="flex-row flex-wrap gap-2 mb-4">
                {CATEGORIES.map((c) => {
                  const active =
                    parent?.kind === "builtin" && parent.id === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setParent({ kind: "builtin", id: c.id })}
                      className={`px-3 py-1.5 rounded-full border ${
                        active
                          ? "bg-brand border-brand"
                          : "bg-white border-neutral-300"
                      }`}
                    >
                      <Text
                        className={`text-sm ${
                          active ? "text-brand-foreground" : "text-neutral-700"
                        }`}
                      >
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
                {customCategories.map((c) => {
                  const active =
                    parent?.kind === "custom" && parent.id === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setParent({ kind: "custom", id: c.id })}
                      className={`px-3 py-1.5 rounded-full border ${
                        active
                          ? "bg-brand border-brand"
                          : "bg-white border-neutral-300"
                      }`}
                    >
                      <Text
                        className={`text-sm ${
                          active ? "text-brand-foreground" : "text-neutral-700"
                        }`}
                      >
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text className="text-xs font-medium text-muted-foreground mb-1">
            Label
          </Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="e.g. Slate teal asphalt"
            placeholderTextColor="#9CA3AF"
            maxLength={80}
            inputAccessoryViewID={
              Platform.OS === "ios" ? ACCESSORY_ID : undefined
            }
            className="border border-border rounded-xl px-3 py-2.5 text-base text-foreground mb-4"
          />

          <Text className="text-xs font-medium text-muted-foreground mb-1">
            Description (optional, helps the AI)
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="e.g. dimensional teal shingles, matte finish, light shadow lines"
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={3}
            maxLength={400}
            inputAccessoryViewID={
              Platform.OS === "ios" ? ACCESSORY_ID : undefined
            }
            className="border border-border rounded-xl px-3 py-2.5 text-base text-foreground mb-4 min-h-[72px]"
            style={{ textAlignVertical: "top" }}
          />

          <Text className="text-xs font-medium text-muted-foreground mb-2">
            Reference image (required)
          </Text>
          {refAsset ? (
            <View className="flex-row items-center gap-3 mb-2">
              <View className="w-20 h-20 rounded-xl overflow-hidden bg-neutral-100">
                <Image
                  source={{ uri: refAsset.uri }}
                  contentFit="cover"
                  style={{ width: 80, height: 80 }}
                />
              </View>
              <Pressable
                onPress={pickReference}
                className="px-3 py-2 rounded-lg bg-neutral-100 active:bg-neutral-200"
              >
                <Text className="text-sm font-medium text-neutral-700">
                  Replace
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setRefAsset(null)}
                className="px-3 py-2 rounded-lg bg-neutral-100 active:bg-neutral-200"
              >
                <Text className="text-sm font-medium text-neutral-700">
                  Remove
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={pickReference}
              className="border-2 border-dashed border-neutral-300 rounded-xl py-6 items-center justify-center active:bg-neutral-50"
            >
              <Text className="text-sm font-medium text-neutral-700">
                Tap to choose reference photo
              </Text>
              <Text className="text-xs text-neutral-400 mt-0.5">
                JPEG or PNG, under 5 MB
              </Text>
            </Pressable>
          )}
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
