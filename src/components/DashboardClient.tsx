"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCcw,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardConfigurator, { CUSTOM_PROMPT_CATEGORY_ID } from "@/components/DashboardConfigurator";
import CustomPromptPanel from "@/components/CustomPromptPanel";
import DownloadMenu, { type DownloadMode } from "@/components/DownloadMenu";
import GenerateButton from "@/components/GenerateButton";
import HouseViewer from "@/components/HouseViewer";
import ImageUploader from "@/components/ImageUploader";
import { CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { buildBeforeAfterPdf } from "@/lib/pdf/before-after";

function FadingThumb({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      {!loaded && <div className="absolute inset-0 animate-pulse bg-muted" />}
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        onLoad={() => setLoaded(true)}
        className={cn("object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0", className)}
      />
    </>
  );
}
import type {
  ProjectRecord,
  GenerationRecord,
  CustomOption,
  CustomCategory,
} from "@/lib/db/queries";

const GENERATE_TIMEOUT_MS = 60_000;
const EXPECTED_GENERATION_MS = 25_000;

type ApiResponse = {
  projectId: string;
  projectName: string;
  generationId: string;
  isNewProject: boolean;
  originalUrl: string;
  outputUrl: string;
};

type ShareState = { generationId: string; shareId: string };

type Props = {
  initialProjects: ProjectRecord[];
  initialProjectId: string | null;
  initialOriginalUrl: string | null;
  initialGenerations: GenerationRecord[];
  hiddenCategoryIds: string[];
  hiddenOptionKeys: string[];
  customOptions: CustomOption[];
  customCategories: CustomCategory[];
};

function friendlyError(status: number, raw: string): string {
  if (status === 0) return "Network problem. Check your connection and try again.";
  if (status === 402) return raw;
  if (status >= 500) return "We couldn't generate this — try a different photo or angle.";
  return raw || "Generation failed. Please try again.";
}

function categoryLabel(
  categoryId: string | null,
  customCategoryId: string | null,
  customCategories: CustomCategory[],
) {
  if (customCategoryId) {
    return customCategories.find((c) => c.id === customCategoryId)?.label ?? "Custom";
  }
  if (!categoryId) return "";
  return CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

function optionLabel(
  categoryId: string | null,
  optionId: string | null,
  customOptionId: string | null,
  customPromptText: string | null,
  customOptions: CustomOption[],
) {
  if (customPromptText) return "Custom prompt";
  if (customOptionId) {
    return customOptions.find((co) => co.id === customOptionId)?.label ?? customOptionId;
  }
  if (!optionId) return "";
  if (!categoryId) return optionId;
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  return cat?.options.find((o) => o.id === optionId)?.label ?? optionId;
}

function buildShareMap(gens: GenerationRecord[]): Map<string, ShareState> {
  const map = new Map<string, ShareState>();
  for (const g of gens) {
    if (g.shareId) {
      map.set(g.id, { generationId: g.id, shareId: g.shareId });
    }
  }
  return map;
}

function getShareUrl(shareId: string) {
  return `${window.location.origin}/s/${shareId}`;
}

function copyToClipboard(text: string, onSuccess: () => void) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
  } else {
    fallbackCopy(text, onSuccess);
  }
}

function fallbackCopy(text: string, onSuccess: () => void) {
  const el = document.createElement("textarea");
  el.value = text;
  el.style.cssText = "position:fixed;opacity:0;pointer-events:none";
  document.body.appendChild(el);
  el.focus();
  el.select();
  try { if (document.execCommand("copy")) onSuccess(); } catch {}
  document.body.removeChild(el);
}

export default function DashboardClient({
  initialProjects,
  initialProjectId,
  initialOriginalUrl,
  initialGenerations,
  hiddenCategoryIds,
  hiddenOptionKeys,
  customOptions,
  customCategories,
}: Props) {
  // ── Project state ──────────────────────────────────────────────────────
  const [projects, setProjects] = useState<ProjectRecord[]>(initialProjects);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(initialProjectId);
  const [currentOriginalUrl, setCurrentOriginalUrl] = useState<string | null>(initialOriginalUrl);
  const [currentOriginalFile, setCurrentOriginalFile] = useState<File | null>(null);

  // ── Generation history ─────────────────────────────────────────────────
  const [generations, setGenerations] = useState<GenerationRecord[]>(initialGenerations);
  const [viewingGenerationId, setViewingGenerationId] = useState<string | null>(
    initialGenerations[0]?.id ?? null,
  );

  // ── Configurator ───────────────────────────────────────────────────────
  const visibleCategories = CATEGORIES.filter((c) => !hiddenCategoryIds.includes(c.id));
  const defaultCategory: string = visibleCategories[0]?.id ?? customCategories[0]?.id ?? "roof";
  const [selectedCategory, setSelectedCategory] = useState<string>(defaultCategory);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const isCustomPromptMode = selectedCategory === CUSTOM_PROMPT_CATEGORY_ID;
  const selectedCustomCategory = isCustomPromptMode
    ? null
    : (customCategories.find((c) => c.id === selectedCategory) ?? null);

  // ── Custom prompt mode ─────────────────────────────────────────────────
  const [customPromptText, setCustomPromptText] = useState("");
  const [customPromptImage, setCustomPromptImage] = useState<File | null>(null);

  // ── Generation ─────────────────────────────────────────────────────────
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // ── Projects panel ─────────────────────────────────────────────────────
  const [showProjects, setShowProjects] = useState(false);
  const [loadingProjectId, setLoadingProjectId] = useState<string | null>(null);

  // ── Image overlay ──────────────────────────────────────────────────────
  const [overlayImage, setOverlayImage] = useState<{ url: string; label: string } | null>(null);

  // ── Share ──────────────────────────────────────────────────────────────
  const [shareMap, setShareMap] = useState<Map<string, ShareState>>(() =>
    buildShareMap(initialGenerations),
  );
  const [isSharing, setIsSharing] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  // ── Blob URL cleanup ───────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
    };
  }, [currentOriginalUrl]);

  // ── Elapsed timer ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!isGenerating) { setElapsed(0); return; }
    const start = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(id);
  }, [isGenerating]);

  // ── Keyboard ───────────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setShowProjects(false); setOverlayImage(null); setConfirmRevokeId(null); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── Derived ────────────────────────────────────────────────────────────
  const viewingGeneration = generations.find((g) => g.id === viewingGenerationId) ?? null;
  const generatedUrl = viewingGeneration?.outputUrl ?? null;
  const customPromptReady = !isCustomPromptMode || customPromptText.trim().length >= 8;
  const optionReady = isCustomPromptMode || !!selectedOption;
  const canGenerate =
    (!!currentOriginalFile || !!currentProjectId) &&
    optionReady &&
    customPromptReady &&
    !isGenerating;
  const progressPct = Math.min(95, (elapsed * 1000 / EXPECTED_GENERATION_MS) * 100);
  const currentProject = projects.find((p) => p.id === currentProjectId) ?? null;
  const activeShare = viewingGenerationId ? shareMap.get(viewingGenerationId) : null;

  // ── Handlers ───────────────────────────────────────────────────────────
  function handleFile(file: File) {
    if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
    setCurrentOriginalFile(file);
    setCurrentOriginalUrl(URL.createObjectURL(file));
    setCurrentProjectId(null);
    setGenerations([]);
    setViewingGenerationId(null);
    setSelectedOption(null);
    setCustomPromptText("");
    setCustomPromptImage(null);
    setError(null);
  }

  function startNewProject() {
    if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
    setCurrentProjectId(null);
    setCurrentOriginalUrl(null);
    setCurrentOriginalFile(null);
    setGenerations([]);
    setViewingGenerationId(null);
    setSelectedOption(null);
    setCustomPromptText("");
    setCustomPromptImage(null);
    setError(null);
    setShowProjects(false);
    setShareMap(new Map());
  }

  async function switchToProject(project: ProjectRecord) {
    if (project.id === currentProjectId) { setShowProjects(false); return; }
    setLoadingProjectId(project.id);
    setCurrentProjectId(project.id);
    setCurrentOriginalUrl(project.originalUrl);
    setCurrentOriginalFile(null);
    setGenerations([]);
    setViewingGenerationId(null);
    setError(null);
    setShowProjects(false);
    try {
      const res = await fetch(`/api/projects/${project.id}/generations`);
      if (res.ok) {
        const data: GenerationRecord[] = await res.json();
        setGenerations(data);
        setViewingGenerationId(data[0]?.id ?? null);
        setShareMap(buildShareMap(data));
      }
    } finally {
      setLoadingProjectId(null);
    }
  }

  async function handleGenerate() {
    if (!canGenerate) return;
    setIsGenerating(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);

    try {
      const fd = new FormData();
      if (currentProjectId) fd.append("projectId", currentProjectId);
      else if (currentOriginalFile) fd.append("image", currentOriginalFile);

      const isCustomOpt = customOptions.some((co) => co.id === selectedOption);

      if (isCustomPromptMode) {
        // Freeform mode: no category, just the user's text (+ optional ref image).
        fd.append("customPromptText", customPromptText.trim());
        if (customPromptImage) fd.append("customRefImage", customPromptImage);
      } else if (selectedCustomCategory) {
        fd.append("customCategoryId", selectedCustomCategory.id);
        if (isCustomOpt) fd.append("customOptionId", selectedOption!);
        else fd.append("optionId", selectedOption!);
      } else {
        fd.append("categoryId", selectedCategory);
        if (isCustomOpt) fd.append("customOptionId", selectedOption!);
        else fd.append("optionId", selectedOption!);
      }

      const res = await fetch("/api/generate", { method: "POST", body: fd, signal: controller.signal });

      if (!res.ok) {
        let serverMsg = "";
        try { const j = await res.json(); if (j?.error) serverMsg = j.error; } catch {}
        throw new Error(friendlyError(res.status, serverMsg));
      }

      const data: ApiResponse = await res.json();

      if (data.isNewProject) {
        if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
        setCurrentProjectId(data.projectId);
        setCurrentOriginalUrl(data.originalUrl);
        setCurrentOriginalFile(null);
        setProjects((prev) => [
          { id: data.projectId, name: data.projectName, originalUrl: data.originalUrl, generationCount: 1, created_at: new Date().toISOString() },
          ...prev.slice(0, 9),
        ]);
      } else {
        setProjects((prev) =>
          prev.map((p) => p.id === data.projectId ? { ...p, generationCount: p.generationCount + 1 } : p),
        );
      }

      const newGen: GenerationRecord = {
        id: data.generationId,
        category_id: isCustomPromptMode || selectedCustomCategory ? null : selectedCategory,
        custom_category_id:
          !isCustomPromptMode && selectedCustomCategory ? selectedCustomCategory.id : null,
        option_id: isCustomPromptMode || isCustomOpt ? null : selectedOption,
        custom_option_id: !isCustomPromptMode && isCustomOpt ? selectedOption : null,
        custom_prompt_text: isCustomPromptMode ? customPromptText.trim() : null,
        outputUrl: data.outputUrl,
        created_at: new Date().toISOString(),
        shareId: null,
        shareViewCount: null,
      };
      setGenerations((prev) => [newGen, ...prev]);
      setViewingGenerationId(data.generationId);
      toast.success("Generation complete!");
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "Generation took too long (over 60 seconds). Try a smaller photo."
          : err instanceof TypeError
          ? friendlyError(0, "")
          : err instanceof Error ? err.message : "Generation failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      clearTimeout(timeoutId);
      abortRef.current = null;
      setIsGenerating(false);
    }
  }

  function triggerBlobDownload(blob: Blob, filename: string) {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function downloadFilename(ext: "jpg" | "pdf") {
    const cat = isCustomPromptMode
      ? "custom"
      : selectedCustomCategory
      ? selectedCustomCategory.label
      : selectedCategory;
    const opt = isCustomPromptMode ? "prompt" : selectedOption ?? "result";
    return `house-${cat}-${opt}.${ext}`.replace(/\s+/g, "-").toLowerCase();
  }

  async function handleDownload(mode: DownloadMode) {
    if (!generatedUrl) return;
    if (mode === "image") {
      try {
        const res = await fetch(generatedUrl);
        const blob = await res.blob();
        triggerBlobDownload(blob, downloadFilename("jpg"));
      } catch {
        window.open(generatedUrl, "_blank");
      }
      return;
    }

    // PDF mode — needs both images.
    if (!currentOriginalUrl) {
      toast.error("Original photo is unavailable. Try refreshing the page.");
      return;
    }
    try {
      const viewing = generations.find((g) => g.id === viewingGenerationId) ?? null;
      const optLbl = viewing
        ? optionLabel(
            viewing.category_id,
            viewing.option_id,
            viewing.custom_option_id,
            viewing.custom_prompt_text,
            customOptions,
          )
        : "Generated";
      const catLbl = viewing
        ? categoryLabel(viewing.category_id, viewing.custom_category_id, customCategories)
        : (selectedCustomCategory?.label ?? selectedCategory);
      const blob = await buildBeforeAfterPdf({
        originalUrl: currentOriginalUrl,
        generatedUrl,
        categoryLabel: catLbl,
        optionLabel: optLbl,
        projectName: currentProject?.name ?? "Project",
      });
      triggerBlobDownload(blob, downloadFilename("pdf"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to build PDF.";
      toast.error(msg);
    }
  }

  async function handleShare() {
    if (!viewingGenerationId || isSharing) return;
    setIsSharing(true);
    try {
      const res = await fetch("/api/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generationId: viewingGenerationId }),
      });
      if (!res.ok) { toast.error("Failed to create share link."); return; }
      const { shareId } = await res.json();
      setShareMap((prev) => {
        const next = new Map(prev);
        next.set(viewingGenerationId, { generationId: viewingGenerationId, shareId });
        return next;
      });
      toast.success("Share link created!");
    } catch {
      toast.error("Failed to create share link.");
    } finally {
      setIsSharing(false);
    }
  }

  async function handleRevoke(shareId: string, generationId: string) {
    setIsRevoking(true);
    try {
      await fetch(`/api/shares/${shareId}`, { method: "DELETE" });
      setShareMap((prev) => {
        const next = new Map(prev);
        next.delete(generationId);
        return next;
      });
      setConfirmRevokeId(null);
      toast.success("Share link revoked.");
    } catch {
      toast.error("Failed to revoke share link.");
    } finally {
      setIsRevoking(false);
    }
  }

  function handleCopyLink(shareId: string) {
    copyToClipboard(getShareUrl(shareId), () => toast.success("Link copied to clipboard!"));
  }

  // ── Share actions — rendered in both desktop bar and mobile strip ───────
  function renderShareActions(size: "sm" | "md") {
    const btnCls =
      size === "md"
        ? "inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted"
        : "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-muted";
    const iconCls = size === "md" ? "size-4" : "size-3.5";

    if (!generatedUrl) return null;

    return (
      <>
        <DownloadMenu size={size} onDownload={handleDownload} />

        {activeShare ? (
          <>
            <button
              type="button"
              onClick={() => handleCopyLink(activeShare.shareId)}
              className={btnCls}
            >
              <Copy className={iconCls} aria-hidden />
              Copy link
            </button>
            {size === "md" && (
              <a
                href={getShareUrl(activeShare.shareId)}
                target="_blank"
                rel="noopener noreferrer"
                className={btnCls}
              >
                <Share2 className={iconCls} aria-hidden />
                View share
              </a>
            )}
            {confirmRevokeId === viewingGenerationId ? (
              <div className="flex items-center gap-1">
                <span className={cn("text-destructive", size === "sm" ? "text-xs" : "text-sm")}>
                  Revoke?
                </span>
                <button
                  type="button"
                  disabled={isRevoking}
                  onClick={() => handleRevoke(activeShare.shareId, viewingGenerationId!)}
                  className={cn(btnCls, "border-destructive/30 text-destructive hover:bg-destructive/10 gap-1")}
                >
                  {isRevoking ? <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden /> : <Check className={iconCls} aria-hidden />}
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRevokeId(null)}
                  className={btnCls}
                >
                  <X className={iconCls} aria-hidden />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRevokeId(viewingGenerationId)}
                className={cn(btnCls, "text-destructive hover:bg-destructive/10")}
              >
                <Trash2 className={iconCls} aria-hidden />
                {size === "md" ? "Revoke" : ""}
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={handleShare}
            disabled={isSharing}
            className={cn(btnCls, "disabled:opacity-50")}
          >
            {isSharing ? <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden /> : <Share2 className={iconCls} aria-hidden />}
            Share
          </button>
        )}
      </>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-1 min-h-0 flex-col bg-background lg:flex-row">

      {/* ── Image panel ─────────────────────────────────────────────────── */}
      <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:basis-[65%]">

        {/* Project bar */}
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2 lg:px-5">
          <button
            type="button"
            onClick={() => setShowProjects((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <FolderOpen className="size-3.5" aria-hidden />
            {projects.length > 0 ? "Projects" : "No projects yet"}
          </button>
          <span className="flex-1 truncate text-center text-xs font-medium text-foreground">
            {currentProject?.name ?? (currentOriginalFile ? "New project" : "")}
          </span>
          <button
            type="button"
            onClick={startNewProject}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Plus className="size-3.5" aria-hidden />
            New
          </button>
        </div>

        {/* Main viewer */}
        <div className="relative min-h-0 flex-1 p-3 lg:p-4">
          {currentOriginalUrl ? (
            <HouseViewer
              originalUrl={currentOriginalUrl}
              generatedUrl={generatedUrl}
              onClickBefore={() =>
                setOverlayImage({ url: currentOriginalUrl, label: generatedUrl ? "Before" : "Photo" })
              }
              onClickAfter={
                generatedUrl ? () => setOverlayImage({ url: generatedUrl, label: "After" }) : undefined
              }
            />
          ) : (
            <ImageUploader onFile={handleFile} />
          )}

          {/* Generating overlay */}
          {isGenerating && (
            <div className="absolute inset-3 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl bg-background/85 backdrop-blur-sm lg:inset-4">
              <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
              <div className="flex flex-col items-center gap-1 text-center">
                <p className="text-sm font-semibold">
                  Generating…{" "}
                  <span className="tabular-nums text-muted-foreground">{elapsed}s</span>
                </p>
                <p className="text-xs text-muted-foreground">Usually ready in 20–30 seconds.</p>
              </div>
              <div className="h-1 w-48 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-brand transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Projects panel overlay */}
          {showProjects && (
            <>
              <div
                className="absolute inset-0 z-20 bg-background/60 backdrop-blur-sm"
                onClick={() => setShowProjects(false)}
              />
              <div className="absolute inset-y-0 left-0 z-30 flex w-72 flex-col overflow-hidden rounded-r-2xl border-r border-border bg-card shadow-xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <h2 className="text-sm font-semibold">Recent projects</h2>
                  <button
                    type="button"
                    onClick={() => setShowProjects(false)}
                    className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                    aria-label="Close"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={startNewProject}
                  className="flex items-center gap-2.5 border-b border-border px-4 py-3 text-left text-sm font-medium text-brand transition hover:bg-muted/50"
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  New project
                </button>
                <div className="flex-1 overflow-y-auto">
                  {projects.length === 0 && (
                    <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                      No saved projects yet.
                    </p>
                  )}
                  {projects.map((project) => {
                    const isActive = project.id === currentProjectId;
                    const isLoading = loadingProjectId === project.id;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => switchToProject(project)}
                        className={cn(
                          "flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-muted/50",
                          isActive && "bg-muted/60",
                        )}
                      >
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                          {project.originalUrl && <FadingThumb src={project.originalUrl} alt="" />}
                          {isLoading && (
                            <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                              <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={cn("truncate text-sm font-medium", isActive && "text-brand")}>
                            {project.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {project.generationCount}{" "}
                            {project.generationCount === 1 ? "generation" : "generations"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Generation history strip */}
        {generations.length > 0 && (
          <div className="shrink-0 border-t border-border">
            <div className="flex gap-2 overflow-x-auto px-4 py-2 lg:px-5 lg:py-2.5">
              {generations.map((gen) => {
                const isViewing = gen.id === viewingGenerationId;
                return (
                  <button
                    key={gen.id}
                    type="button"
                    onClick={() => setViewingGenerationId(gen.id)}
                    title={`${categoryLabel(gen.category_id, gen.custom_category_id, customCategories)} · ${optionLabel(gen.category_id, gen.option_id, gen.custom_option_id, gen.custom_prompt_text, customOptions)}`}
                    className={cn(
                      "group relative shrink-0 overflow-hidden rounded-lg border-2 transition",
                      isViewing ? "border-brand" : "border-transparent hover:border-border",
                    )}
                    style={{ width: 72, height: 54 }}
                  >
                    {gen.outputUrl && (
                      <FadingThumb src={gen.outputUrl} alt={`${categoryLabel(gen.category_id, gen.custom_category_id, customCategories)} variant`} />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1 pb-0.5">
                      <p className="truncate text-[9px] font-medium leading-tight text-white">
                        {categoryLabel(gen.category_id, gen.custom_category_id, customCategories)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Desktop action bar */}
        {currentOriginalUrl && (
          <div className="hidden shrink-0 flex-wrap items-center gap-2 border-t border-border px-4 py-2 md:flex lg:px-5">
            {renderShareActions("md")}
            <label className="ml-auto inline-flex min-h-[40px] cursor-pointer items-center gap-2 px-2 text-sm text-muted-foreground hover:text-foreground">
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = "";
                }}
              />
              <RefreshCcw className="size-4" aria-hidden />
              Different photo
            </label>
          </div>
        )}

        {currentOriginalUrl && generatedUrl && (
          <p className="hidden shrink-0 pb-1 text-center text-xs text-muted-foreground md:block">
            Visualization only. Actual results may vary.
          </p>
        )}
      </section>

      {/* ── Configurator panel ───────────────────────────────────────────── */}
      <aside className="flex shrink-0 flex-col border-t border-border bg-card lg:min-h-0 lg:min-w-0 lg:flex-1 lg:basis-[35%] lg:border-l lg:border-t-0">
        <div className="hidden shrink-0 flex-col gap-1 border-b border-border lg:flex lg:px-6 lg:py-5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Customize
          </p>
          <h2 className="text-lg font-semibold tracking-tight">Pick a category, then a material</h2>
        </div>

        <div className="flex shrink-0 flex-col px-4 pt-2 lg:min-h-0 lg:min-w-0 lg:flex-1 lg:px-6 lg:pt-5">
          <DashboardConfigurator
            selectedCategory={selectedCategory}
            onCategoryChange={(id) => {
              setSelectedCategory(id);
              setSelectedOption(null);
              if (id !== CUSTOM_PROMPT_CATEGORY_ID) {
                setCustomPromptText("");
                setCustomPromptImage(null);
              }
            }}
            selectedOption={selectedOption}
            onOptionChange={setSelectedOption}
            hiddenCategoryIds={hiddenCategoryIds}
            hiddenOptionKeys={hiddenOptionKeys}
            customOptions={customOptions}
            customCategories={customCategories}
            freeformSlot={
              <CustomPromptPanel
                text={customPromptText}
                onTextChange={setCustomPromptText}
                image={customPromptImage}
                onImageChange={setCustomPromptImage}
                className="h-full"
              />
            }
          />
        </div>

        <div className="flex shrink-0 flex-col gap-1.5 border-t border-border bg-card px-4 py-1.5 lg:gap-2 lg:px-6 lg:py-4">
          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <GenerateButton
            onClick={handleGenerate}
            disabled={!canGenerate}
            isGenerating={isGenerating}
            className="py-2 text-sm lg:py-3 lg:text-base"
          />
          {!currentOriginalUrl && !currentOriginalFile && (
            <p className="text-center text-xs text-muted-foreground">Upload a photo to begin.</p>
          )}

          {/* Mobile action strip */}
          {currentOriginalUrl && (
            <div className="flex flex-wrap items-center gap-1.5 md:hidden">
              {renderShareActions("sm")}
              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-muted">
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                    e.target.value = "";
                  }}
                />
                <RefreshCcw className="size-3.5" aria-hidden />
                New photo
              </label>
            </div>
          )}
        </div>
      </aside>

      {/* ── Fullscreen image overlay ─────────────────────────────────────── */}
      {overlayImage && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">{overlayImage.label}</p>
            <button
              type="button"
              onClick={() => setOverlayImage(null)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOverlayImage(null)}
            className="relative min-h-0 flex-1 p-4 w-full cursor-zoom-out"
            aria-label="Close fullscreen"
          >
            <Image src={overlayImage.url} alt={overlayImage.label} fill unoptimized className="object-contain" />
          </button>
        </div>
      )}
    </div>
  );
}
