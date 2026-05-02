"use client";

import { useCallback, useRef, useState } from "react";
import { ChevronDown, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/categories";
import type { CustomOption } from "@/lib/db/queries";

type Props = {
  categories: Category[];
  initialHiddenCategoryIds: string[];
  initialHiddenOptionKeys: string[]; // "categoryId:optionId"
  initialCustomOptions: CustomOption[];
};

type ModalState =
  | { open: false }
  | { open: true; mode: "create"; categoryId: string }
  | { open: true; mode: "edit"; categoryId: string; option: CustomOption };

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
}: Props) {
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(
    new Set(initialHiddenCategoryIds),
  );
  const [hiddenOptions, setHiddenOptions] = useState<Set<string>>(
    new Set(initialHiddenOptionKeys),
  );
  const [customOptions, setCustomOptions] = useState<CustomOption[]>(initialCustomOptions);
  const [modal, setModal] = useState<ModalState>({ open: false });
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function toggleExpand(catId: string) {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  }

  // ── Visibility toggles ──────────────────────────────────────────────────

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
    setDeletingId(id);
    const prev = customOptions;
    setCustomOptions((opts) => opts.filter((o) => o.id !== id));
    setConfirmDeleteId(null);
    try {
      const res = await fetch(`/api/custom-options/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Custom option deleted.");
    } catch {
      toast.error("Failed to delete — please try again.");
      setCustomOptions(prev);
    } finally {
      setDeletingId(id => id === id ? null : id);
    }
  }

  function handleModalSave(saved: CustomOption, mode: "create" | "edit") {
    setCustomOptions((prev) => {
      const idx = prev.findIndex((o) => o.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [...prev, saved];
    });
    setModal({ open: false });
    toast.success(mode === "create" ? "Custom option added!" : "Custom option updated.");
  }

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">
      <div className="mb-4">
        <h1 className="text-xl font-semibold tracking-tight">Categories</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Control what appears in the dashboard for your team.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {categories.map((cat) => {
          const catVisible = !hiddenCategories.has(cat.id);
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
              {/* ── Card header (always visible) ────────────────────── */}
              <div className="flex w-full items-center gap-3 px-4 py-3.5">
                {/* Left: tap to expand — does NOT wrap the Toggle to avoid button-in-button */}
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
                  {!catVisible && (
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Hidden
                    </span>
                  )}
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                      isExpanded && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>

                {/* Toggle — sibling of the expand button, NOT inside it */}
                <Toggle
                  checked={catVisible}
                  onChange={(v) => toggleCategory(cat.id, v)}
                  label={`${catVisible ? "Hide" : "Show"} ${cat.label} in dashboard`}
                />
              </div>

              {/* ── Expanded body ───────────────────────────────────── */}
              {isExpanded && (
                <div className={cn("border-t border-border px-4 py-3", !catVisible && "opacity-50")}>
                  {/* Built-in options */}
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
                          <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/reference/${cat.id}/${opt.id}`}
                              alt={opt.label}
                              className="size-full object-cover"
                              loading="lazy"
                            />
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

                  {/* Custom options */}
                  {catCustom.length > 0 && (
                    <>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Custom options
                      </p>
                      <ul className="mb-3 flex flex-col gap-2">
                        {catCustom.map((opt) => (
                          <li
                            key={opt.id}
                            className="flex items-center gap-3 rounded-xl border border-brand/20 bg-brand/5 p-2"
                          >
                            <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                              {opt.referenceImageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={opt.referenceImageUrl}
                                  alt={opt.label}
                                  className="size-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="size-full bg-muted" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{opt.label}</p>
                              {opt.description && (
                                <p className="truncate text-xs text-muted-foreground">
                                  {opt.description}
                                </p>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setModal({ open: true, mode: "edit", categoryId: cat.id, option: opt })}
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                                aria-label={`Edit ${opt.label}`}
                              >
                                <Pencil className="size-4" aria-hidden />
                              </button>
                              {confirmDeleteId === opt.id ? (
                                <div className="flex items-center gap-1">
                                  <span className="text-xs text-destructive">Delete?</span>
                                  <button
                                    type="button"
                                    disabled={deletingId === opt.id}
                                    onClick={() => deleteCustomOption(opt.id)}
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20"
                                  >
                                    {deletingId === opt.id ? <Loader2 className="size-3 animate-spin" /> : "Yes"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="inline-flex min-h-[36px] items-center rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(opt.id)}
                                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                  aria-label={`Delete ${opt.label}`}
                                >
                                  <Trash2 className="size-4" aria-hidden />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  {/* Add custom option */}
                  <button
                    type="button"
                    onClick={() => setModal({ open: true, mode: "create", categoryId: cat.id })}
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

      {/* Modal */}
      {modal.open && (
        <CustomOptionModal
          mode={modal.mode}
          categoryId={modal.categoryId}
          option={modal.mode === "edit" ? modal.option : undefined}
          onSave={(saved) => handleModalSave(saved, modal.mode)}
          onClose={() => setModal({ open: false })}
        />
      )}
      </div>
    </div>
  );
}

// ── Custom option modal ────────────────────────────────────────────────────

type ModalProps = {
  mode: "create" | "edit";
  categoryId: string;
  option?: CustomOption;
  onSave: (saved: CustomOption) => void;
  onClose: () => void;
};

function CustomOptionModal({ mode, categoryId, option, onSave, onClose }: ModalProps) {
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
      fd.append("categoryId", categoryId);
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
          {/* Image upload */}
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
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreviewUrl}
                  alt="Preview"
                  className="size-full object-cover rounded-xl"
                  style={{ maxHeight: 160 }}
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
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG or PNG, max 5 MB
            </p>
          </div>

          {/* Label */}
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

          {/* Description */}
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
