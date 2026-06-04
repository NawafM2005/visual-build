import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Alert } from "react-native";

import { apiFetch, type ApiError } from "./api";
import { supabase } from "./supabase";

// Per-business visibility + custom-category + custom-option state.
// Read directly via supabase (RLS scopes everything to the user's business);
// mutate via API routes so server-side validation runs.

export type CustomCategoryRow = {
  id: string;
  label: string;
  targetDescription: string;
  preserveHints: string;
  isHidden: boolean;
};

export type CustomOptionRow = {
  id: string;
  categoryId: string | null;
  customCategoryId: string | null;
  label: string;
  description: string | null;
  // 1h-signed URL to the reference image (returned by GET /api/custom-options).
  referenceImageUrl: string;
};

// Shape returned by GET /api/custom-options on the web server (mirrors
// web's CustomOption type in src/lib/db/queries.ts).
type ApiCustomOption = {
  id: string;
  categoryId: string | null;
  customCategoryId: string | null;
  label: string;
  description: string | null;
  referenceImagePath: string;
  referenceImageUrl: string;
  isActive: boolean;
  created_at: string;
};

export type CategoriesData = {
  hiddenCategoryIds: Set<string>;
  hiddenOptionKeys: Set<string>;
  customCategories: CustomCategoryRow[];
  customOptions: CustomOptionRow[];
};

export const CATEGORIES_QK = ["categories-data"] as const;

function showError(prefix: string, err: unknown) {
  const e = err as ApiError | { message?: string } | undefined;
  const msg =
    (e as ApiError)?.error ??
    (e as { message?: string })?.message ??
    "Try again in a moment.";
  Alert.alert(prefix, msg);
}

async function fetchCategoriesData(): Promise<CategoriesData> {
  // Hidden-state + custom_categories still come from direct supabase reads
  // (RLS-scoped). Custom_options now goes through the API so we get signed
  // URLs for the reference thumbnails.
  const [hiddenCats, hiddenOpts, customCats, customOpts] = await Promise.all([
    supabase.from("hidden_categories").select("category_id"),
    supabase.from("hidden_options").select("category_id, option_id"),
    // SELECT * so the screen still loads if the `is_hidden` column hasn't
    // been added yet (mapping defaults isHidden to false in that case).
    supabase
      .from("custom_categories")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
    apiFetch<ApiCustomOption[]>("/api/custom-options"),
  ]);

  if (hiddenCats.error) throw hiddenCats.error;
  if (hiddenOpts.error) throw hiddenOpts.error;
  if (customCats.error) throw customCats.error;

  return {
    hiddenCategoryIds: new Set(
      (hiddenCats.data ?? []).map((r) => r.category_id as string),
    ),
    hiddenOptionKeys: new Set(
      (hiddenOpts.data ?? []).map(
        (r) => `${r.category_id as string}::${r.option_id as string}`,
      ),
    ),
    customCategories: (customCats.data ?? []).map((r) => ({
      id: r.id as string,
      label: r.label as string,
      targetDescription: r.target_description as string,
      preserveHints: r.preserve_hints as string,
      isHidden: ((r as { is_hidden?: boolean }).is_hidden ?? false),
    })),
    customOptions: (customOpts ?? []).map((r) => ({
      id: r.id,
      categoryId: r.categoryId,
      customCategoryId: r.customCategoryId,
      label: r.label,
      description: r.description,
      referenceImageUrl: r.referenceImageUrl,
    })),
  };
}

export function useCategoriesData() {
  return useQuery({ queryKey: CATEGORIES_QK, queryFn: fetchCategoriesData });
}

// Subscribe to postgres_changes on the four category-related tables. Any
// insert/update/delete a teammate makes invalidates the shared cache, so the
// active screen refetches and reflects the change within ~1 s. RLS scopes
// delivery to the user's business — no client-side filter needed.
//
// Mount this once at the authed-group layout so the channel lives for the
// duration of the session.
export function useCategoriesRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel("categories-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "hidden_categories" },
        () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "hidden_options" },
        () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "custom_categories" },
        () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "custom_options" },
        () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);
}

// Optimistic toggle: flips the switch in the cache immediately, rolls back
// on server error. Eliminates the "switch snaps back" feel during refetch.
export function useSetCategoryHidden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { categoryId: string; hidden: boolean }) =>
      apiFetch<{ ok: true }>("/api/visibility/category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
      }),
    onMutate: async (args) => {
      await qc.cancelQueries({ queryKey: CATEGORIES_QK });
      const previous = qc.getQueryData<CategoriesData>(CATEGORIES_QK);
      if (previous) {
        const next = new Set(previous.hiddenCategoryIds);
        if (args.hidden) next.add(args.categoryId);
        else next.delete(args.categoryId);
        qc.setQueryData<CategoriesData>(CATEGORIES_QK, {
          ...previous,
          hiddenCategoryIds: next,
        });
      }
      return { previous };
    },
    onError: (err, _args, ctx) => {
      if (ctx?.previous) qc.setQueryData(CATEGORIES_QK, ctx.previous);
      showError("Couldn't update category", err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
  });
}

export function useSetOptionHidden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      categoryId: string;
      optionId: string;
      hidden: boolean;
    }) =>
      apiFetch<{ ok: true }>("/api/visibility/option", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
      }),
    onMutate: async (args) => {
      await qc.cancelQueries({ queryKey: CATEGORIES_QK });
      const previous = qc.getQueryData<CategoriesData>(CATEGORIES_QK);
      const key = `${args.categoryId}::${args.optionId}`;
      if (previous) {
        const next = new Set(previous.hiddenOptionKeys);
        if (args.hidden) next.add(key);
        else next.delete(key);
        qc.setQueryData<CategoriesData>(CATEGORIES_QK, {
          ...previous,
          hiddenOptionKeys: next,
        });
      }
      return { previous };
    },
    onError: (err, _args, ctx) => {
      if (ctx?.previous) qc.setQueryData(CATEGORIES_QK, ctx.previous);
      showError("Couldn't update option", err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
  });
}

// Optimistic hide-toggle for custom categories. Mirrors useSetCategoryHidden.
export function useSetCustomCategoryHidden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { customCategoryId: string; hidden: boolean }) =>
      apiFetch<{ ok: true }>("/api/visibility/custom-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
      }),
    onMutate: async (args) => {
      await qc.cancelQueries({ queryKey: CATEGORIES_QK });
      const previous = qc.getQueryData<CategoriesData>(CATEGORIES_QK);
      if (previous) {
        qc.setQueryData<CategoriesData>(CATEGORIES_QK, {
          ...previous,
          customCategories: previous.customCategories.map((c) =>
            c.id === args.customCategoryId ? { ...c, isHidden: args.hidden } : c,
          ),
        });
      }
      return { previous };
    },
    onError: (err, _args, ctx) => {
      if (ctx?.previous) qc.setQueryData(CATEGORIES_QK, ctx.previous);
      showError("Couldn't update custom category", err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
  });
}

export function useCreateCustomCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      label: string;
      targetDescription: string;
      preserveHints: string;
    }) =>
      apiFetch<CustomCategoryRow>("/api/custom-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
    onError: (err) => showError("Couldn't create category", err),
  });
}

export function useDeleteCustomCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: true } | null>(`/api/custom-categories/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
    onError: (err) => showError("Couldn't delete category", err),
  });
}

export function useDeleteCustomOption() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: true } | null>(`/api/custom-options/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
    onError: (err) => showError("Couldn't delete option", err),
  });
}

export function useCreateCustomOption() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) =>
      apiFetch<{ id: string }>("/api/custom-options", {
        method: "POST",
        body: form,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORIES_QK }),
    onError: (err) => showError("Couldn't create option", err),
  });
}
