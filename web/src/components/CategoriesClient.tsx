"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { ChevronDown, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/categories";
import type { CustomOption, CustomCategory } from "@/lib/db/queries";
import HiddenCategoriesSidebar from "@/components/HiddenCategoriesSidebar";

type Props = {
  categories: Category[];
  initialHiddenCategoryIds: string[];
  initialHiddenOptionKeys: string[]; // "categoryId:optionId"
  initialCustomOptions: CustomOption[];
  initialCustomCategories: CustomCategory[];
};

type ParentRef =
  | { kind: "builtin"; id: string }
  | { kind: "custom"; id: string };

type OptionModalState =
  | { open: false }
  | { open: true; mode: "create"; parent: ParentRef }
  | { open: true; mode: "edit"; parent: ParentRef; option: CustomOption };

type CategoryModalState =
  | { open: false }
  | { open: true; mode: "create" }
  | { open: true; mode: "edit"; category: CustomCategory };

// Simple toggle switch — uses <div> so it can safely nest inside <button> elements
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <div
      role="switch"
      aria-checked={checked}
      aria-label={label}
      tabIndex={0}
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2",
        checked ? "bg-brand" : "bg-muted-foreground/40",
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </div>
  );
}

export default function CategoriesClient({
  categories,
  initialHiddenCategoryIds,
  initialHiddenOptionKeys,
  initialCustomOptions,
  initialCustomCategories,
}: Props) {
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(
    new Set(initialHiddenCategoryIds),
  );
  const [hiddenOptions, setHiddenOptions] = useState<Set<string>>(
    new Set(initialHiddenOptionKeys),
  );
  const [customOptions, setCustomOptions] = useState<CustomOption[]>(initialCustomOptions);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>(initialCustomCategories);
  const [optionModal, setOptionModal] = useState<OptionModalState>({ open: false });
  const [categoryModal, setCategoryModal] = useState<CategoryModalState>({ open: false });
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [confirmDeleteOptId, setConfirmDeleteOptId] = useState<string | null>(null);
  const [deletingOptId, setDeletingOptId] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);

  function toggleExpand(catId: string) {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  }

  // ── Built-in visibility toggles ─────────────────────────────────────────

  function toggleCategory(categoryId: string, show: boolean) {
    const hidden = !show;
    setHiddenCategories((prev) => {
      const next = new Set(prev);
      if (hidden) next.add(categoryId); else next.delete(categoryId);
      return next;
    });
    fetch("/api/visibility/category", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId, hidden }),
    }).catch(() => {
      toast.error("Failed to save — please try again.");
      setHiddenCategories((prev) => {
        const next = new Set(prev);
        if (hidden) next.delete(categoryId); else next.add(categoryId);
        return next;
      });
    });
  }

  function toggleCustomCategory(customCategoryId: string, show: boolean) {
    const hidden = !show;
    // Optimistic update of the local custom-category list.
    setCustomCategories((prev) =>
      prev.map((c) => (c.id === customCategoryId ? { ...c, isHidden: hidden } : c)),
    );
    fetch("/api/visibility/custom-category", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customCategoryId, hidden }),
    }).catch(() => {
      toast.error("Failed to save — please try again.");
      setCustomCategories((prev) =>
        prev.map((c) => (c.id === customCategoryId ? { ...c, isHidden: !hidden } : c)),
      );
    });
  }

  function toggleOption(categoryId: string, optionId: string, show: boolean) {
    const key = `${categoryId}:${optionId}`;
    const hidden = !show;
    setHiddenOptions((prev) => {
      const next = new Set(prev);
      if (hidden) next.add(key); else next.delete(key);
      return next;
    });
    fetch("/api/visibility/option", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId, optionId, hidden }),
    }).catch(() => {
      toast.error("Failed to save — please try again.");
      setHiddenOptions((prev) => {
        const next = new Set(prev);
        if (hidden) next.delete(key); else next.add(key);
        return next;
      });
    });
  }

  // ── Custom option CRUD ──────────────────────────────────────────────────

  async function deleteCustomOption(id: string) {
    setDeletingOptId(id);
    const prev = customOptions;
    setCustomOptions((opts) => opts.filter((o) => o.id !== id));
    setConfirmDeleteOptId(null);
    try {
      const res = await fetch(`/api/custom-options/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Custom option deleted.");
    } catch {
      toast.error("Failed to delete — please try again.");
      setCustomOptions(prev);
    } finally {
      setDeletingOptId(null);
    }
  }

  function handleOptionModalSave(saved: CustomOption, mode: "create" | "edit") {
    setCustomOptions((prev) => {
      const idx = prev.findIndex((o) => o.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [...prev, saved];
    });
    setOptionModal({ open: false });
    toast.success(mode === "create" ? "Custom option added!" : "Custom option updated.");
  }

  // ── Custom category CRUD ────────────────────────────────────────────────

  async function deleteCustomCategory(id: string) {
    setDeletingCatId(id);
    const prevCats = customCategories;
    const prevOpts = customOptions;
    setCustomCategories((cats) => cats.filter((c) => c.id !== id));
    setCustomOptions((opts) => opts.filter((o) => o.customCategoryId !== id));
    setConfirmDeleteCatId(null);
    try {
      const res = await fetch(`/api/custom-categories/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Custom category deleted.");
    } catch {
      toast.error("Failed to delete — please try again.");
      setCustomCategories(prevCats);
      setCustomOptions(prevOpts);
    } finally {
      setDeletingCatId(null);
    }
  }

  function handleCategoryModalSave(saved: CustomCategory, mode: "create" | "edit") {
    setCustomCategories((prev) => {
      const idx = prev.findIndex((c) => c.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [...prev, saved];
    });
    setCategoryModal({ open: false });
    toast.success(mode === "create" ? "Custom category added!" : "Custom category updated.");
  }

  // ── Render helpers ──────────────────────────────────────────────────────

  function renderCustomOptionRow(opt: CustomOption) {
    const parent: ParentRef = opt.customCategoryId
      ? { kind: "custom", id: opt.customCategoryId }
      : { kind: "builtin", id: opt.categoryId! };
    return (
      <li
        key={opt.id}
        className="flex items-center gap-3 rounded-xl border border-border bg-background p-2"
      >
        <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
          {opt.referenceImageUrl ? (
            <Image src={opt.referenceImageUrl} alt={opt.label} fill unoptimized className="object-cover" />
          ) : (
            <div className="size-full bg-muted" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{opt.label}</p>
          {opt.description && (
            <p className="truncate text-xs text-muted-foreground">{opt.description}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setOptionModal({ open: true, mode: "edit", parent, option: opt })}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`Edit ${opt.label}`}
          >
            <Pencil className="size-4" aria-hidden />
          </button>
          {confirmDeleteOptId === opt.id ? (
            <div className="flex items-center gap-1">
              <span className="text-xs text-destructive">Delete?</span>
              <button
                type="button"
                disabled={deletingOptId === opt.id}
                onClick={() => deleteCustomOption(opt.id)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20"
              >
                {deletingOptId === opt.id ? <Loader2 className="size-3 animate-spin" /> : "Yes"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOptId(null)}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteOptId(opt.id)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete ${opt.label}`}
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </li>
    );
  }

  const visibleCustomCategories = customCategories.filter((c) => !c.isHidden);
  const visibleBuiltins = categories.filter((c) => !hiddenCategories.has(c.id));

  return (
    <div className="flex flex-1 overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-3 pb-24 pt-4 sm:px-4 sm:py-6 md:px-6 md:py-8 lg:pb-8">
        <div className="mb-4">
          <h1 className="text-xl font-semibold tracking-tight">Categories</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control what appears in the dashboard for your team. Hide categories to remove them from the dashboard — they&apos;ll move to the panel on the right and you can bring them back any time.
          </p>
        </div>

        {/* ── Custom categories ─────────────────────────────────────── */}
        <section className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight">Your custom categories</h2>
            <button
              type="button"
              onClick={() => setCategoryModal({ open: true, mode: "create" })}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-brand hover:text-brand"
            >
              <Plus className="size-3.5" aria-hidden />
              Add custom category
            </button>
          </div>

          {visibleCustomCategories.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
              {customCategories.length === 0
                ? `None yet. Add a custom category to extend the dashboard beyond the ${categories.length} built-in categories.`
                : "All custom categories hidden. Restore them from the panel on the right."}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {visibleCustomCategories.map((cc) => {
                const myOpts = customOptions.filter((o) => o.customCategoryId === cc.id && o.isActive);
                const isExpanded = expandedCategories.has(cc.id);
                return (
                  <div key={cc.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                    <div className="flex w-full items-center gap-3 px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleExpand(cc.id)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{cc.label}</p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {cc.targetDescription}
                          </p>
                        </div>
                        <ChevronDown
                          className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                            isExpanded && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCustomCategory(cc.id, false)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Hide ${cc.label} from dashboard`}
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryModal({ open: true, mode: "edit", category: cc })}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Edit ${cc.label}`}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      {confirmDeleteCatId === cc.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingCatId === cc.id}
                            onClick={() => deleteCustomCategory(cc.id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20"
                          >
                            {deletingCatId === cc.id ? <Loader2 className="size-3 animate-spin" /> : "Delete"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatId(null)}
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(cc.id)}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete ${cc.label}`}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="border-t border-border bg-background/40 px-4 py-3">
                        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          What to preserve
                        </p>
                        <p className="mb-3 text-xs text-muted-foreground">{cc.preserveHints}</p>
                        {myOpts.length > 0 && (
                          <>
                            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                              Custom options
                            </p>
                            <ul className="mb-3 flex flex-col gap-2">
                              {myOpts.map(renderCustomOptionRow)}
                            </ul>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setOptionModal({ open: true, mode: "create", parent: { kind: "custom", id: cc.id } })}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm text-muted-foreground transition hover:border-brand hover:text-brand"
                        >
                          <Plus className="size-4" aria-hidden />
                          Add custom option
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Built-in categories ───────────────────────────────────── */}
        <h2 className="mb-2 text-sm font-semibold tracking-tight">Built-in categories</h2>
        {visibleBuiltins.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            All built-in categories hidden. Restore them from the panel on the right.
          </p>
        ) : (
        <div className="flex flex-col gap-3">
          {visibleBuiltins.map((cat) => {
            const catCustom = customOptions.filter((o) => o.categoryId === cat.id && o.isActive);
            const isExpanded = expandedCategories.has(cat.id);
            const hiddenOptCount = cat.options.filter((o) =>
              hiddenOptions.has(`${cat.id}:${o.id}`),
            ).length;

            return (
              <div
                key={cat.id}
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                <div className="flex w-full items-center gap-3 px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleExpand(cat.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{cat.label}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {cat.options.length + catCustom.length} options
                        {hiddenOptCount > 0 && ` · ${hiddenOptCount} hidden`}
                        {catCustom.length > 0 && ` · ${catCustom.length} custom`}
                      </p>
                    </div>
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                        isExpanded && "rotate-180",
                      )}
                      aria-hidden
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCategory(cat.id, false)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={`Hide ${cat.label} from dashboard`}
                  >
                    Hide
                  </button>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-4 py-3">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Built-in options
                    </p>
                    <ul className="mb-4 flex flex-col gap-2">
                      {cat.options.map((opt) => {
                        const key = `${cat.id}:${opt.id}`;
                        const optVisible = !hiddenOptions.has(key);
                        return (
                          <li
                            key={opt.id}
                            className="flex items-center gap-3 rounded-xl border border-border bg-background p-2"
                          >
                            <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                              <Image src={`/api/reference/${cat.id}/${opt.id}`} alt={opt.label} fill unoptimized className="object-cover" />
                            </div>
                            <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", !optVisible && "text-muted-foreground line-through")}>
                              {opt.label}
                            </span>
                            <Toggle
                              checked={optVisible}
                              onChange={(v) => toggleOption(cat.id, opt.id, v)}
                              label={`${optVisible ? "Hide" : "Show"} ${opt.label}`}
                            />
                          </li>
                        );
                      })}
                    </ul>

                    {catCustom.length > 0 && (
                      <>
                        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Custom options
                        </p>
                        <ul className="mb-3 flex flex-col gap-2">
                          {catCustom.map(renderCustomOptionRow)}
                        </ul>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setOptionModal({ open: true, mode: "create", parent: { kind: "builtin", id: cat.id } })}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm text-muted-foreground transition hover:border-brand hover:text-brand"
                    >
                      <Plus className="size-4" aria-hidden />
                      Add custom option
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}

        {optionModal.open && (
          <CustomOptionModal
            mode={optionModal.mode}
            parent={optionModal.parent}
            option={optionModal.mode === "edit" ? optionModal.option : undefined}
            onSave={(saved) => handleOptionModalSave(saved, optionModal.mode)}
            onClose={() => setOptionModal({ open: false })}
          />
        )}

        {categoryModal.open && (
          <CustomCategoryModal
            mode={categoryModal.mode}
            category={categoryModal.mode === "edit" ? categoryModal.category : undefined}
            onSave={(saved) => handleCategoryModalSave(saved, categoryModal.mode)}
            onClose={() => setCategoryModal({ open: false })}
          />
        )}
        </div>
      </div>

      <HiddenCategoriesSidebar
        hiddenBuiltinIds={hiddenCategories}
        hiddenCustomCategories={customCategories.filter((c) => c.isHidden)}
        onUnhideBuiltin={(id) => toggleCategory(id, true)}
        onUnhideCustom={(id) => toggleCustomCategory(id, true)}
      />
    </div>
  );
}

// ── Custom option modal ────────────────────────────────────────────────────

type OptionModalProps = {
  mode: "create" | "edit";
  parent: ParentRef;
  option?: CustomOption;
  onSave: (saved: CustomOption) => void;
  onClose: () => void;
};

function CustomOptionModal({ mode, parent, option, onSave, onClose }: OptionModalProps) {
  const [label, setLabel] = useState(option?.label ?? "");
  const [description, setDescription] = useState(option?.description ?? "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>(
    option?.referenceImageUrl ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback((file: File | null) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Image must be JPEG or PNG.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB.");
      return;
    }
    setError(null);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }, []);

  async function handleSave() {
    if (!label.trim()) {
      setError("Label is required.");
      return;
    }
    if (mode === "create" && !imageFile) {
      setError("Please select an image.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const fd = new FormData();
      if (parent.kind === "builtin") fd.append("categoryId", parent.id);
      else fd.append("customCategoryId", parent.id);
      fd.append("label", label.trim());
      fd.append("description", description.trim());
      if (imageFile) fd.append("image", imageFile);

      let res: Response;
      if (mode === "create") {
        res = await fetch("/api/custom-options", { method: "POST", body: fd });
      } else {
        res = await fetch(`/api/custom-options/${option!.id}`, { method: "PATCH", body: fd });
      }

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to save.");
      }

      const saved = await res.json() as CustomOption;
      onSave(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md overflow-hidden rounded-t-2xl border border-border bg-card shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <h2 className="text-sm font-semibold">
            {mode === "create" ? "Add custom option" : "Edit custom option"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto px-4 py-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">
              Reference image{mode === "create" ? " *" : ""}
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "relative flex w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted transition hover:border-brand",
                "min-h-[120px]",
              )}
            >
              {imagePreviewUrl ? (
                <Image
                  src={imagePreviewUrl}
                  alt="Preview"
                  width={480}
                  height={160}
                  unoptimized
                  className="w-full rounded-xl object-cover"
                />
              ) : (
                <span className="flex flex-col items-center gap-1 p-4 text-sm text-muted-foreground">
                  <Plus className="size-5" aria-hidden />
                  Click to select image
                </span>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-muted-foreground">JPEG or PNG, max 5 MB</p>
          </div>

          <div>
            <label htmlFor="opt-label" className="mb-1.5 block text-xs font-medium">
              Label *
            </label>
            <input
              id="opt-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Dark Wood Stain"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="opt-desc" className="mb-1.5 block text-xs font-medium">
              Description{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="opt-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. dark grey granulated shingles — helps guide the AI"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-4 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[44px] flex-1 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Custom category modal ───────────────────────────────────────────────────

type CategoryModalProps = {
  mode: "create" | "edit";
  category?: CustomCategory;
  onSave: (saved: CustomCategory) => void;
  onClose: () => void;
};

function CustomCategoryModal({ mode, category, onSave, onClose }: CategoryModalProps) {
  const [label, setLabel] = useState(category?.label ?? "");
  const [targetDescription, setTargetDescription] = useState(category?.targetDescription ?? "");
  const [preserveHints, setPreserveHints] = useState(category?.preserveHints ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!label.trim() || !targetDescription.trim() || !preserveHints.trim()) {
      setError("All fields are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = mode === "create"
        ? "/api/custom-categories"
        : `/api/custom-categories/${category!.id}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label.trim(),
          targetDescription: targetDescription.trim(),
          preserveHints: preserveHints.trim(),
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to save.");
      }
      const saved = await res.json() as CustomCategory;
      onSave(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md overflow-hidden rounded-t-2xl border border-border bg-card shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <h2 className="text-sm font-semibold">
            {mode === "create" ? "Add custom category" : "Edit custom category"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto px-4 py-4">
          <div>
            <label htmlFor="cc-label" className="mb-1.5 block text-xs font-medium">
              Label *
            </label>
            <input
              id="cc-label"
              type="text"
              value={label}
              maxLength={60}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Fence"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="cc-target" className="mb-1.5 block text-xs font-medium">
              What to edit *
            </label>
            <textarea
              id="cc-target"
              value={targetDescription}
              maxLength={200}
              onChange={(e) => setTargetDescription(e.target.value)}
              rows={2}
              placeholder="e.g. the perimeter fence around the front yard"
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Describe the subject of the edit. Used as &ldquo;Edit ONLY ___&rdquo; in the prompt.
            </p>
          </div>

          <div>
            <label htmlFor="cc-preserve" className="mb-1.5 block text-xs font-medium">
              What to preserve *
            </label>
            <textarea
              id="cc-preserve"
              value={preserveHints}
              maxLength={400}
              onChange={(e) => setPreserveHints(e.target.value)}
              rows={3}
              placeholder="e.g. the house, lawn, sky, neighbors, vehicles, walkways"
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              List anything visually similar that the AI should leave alone.
            </p>
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-4 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[44px] flex-1 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
