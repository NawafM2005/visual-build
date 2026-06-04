import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
// Switch is still used for per-option visibility inside expanded built-in cards.
import { SafeAreaView } from "react-native-safe-area-context";

import { AddCustomCategoryModal } from "@/components/AddCustomCategoryModal";
import { AddCustomOptionModal } from "@/components/AddCustomOptionModal";
import { HiddenCategoriesDrawer } from "@/components/HiddenCategoriesDrawer";
import {
  useCategoriesData,
  useDeleteCustomCategory,
  useDeleteCustomOption,
  useSetCategoryHidden,
  useSetCustomCategoryHidden,
  useSetOptionHidden,
  type CustomCategoryRow,
  type CustomOptionRow,
} from "@/lib/categoriesQuery";
import {
  CATEGORIES,
  builtinReferenceUrl,
  type CategoryId,
} from "@shared/categories";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL!;

type AddOptionPreset =
  | { kind: "builtin"; id: CategoryId }
  | { kind: "custom"; id: string }
  | null;

export default function CategoriesScreen() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useCategoriesData();
  const setCatHidden = useSetCategoryHidden();
  const setOptHidden = useSetOptionHidden();
  const setCustomCatHidden = useSetCustomCategoryHidden();
  const delCustomCat = useDeleteCustomCategory();
  const delCustomOpt = useDeleteCustomOption();

  const [addCatOpen, setAddCatOpen] = useState(false);
  const [addOptPreset, setAddOptPreset] = useState<AddOptionPreset>(null);
  const [addOptOpen, setAddOptOpen] = useState(false);
  const [hiddenDrawerOpen, setHiddenDrawerOpen] = useState(false);
  // Accordion: which category id is expanded
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openAddOption(preset: AddOptionPreset) {
    setAddOptPreset(preset);
    setAddOptOpen(true);
  }

  function confirmDeleteCustomCategory(c: CustomCategoryRow) {
    Alert.alert(
      "Delete category?",
      `"${c.label}" and all of its custom options will be permanently removed. Existing generations are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => delCustomCat.mutate(c.id),
        },
      ],
    );
  }

  function confirmDeleteCustomOption(o: CustomOptionRow) {
    Alert.alert(
      "Delete option?",
      `"${o.label}" will stop showing in the picker. Existing generations are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => delCustomOpt.mutate(o.id),
        },
      ],
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator color="#5558FF" />
      </SafeAreaView>
    );
  }
  if (isError || !data) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center px-6">
        <Text className="text-base text-foreground mb-3">
          Couldn&apos;t load categories.
        </Text>
        <Pressable
          onPress={() => refetch()}
          className="px-4 py-2 rounded-lg bg-brand active:opacity-90"
        >
          <Text className="text-brand-foreground font-semibold">Retry</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const hiddenTotal =
    data.hiddenCategoryIds.size +
    data.customCategories.filter((c) => c.isHidden).length;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center justify-between px-4 py-2 border-b border-border">
        <Pressable
          onPress={() => router.back()}
          className="px-2 py-1 -ml-2"
        >
          <Text className="text-base text-muted-foreground">‹ Back</Text>
        </Pressable>
        <Text className="text-lg font-bold text-foreground">Categories</Text>
        <View className="w-12" />
      </View>

      <ScrollView contentContainerClassName="px-4 py-4 pb-24 gap-3">
        {/* ── Built-in categories ── */}
        <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
          Built-in
        </Text>

        {CATEGORIES.filter((c) => !data.hiddenCategoryIds.has(c.id)).map((cat) => {
          const isExpanded = expanded.has(cat.id);
          const myCustomOpts = data.customOptions.filter(
            (o) => o.categoryId === cat.id,
          );
          const hiddenOptCount = cat.options.filter((o) =>
            data.hiddenOptionKeys.has(`${cat.id}::${o.id}`),
          ).length;
          // Use the first option's reference image as the category thumbnail.
          const thumb = builtinReferenceUrl(API_BASE, cat.id, cat.options[0].id);

          return (
            <View
              key={cat.id}
              className="rounded-2xl border border-border bg-card overflow-hidden"
            >
              <Pressable
                onPress={() => toggle(cat.id)}
                className="flex-row items-center gap-3 px-3 py-3 active:bg-muted"
              >
                <View className="size-10 rounded-lg overflow-hidden bg-muted">
                  <Image
                    source={{ uri: thumb }}
                    contentFit="cover"
                    style={{ width: 40, height: 40 }}
                    transition={120}
                    cachePolicy="memory-disk"
                    recyclingKey={`cat:${cat.id}`}
                  />
                </View>
                <View className="flex-1">
                  <Text
                    className="text-sm font-semibold text-foreground"
                    numberOfLines={1}
                  >
                    {cat.label}
                  </Text>
                  <Text className="text-xs text-muted-foreground mt-0.5">
                    {cat.options.length + myCustomOpts.length} options
                    {hiddenOptCount > 0 ? ` · ${hiddenOptCount} hidden` : ""}
                    {myCustomOpts.length > 0 ? ` · ${myCustomOpts.length} custom` : ""}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    setCatHidden.mutate({ categoryId: cat.id, hidden: true })
                  }
                  className="px-2.5 py-1 rounded-md border border-border bg-background active:bg-muted"
                >
                  <Text className="text-[11px] font-medium text-muted-foreground">
                    Hide
                  </Text>
                </Pressable>
                <Text className="text-xs text-muted-foreground ml-1">
                  {isExpanded ? "▴" : "▾"}
                </Text>
              </Pressable>

              {isExpanded ? (
                <View className="border-t border-border px-3 py-3">
                  {cat.options.map((opt) => {
                    const key = `${cat.id}::${opt.id}`;
                    const hidden = data.hiddenOptionKeys.has(key);
                    const optThumb = builtinReferenceUrl(
                      API_BASE,
                      cat.id,
                      opt.id,
                    );
                    return (
                      <View
                        key={opt.id}
                        className="flex-row items-center gap-3 py-2"
                      >
                        <View className="size-10 rounded-lg overflow-hidden bg-muted">
                          <Image
                            source={{ uri: optThumb }}
                            contentFit="cover"
                            style={{ width: 40, height: 40 }}
                            transition={120}
                            cachePolicy="memory-disk"
                            recyclingKey={`opt:${cat.id}:${opt.id}`}
                          />
                        </View>
                        <Text
                          className="flex-1 text-sm text-foreground"
                          numberOfLines={2}
                        >
                          {opt.label}
                        </Text>
                        <Switch
                          value={!hidden}
                          trackColor={{ true: "#5558FF" }}
                          onValueChange={(showing) => {
                            setOptHidden.mutate({
                              categoryId: cat.id,
                              optionId: opt.id,
                              hidden: !showing,
                            });
                          }}
                        />
                      </View>
                    );
                  })}

                  {myCustomOpts.length > 0 ? (
                    <>
                      <Text className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mt-3 mb-1">
                        Your custom options
                      </Text>
                      {myCustomOpts.map((o) => (
                        <View
                          key={o.id}
                          className="flex-row items-center justify-between py-2"
                        >
                          <Text
                            className="flex-1 text-sm text-foreground pr-3"
                            numberOfLines={1}
                          >
                            {o.label}
                          </Text>
                          <Pressable
                            onPress={() => confirmDeleteCustomOption(o)}
                            hitSlop={6}
                            className="px-2 py-1"
                          >
                            <Text className="text-xs font-medium text-red-600">
                              Delete
                            </Text>
                          </Pressable>
                        </View>
                      ))}
                    </>
                  ) : null}

                  <Pressable
                    onPress={() =>
                      openAddOption({ kind: "builtin", id: cat.id })
                    }
                    className="mt-3 py-2.5 rounded-lg border border-dashed border-border items-center active:opacity-70"
                  >
                    <Text className="text-xs font-medium text-muted-foreground">
                      + Custom option
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })}

        {/* ── Custom categories ── */}
        <View className="flex-row items-center justify-between mt-4 mb-1">
          <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Your custom categories
          </Text>
          <Pressable
            onPress={() => setAddCatOpen(true)}
            className="px-3 py-1.5 rounded-md bg-brand active:opacity-90"
          >
            <Text className="text-xs font-semibold text-brand-foreground">
              + Add
            </Text>
          </Pressable>
        </View>

        {data.customCategories.length === 0 ? (
          <View className="rounded-xl border border-dashed border-border bg-card p-4 items-center">
            <Text className="text-sm text-muted-foreground text-center">
              None yet. Custom categories let you target surfaces we don&apos;t
              ship built-in — pool decks, fences, walkways, etc.
            </Text>
          </View>
        ) : (
          data.customCategories
            .filter((c) => !c.isHidden)
            .map((c) => {
            const isExpanded = expanded.has(c.id);
            const opts = data.customOptions.filter(
              (o) => o.customCategoryId === c.id,
            );
            return (
              <View
                key={c.id}
                className="rounded-2xl border border-brand/30 bg-brand/[0.04] overflow-hidden"
              >
                <Pressable
                  onPress={() => toggle(c.id)}
                  className="flex-row items-center gap-2 px-3 py-3 active:bg-muted"
                >
                  <View className="flex-1">
                    <Text
                      className="text-sm font-semibold text-foreground"
                      numberOfLines={1}
                    >
                      {c.label}
                    </Text>
                    <Text
                      className="text-xs text-muted-foreground mt-0.5"
                      numberOfLines={1}
                    >
                      {c.targetDescription}
                    </Text>
                  </View>
                  <View className="bg-brand/15 px-2 py-0.5 rounded-full">
                    <Text className="text-[10px] font-semibold text-brand">
                      Custom
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      setCustomCatHidden.mutate({
                        customCategoryId: c.id,
                        hidden: true,
                      })
                    }
                    className="px-2.5 py-1 rounded-md border border-border bg-background active:bg-muted"
                  >
                    <Text className="text-[11px] font-medium text-muted-foreground">
                      Hide
                    </Text>
                  </Pressable>
                  <Text className="text-xs text-muted-foreground">
                    {isExpanded ? "▴" : "▾"}
                  </Text>
                </Pressable>

                {isExpanded ? (
                  <View className="border-t border-brand/20 px-3 py-3">
                    <Text className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                      What to preserve
                    </Text>
                    <Text className="text-xs text-muted-foreground mb-3">
                      {c.preserveHints}
                    </Text>

                    {opts.length > 0 ? (
                      <>
                        <Text className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                          Options
                        </Text>
                        {opts.map((o) => (
                          <View
                            key={o.id}
                            className="flex-row items-center justify-between py-2"
                          >
                            <Text
                              className="flex-1 text-sm text-foreground pr-3"
                              numberOfLines={1}
                            >
                              {o.label}
                            </Text>
                            <Pressable
                              onPress={() => confirmDeleteCustomOption(o)}
                              hitSlop={6}
                              className="px-2 py-1"
                            >
                              <Text className="text-xs font-medium text-red-600">
                                Delete
                              </Text>
                            </Pressable>
                          </View>
                        ))}
                      </>
                    ) : null}

                    <View className="flex-row gap-2 mt-3">
                      <Pressable
                        onPress={() =>
                          openAddOption({ kind: "custom", id: c.id })
                        }
                        className="flex-1 py-2.5 rounded-lg border border-dashed border-border items-center active:opacity-70"
                      >
                        <Text className="text-xs font-medium text-muted-foreground">
                          + Custom option
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => confirmDeleteCustomCategory(c)}
                        className="px-3 py-2.5 rounded-lg active:opacity-60"
                      >
                        <Text className="text-xs font-medium text-red-600">
                          Delete category
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <AddCustomCategoryModal
        visible={addCatOpen}
        onClose={() => setAddCatOpen(false)}
      />
      <AddCustomOptionModal
        visible={addOptOpen}
        onClose={() => setAddOptOpen(false)}
        presetParent={addOptPreset ?? undefined}
        customCategories={data.customCategories}
      />

      {/* Floating Hidden(N) pill + bottom-sheet drawer. Surfaces only the
          items currently hidden so the main list stays focused. */}
      {hiddenTotal > 0 ? (
        <Pressable
          onPress={() => setHiddenDrawerOpen(true)}
          className="absolute bottom-5 right-5 px-4 py-2.5 rounded-full bg-card border border-border shadow-lg active:opacity-90 flex-row items-center gap-2"
          accessibilityLabel={`Hidden categories (${hiddenTotal})`}
        >
          <Text className="text-sm font-semibold text-foreground">Hidden</Text>
          <View className="bg-brand px-1.5 rounded-full min-w-[20px] items-center">
            <Text className="text-[11px] font-bold text-brand-foreground tabular-nums">
              {hiddenTotal}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <HiddenCategoriesDrawer
        visible={hiddenDrawerOpen}
        hiddenBuiltinIds={data.hiddenCategoryIds}
        hiddenCustomCategories={data.customCategories.filter((c) => c.isHidden)}
        onClose={() => setHiddenDrawerOpen(false)}
        onShowBuiltin={(id) =>
          setCatHidden.mutate({ categoryId: id, hidden: false })
        }
        onShowCustom={(id) =>
          setCustomCatHidden.mutate({ customCategoryId: id, hidden: false })
        }
      />
    </SafeAreaView>
  );
}
