import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CATEGORIES } from "@shared/categories";
import type { CustomCategoryRow } from "@/lib/categoriesQuery";

type Props = {
  visible: boolean;
  hiddenBuiltinIds: ReadonlySet<string>;
  hiddenCustomCategories: CustomCategoryRow[];
  onClose: () => void;
  onShowBuiltin: (id: string) => void;
  onShowCustom: (id: string) => void;
};

// Bottom-sheet drawer that lists everything the business has currently
// hidden — mirrors web's HiddenCategoriesSidebar. The categories screen
// filters hidden items out of the main list so this drawer is the only
// place to bring them back.
export function HiddenCategoriesDrawer({
  visible,
  hiddenBuiltinIds,
  hiddenCustomCategories,
  onClose,
  onShowBuiltin,
  onShowCustom,
}: Props) {
  const hiddenBuiltins = CATEGORIES.filter((c) => hiddenBuiltinIds.has(c.id));
  const total = hiddenBuiltins.length + hiddenCustomCategories.length;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable className="flex-1 bg-black/60" onPress={onClose}>
        <View className="mt-auto">
          <Pressable onPress={(e) => e.stopPropagation()}>
            <SafeAreaView
              edges={["bottom"]}
              className="bg-card rounded-t-2xl"
            >
              <View className="self-center w-10 h-1 rounded-full bg-border mt-3 mb-3" />
              <View className="flex-row items-center justify-between px-4 pb-3 border-b border-border">
                <Text className="text-base font-semibold text-foreground">
                  Hidden ({total})
                </Text>
                <Pressable onPress={onClose} hitSlop={12} className="px-2 py-1">
                  <Text className="text-base text-muted-foreground">Done</Text>
                </Pressable>
              </View>

              <ScrollView
                style={{ maxHeight: 420 }}
                contentContainerClassName="px-4 py-3 gap-2"
              >
                {total === 0 ? (
                  <Text className="text-sm text-muted-foreground text-center py-6">
                    Nothing hidden yet. Hide a category from the list to park
                    it here.
                  </Text>
                ) : (
                  <>
                    {hiddenBuiltins.map((c) => (
                      <View
                        key={`b-${c.id}`}
                        className="flex-row items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
                      >
                        <Text
                          className="flex-1 text-sm font-medium text-foreground"
                          numberOfLines={1}
                        >
                          {c.label}
                        </Text>
                        <Pressable
                          onPress={() => onShowBuiltin(c.id)}
                          className="px-3 py-1.5 rounded-md bg-brand active:opacity-90"
                        >
                          <Text className="text-xs font-semibold text-brand-foreground">
                            Show
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                    {hiddenCustomCategories.map((c) => (
                      <View
                        key={`c-${c.id}`}
                        className="flex-row items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/[0.04] px-3 py-2.5"
                      >
                        <View className="flex-1">
                          <Text
                            className="text-sm font-medium text-foreground"
                            numberOfLines={1}
                          >
                            {c.label}
                          </Text>
                          <Text className="text-[10px] uppercase tracking-wider text-brand font-semibold mt-0.5">
                            Custom
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => onShowCustom(c.id)}
                          className="px-3 py-1.5 rounded-md bg-brand active:opacity-90"
                        >
                          <Text className="text-xs font-semibold text-brand-foreground">
                            Show
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                  </>
                )}
              </ScrollView>
            </SafeAreaView>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}
