import { Image } from "expo-image";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";

import { CATEGORIES } from "@shared/categories";
import type { GenerationRecord } from "@shared/api-types";

type Props = {
  originalUrl: string | null;
  generations: GenerationRecord[];
  // null means viewing the original; string means viewing that generation
  viewingId: string | null;
  onSelect: (genId: string | null) => void;
  onDelete: (genId: string) => void;
};

function labelFor(g: GenerationRecord): string {
  if (g.custom_prompt_text) return "Custom prompt";
  if (g.option_id && g.category_id) {
    const cat = CATEGORIES.find((c) => c.id === g.category_id);
    const opt = cat?.options.find((o) => o.id === g.option_id);
    return opt?.label ?? g.option_id;
  }
  if (g.custom_option_id) return "Custom option";
  return "Edit";
}

export function GenerationStrip({
  originalUrl,
  generations,
  viewingId,
  onSelect,
  onDelete,
}: Props) {
  if (!originalUrl && generations.length === 0) return null;

  function confirmDelete(g: GenerationRecord) {
    Alert.alert("Delete generation?", `"${labelFor(g)}" will be removed.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => onDelete(g.id) },
    ]);
  }

  return (
    <View className="border-t border-border bg-background">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-3 py-2 gap-2"
      >
        {originalUrl ? (
          <Pressable
            onPress={() => onSelect(null)}
            className={`w-20 h-16 rounded-lg overflow-hidden border-2 ${
              viewingId === null ? "border-brand" : "border-transparent"
            }`}
          >
            <Image
              source={{ uri: originalUrl }}
              contentFit="cover"
              style={{ width: 76, height: 56 }}
              cachePolicy="memory-disk"
              recyclingKey={originalUrl}
            />
            <View className="absolute bottom-0 left-0 right-0 bg-black/55 py-0.5">
              <Text className="text-[10px] font-medium text-white text-center">
                Original
              </Text>
            </View>
          </Pressable>
        ) : null}

        {generations.map((g) => {
          const active = g.id === viewingId;
          return (
            <Pressable
              key={g.id}
              onPress={() => onSelect(g.id)}
              onLongPress={() => confirmDelete(g)}
              className={`w-20 h-16 rounded-lg overflow-hidden border-2 ${
                active ? "border-brand" : "border-transparent"
              }`}
            >
              <Image
                source={{ uri: g.outputUrl }}
                contentFit="cover"
                style={{ width: 76, height: 56 }}
                cachePolicy="memory-disk"
                recyclingKey={g.id}
              />
              <View className="absolute bottom-0 left-0 right-0 bg-black/55 py-0.5">
                <Text
                  className="text-[10px] font-medium text-white text-center"
                  numberOfLines={1}
                >
                  {labelFor(g)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
