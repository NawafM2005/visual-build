import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, Text, View } from "react-native";

import type { CustomCategoryRow, CustomOptionRow } from "@/lib/categoriesQuery";
import {
  CATEGORIES,
  builtinReferenceUrl,
  type CategoryId,
} from "@shared/categories";

type Props = {
  apiBase: string;
  // Either a built-in CategoryId OR null when a custom category is selected.
  selectedCategoryId: CategoryId | null;
  // When set, indicates a custom category is active (mutually exclusive with
  // selectedCategoryId being set).
  selectedCustomCategoryId?: string | null;
  selectedOptionId: string | null;
  onSelectCategory: (id: CategoryId) => void;
  onSelectCustomCategory?: (id: string) => void;
  onSelectOption: (id: string) => void;
  disabled?: boolean;
  // Visibility filters (authed only).
  hiddenCategoryIds?: ReadonlySet<string>;
  hiddenOptionKeys?: ReadonlySet<string>;
  // Custom categories + options to render as pills after the built-ins.
  // When undefined (e.g. /try), no custom pills appear.
  customCategories?: CustomCategoryRow[];
  customOptions?: CustomOptionRow[];
};

// Two-tier picker. Top row = horizontal pills (Roof / Driveway / … + custom).
// Bottom row = horizontal scroll of options for the active category, each with
// a reference-image thumbnail (built-ins) or label-only tile (customs).
export function CategoryPicker({
  apiBase,
  selectedCategoryId,
  selectedCustomCategoryId,
  selectedOptionId,
  onSelectCategory,
  onSelectCustomCategory,
  onSelectOption,
  disabled,
  hiddenCategoryIds,
  hiddenOptionKeys,
  customCategories,
  customOptions,
}: Props) {
  const visibleCategories = hiddenCategoryIds
    ? CATEGORIES.filter((c) => !hiddenCategoryIds.has(c.id))
    : CATEGORIES;
  const visibleCustomCategories = (customCategories ?? []).filter(
    (c) => !c.isHidden,
  );

  // Resolve the active built-in category (if any).
  const activeBuiltin = selectedCategoryId
    ? visibleCategories.find((c) => c.id === selectedCategoryId) ?? null
    : null;
  const activeCustom = selectedCustomCategoryId
    ? visibleCustomCategories.find((c) => c.id === selectedCustomCategoryId) ??
      null
    : null;

  // Default to first available built-in if nothing's selected yet.
  const fallbackBuiltin =
    !activeBuiltin && !activeCustom
      ? visibleCategories[0] ?? CATEGORIES[0]
      : null;
  const activeCategoryRef = activeBuiltin ?? fallbackBuiltin;

  // Options grid contents depend on what's active.
  const builtinOptions = activeCategoryRef
    ? hiddenOptionKeys
      ? activeCategoryRef.options.filter(
          (o) => !hiddenOptionKeys.has(`${activeCategoryRef.id}::${o.id}`),
        )
      : activeCategoryRef.options
    : [];
  const matchingCustomOptions = activeCustom
    ? (customOptions ?? []).filter((o) => o.customCategoryId === activeCustom.id)
    : activeCategoryRef
    ? (customOptions ?? []).filter((o) => o.categoryId === activeCategoryRef.id)
    : [];

  return (
    <View
      className="border-t border-border bg-background"
      style={{ minHeight: 220 }}
    >
      {/* ── Category pills (built-ins + custom) ── */}
      <View className="relative">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="px-3 py-3 gap-2"
        >
          {visibleCategories.map((cat) => {
            const active = cat.id === selectedCategoryId && !selectedCustomCategoryId;
            return (
              <Pressable
                key={cat.id}
                onPress={() => !disabled && onSelectCategory(cat.id)}
                disabled={disabled}
                className={`px-3 py-1.5 rounded-full items-center justify-center ${
                  active ? "bg-brand" : "bg-muted"
                }`}
              >
                <Text
                  className={`text-xs font-medium text-center ${
                    active ? "text-brand-foreground" : "text-foreground"
                  }`}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
          {visibleCustomCategories.map((c) => {
            const active = c.id === selectedCustomCategoryId;
            return (
              <Pressable
                key={c.id}
                onPress={() =>
                  !disabled && onSelectCustomCategory?.(c.id)
                }
                disabled={disabled || !onSelectCustomCategory}
                className={`px-3 py-1.5 rounded-full items-center justify-center flex-row gap-1 ${
                  active ? "bg-brand" : "bg-brand/10"
                }`}
              >
                <Text
                  className={`text-xs font-medium text-center ${
                    active ? "text-brand-foreground" : "text-brand"
                  }`}
                >
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,1)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 24 }}
          pointerEvents="none"
        />
      </View>

      {/* ── Options grid for the active category ── */}
      <View className="relative">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="px-3 pb-3 gap-2.5"
        >
          {/* Built-in options with thumbnails */}
          {!activeCustom && activeCategoryRef
            ? builtinOptions.map((opt) => {
                const active = opt.id === selectedOptionId;
                const thumb = builtinReferenceUrl(
                  apiBase,
                  activeCategoryRef.id,
                  opt.id,
                );
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => !disabled && onSelectOption(opt.id)}
                    disabled={disabled}
                    style={{ width: 96, overflow: "hidden" }}
                    className={`rounded-xl border-2 ${
                      active ? "border-brand" : "border-transparent"
                    }`}
                  >
                    <View
                      style={{ width: 96, height: 96, overflow: "hidden" }}
                      className="rounded-lg bg-muted"
                    >
                      <Image
                        source={{ uri: thumb }}
                        contentFit="cover"
                        style={{ width: 96, height: 96 }}
                        transition={120}
                        cachePolicy="memory-disk"
                        recyclingKey={`${activeCategoryRef.id}:${opt.id}`}
                      />
                    </View>
                    <View
                      style={{ width: 96, height: 32, overflow: "hidden" }}
                      className="mt-1.5 items-center justify-center"
                    >
                      <Text
                        numberOfLines={2}
                        ellipsizeMode="tail"
                        className={`text-[11px] text-center ${
                          active ? "text-brand font-semibold" : "text-foreground"
                        }`}
                        style={{ lineHeight: 14, width: 96 }}
                      >
                        {opt.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            : null}

          {/* Custom options — render the real reference thumbnail (signed URL
              from GET /api/custom-options). Falls back to a brand-tinted
              "Custom" placeholder if the URL is missing. */}
          {matchingCustomOptions.map((opt) => {
            const active = opt.id === selectedOptionId;
            return (
              <Pressable
                key={opt.id}
                onPress={() => !disabled && onSelectOption(opt.id)}
                disabled={disabled}
                style={{ width: 96, overflow: "hidden" }}
                className={`rounded-xl border-2 ${
                  active ? "border-brand" : "border-transparent"
                }`}
              >
                <View
                  style={{ width: 96, height: 96, overflow: "hidden" }}
                  className="rounded-lg bg-brand/10 items-center justify-center"
                >
                  {opt.referenceImageUrl ? (
                    <Image
                      source={{ uri: opt.referenceImageUrl }}
                      contentFit="cover"
                      style={{ width: 96, height: 96 }}
                      transition={120}
                      cachePolicy="memory-disk"
                      recyclingKey={`custom:${opt.id}`}
                    />
                  ) : (
                    <Text
                      className="text-[10px] font-semibold text-brand text-center uppercase tracking-wider px-2"
                      numberOfLines={3}
                    >
                      Custom
                    </Text>
                  )}
                  <View className="absolute top-1 right-1 bg-brand/90 px-1.5 rounded">
                    <Text className="text-[9px] font-semibold text-brand-foreground uppercase">
                      Custom
                    </Text>
                  </View>
                </View>
                <View
                  style={{ width: 96, height: 32, overflow: "hidden" }}
                  className="mt-1.5 items-center justify-center"
                >
                  <Text
                    numberOfLines={2}
                    ellipsizeMode="tail"
                    className={`text-[11px] text-center ${
                      active ? "text-brand font-semibold" : "text-foreground"
                    }`}
                    style={{ lineHeight: 14, width: 96 }}
                  >
                    {opt.label}
                  </Text>
                </View>
              </Pressable>
            );
          })}

          {/* Empty state when a custom category has no options yet */}
          {activeCustom && matchingCustomOptions.length === 0 ? (
            <View
              style={{ width: 200, height: 128 }}
              className="rounded-xl border border-dashed border-border items-center justify-center px-4"
            >
              <Text className="text-xs text-muted-foreground text-center">
                No options yet. Add some in Categories → {activeCustom.label}.
              </Text>
            </View>
          ) : null}
        </ScrollView>
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,1)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 28 }}
          pointerEvents="none"
        />
      </View>
    </View>
  );
}
