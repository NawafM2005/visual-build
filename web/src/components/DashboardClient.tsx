"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  Calculator,
  Check,
  Copy,
  FolderOpen,
  ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RefreshCcw,
  Share2,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import type { CleanedProject } from "@/components/AddressLookup";
import { toast } from "sonner";
import CleanupModal, { type CleanupPhase } from "@/components/CleanupModal";
import EnhanceModal, { type EnhancePhase } from "@/components/EnhanceModal";
import EstimateModal from "@/components/EstimateModal";
import ConfirmDialog from "@/components/ConfirmDialog";
import DashboardConfigurator, { CUSTOM_PROMPT_CATEGORY_ID } from "@/components/DashboardConfigurator";
import CustomPromptPanel from "@/components/CustomPromptPanel";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { useIsTouchDevice } from "@/lib/use-is-touch";
import DownloadMenu, { type DownloadMode, type DownloadOptions } from "@/components/DownloadMenu";
import type { EstimateResponse } from "@/components/EstimateModal";
import GenerateButton from "@/components/GenerateButton";
import HouseViewer from "@/components/HouseViewer";
import PhotoSourcePanel from "@/components/PhotoSourcePanel";
import { CATEGORIES } from "@/lib/categories";
import { cn, loadingCopy } from "@/lib/utils";
import { buildBeforeAfterPdf } from "@/lib/pdf/before-after";

// Sentinel id used by the generation strip's "Original" pseudo-item.
const ORIGINAL_VIEW_ID = "__original__";

function FadingThumb({
  src,
  alt,
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="relative h-full w-full overflow-hidden">
      {!loaded && <div className="absolute inset-0 animate-pulse bg-muted" />}
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        priority={priority}
        onLoad={() => setLoaded(true)}
        className={cn("object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0", className)}
      />
    </div>
  );
}
import type {
  ProjectRecord,
  GenerationRecord,
  CustomOption,
  CustomCategory,
} from "@/lib/db/queries";

// Sits 5s above the server's 110s internal deadline so the server's
// structured 503/504 response reaches the client before we abort.
const GENERATE_TIMEOUT_MS = 115_000;
const EXPECTED_GENERATION_MS = 25_000;
const CLEANUP_TIMEOUT_MS = 115_000;
const EXPECTED_CLEANUP_MS = 30_000;
const ENHANCE_TIMEOUT_MS = 115_000;
const EXPECTED_ENHANCE_MS = 30_000;

type ApiResponse = {
  projectId: string;
  projectName: string;
  generationId: string;
  isNewProject: boolean;
  originalUrl: string;
  outputUrl: string;
  usedBackupModel?: boolean;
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
  businessName: string;
};

function friendlyError(status: number, raw: string, code?: string): string {
  if (status === 0) return "Network problem. Check your connection and try again.";
  if (status === 402) return raw;
  if (code === "MODEL_UNAVAILABLE")
    return "The image model is busy right now. Wait a few seconds and try again.";
  if (code === "MODEL_TIMEOUT")
    return "The image model is taking too long — it may be overloaded. Try again in a moment.";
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
  businessName,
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
  // Custom categories hidden via /categories are excluded from the picker too.
  const visibleCustomCategories = customCategories.filter((c) => !c.isHidden);
  const defaultCategory: string =
    visibleCategories[0]?.id ?? visibleCustomCategories[0]?.id ?? "roof";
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

  // ── Cleanup ────────────────────────────────────────────────────────────
  const [cleanupPhase, setCleanupPhase] = useState<CleanupPhase | null>(null);
  const [cleaningElapsed, setCleaningElapsed] = useState(0);
  const [cleanedDataUrl, setCleanedDataUrl] = useState<string | null>(null);
  const [cleanupBeforeUrl, setCleanupBeforeUrl] = useState<string | null>(null);
  const cleanupAbortRef = useRef<AbortController | null>(null);
  const isCleaning = cleanupPhase === "running" || cleanupPhase === "committing";

  // ── Estimate ──────────────────────────────────────────────────────────
  const [estimateOpen, setEstimateOpen] = useState(false);

  // ── Enhance ───────────────────────────────────────────────────────────
  const [enhancePhase, setEnhancePhase] = useState<EnhancePhase | null>(null);
  const [enhancingElapsed, setEnhancingElapsed] = useState(0);
  const [enhancedDataUrl, setEnhancedDataUrl] = useState<string | null>(null);
  const [enhanceBeforeUrl, setEnhanceBeforeUrl] = useState<string | null>(null);
  const enhanceAbortRef = useRef<AbortController | null>(null);
  const isEnhancing = enhancePhase === "running" || enhancePhase === "committing";

  // ── Projects panel ─────────────────────────────────────────────────────
  const [showProjects, setShowProjects] = useState(false);
  const [loadingProjectId, setLoadingProjectId] = useState<string | null>(null);

  // ── Rename state ───────────────────────────────────────────────────────
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [renamingHeader, setRenamingHeader] = useState(false);
  const [headerNameDraft, setHeaderNameDraft] = useState("");

  // ── Delete state ───────────────────────────────────────────────────────
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<ProjectRecord | null>(null);
  const [confirmDeleteGenId, setConfirmDeleteGenId] = useState<string | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);
  const [deletingGen, setDeletingGen] = useState(false);

  // ── Image overlay ──────────────────────────────────────────────────────
  const [overlayImage, setOverlayImage] = useState<{ url: string; label: string } | null>(null);
  const isTouchDevice = useIsTouchDevice();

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

  useEffect(() => {
    if (cleanupPhase !== "running") { setCleaningElapsed(0); return; }
    const start = Date.now();
    const id = setInterval(() => setCleaningElapsed(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(id);
  }, [cleanupPhase]);

  useEffect(() => {
    if (enhancePhase !== "running") { setEnhancingElapsed(0); return; }
    const start = Date.now();
    const id = setInterval(() => setEnhancingElapsed(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(id);
  }, [enhancePhase]);

  useEffect(() => {
    return () => {
      cleanupAbortRef.current?.abort();
      enhanceAbortRef.current?.abort();
    };
  }, []);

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
    !isGenerating &&
    !isCleaning &&
    !isEnhancing;
  // Cleanup/Enhance operate on the working photo (the upload itself), so they
  // should appear both when nothing is being viewed AND when the user has
  // clicked back to the "Original" pseudo-item in the generation strip — both
  // mean the user is looking at the input photo, not a saved generated output.
  const isViewingSavedGeneration =
    !!viewingGenerationId && viewingGenerationId !== ORIGINAL_VIEW_ID;
  const canCleanup =
    (!!currentOriginalFile || !!currentProjectId) &&
    !isGenerating &&
    !isCleaning &&
    !isEnhancing &&
    !isViewingSavedGeneration;
  const canEnhance =
    (!!currentOriginalFile || !!currentProjectId) &&
    !isGenerating &&
    !isCleaning &&
    !isEnhancing &&
    !isViewingSavedGeneration;
  const progressPct = Math.min(95, (elapsed * 1000 / EXPECTED_GENERATION_MS) * 100);
  const cleaningProgressPct = Math.min(
    95,
    (cleaningElapsed * 1000 / EXPECTED_CLEANUP_MS) * 100,
  );
  const enhancingProgressPct = Math.min(
    95,
    (enhancingElapsed * 1000 / EXPECTED_ENHANCE_MS) * 100,
  );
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

  function applyCleanedProject(payload: CleanedProject) {
    if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
    setCurrentProjectId(payload.projectId);
    setCurrentOriginalUrl(payload.originalUrl);
    setCurrentOriginalFile(null);
    setViewingGenerationId(null);
    setError(null);
    if (payload.isNewProject) {
      setGenerations([]);
      setShareMap(new Map());
      setProjects((prev) => [
        {
          id: payload.projectId,
          name: payload.projectName,
          originalUrl: payload.originalUrl,
          generationCount: 0,
          creatorLabel: null,
          created_at: new Date().toISOString(),
        },
        ...prev.slice(0, 9),
      ]);
    } else {
      // Replace mode: keep existing generations in history but show the new
      // original. Refresh the project list entry so its thumbnail matches.
      setProjects((prev) =>
        prev.map((p) =>
          p.id === payload.projectId
            ? { ...p, originalUrl: payload.originalUrl, name: payload.projectName || p.name }
            : p,
        ),
      );
    }
  }

  function openCleanupModal() {
    if (!canCleanup) return;
    setCleanupBeforeUrl(currentOriginalUrl);
    setCleanedDataUrl(null);
    setCleanupPhase("intro");
  }

  // Called from PhotoSourcePanel when the user picks a Street View thumbnail.
  // Mirrors the mobile UX: drop the raw image into the dashboard, then pop
  // the CleanupModal in intro phase so the user can opt into cleanup with a
  // single click ("Start cleanup") or dismiss to keep the raw shot.
  function handleAddressPicked(file: File) {
    if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
    const newUrl = URL.createObjectURL(file);
    setCurrentOriginalFile(file);
    setCurrentOriginalUrl(newUrl);
    setCurrentProjectId(null);
    setGenerations([]);
    setViewingGenerationId(null);
    setSelectedOption(null);
    setCustomPromptText("");
    setCustomPromptImage(null);
    setError(null);
    // Open the cleanup modal in intro phase using the new blob URL directly
    // (state updates above won't be visible in this synchronous flow yet).
    setCleanupBeforeUrl(newUrl);
    setCleanedDataUrl(null);
    setCleanupPhase("intro");
  }

  function closeCleanupModal() {
    cleanupAbortRef.current?.abort();
    cleanupAbortRef.current = null;
    setCleanupPhase(null);
    setCleanedDataUrl(null);
    setCleanupBeforeUrl(null);
  }

  async function startCleanup() {
    if (!currentProjectId && !currentOriginalFile) return;
    setError(null);
    setCleanupPhase("running");

    const controller = new AbortController();
    cleanupAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), CLEANUP_TIMEOUT_MS);

    try {
      const fd = new FormData();
      if (currentProjectId) fd.append("projectId", currentProjectId);
      else if (currentOriginalFile) fd.append("image", currentOriginalFile);

      const res = await fetch("/api/preprocess-image/preview", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });

      if (!res.ok) {
        let serverMsg = "";
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const data = (await res.json()) as {
        cleanedDataUrl: string;
        beforeUrl: string | null;
        usedBackupModel?: boolean;
      };
      setCleanedDataUrl(data.cleanedDataUrl);
      if (data.beforeUrl) setCleanupBeforeUrl(data.beforeUrl);
      setCleanupPhase("preview");
      if (data.usedBackupModel) {
        toast.info(
          "Used backup model for cleanup — Pro is busy right now. Quality may be slightly lower.",
          { duration: 8000 },
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "Cleanup took too long — the image model may be overloaded. Try again in a moment."
          : err instanceof TypeError
          ? friendlyError(0, "")
          : err instanceof Error
          ? err.message
          : "Cleanup failed.";
      setError(msg);
      toast.error(msg);
      setCleanupPhase(null);
      setCleanedDataUrl(null);
      setCleanupBeforeUrl(null);
    } finally {
      clearTimeout(timeoutId);
      cleanupAbortRef.current = null;
    }
  }

  async function commitCleanup() {
    if (!cleanedDataUrl) return;
    setCleanupPhase("committing");
    setError(null);

    try {
      const blob = await (await fetch(cleanedDataUrl)).blob();
      const cleanedFile = new File([blob], "cleaned.jpg", { type: "image/jpeg" });

      const fd = new FormData();
      fd.append("cleanedImage", cleanedFile);
      if (currentProjectId) fd.append("projectId", currentProjectId);

      const res = await fetch("/api/preprocess-image/commit", {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        let serverMsg = "";
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const data = (await res.json()) as CleanedProject;
      applyCleanedProject(data);
      toast.success("Cleanup complete!");
      setCleanupPhase(null);
      setCleanedDataUrl(null);
      setCleanupBeforeUrl(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't save cleanup.";
      setError(msg);
      toast.error(msg);
      // Leave the modal in preview so the user can retry the commit.
      setCleanupPhase("preview");
    }
  }

  // ── Enhance handlers ──────────────────────────────────────────────────
  function openEnhanceModal() {
    if (!canEnhance) return;
    setError(null);
    setEnhancedDataUrl(null);
    setEnhanceBeforeUrl(currentOriginalUrl);
    setEnhancePhase("intro");
  }

  function closeEnhanceModal() {
    enhanceAbortRef.current?.abort();
    enhanceAbortRef.current = null;
    setEnhancePhase(null);
    setEnhancedDataUrl(null);
    setEnhanceBeforeUrl(null);
  }

  async function startEnhance() {
    if (!currentProjectId && !currentOriginalFile) return;
    setError(null);
    setEnhancePhase("running");

    const controller = new AbortController();
    enhanceAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), ENHANCE_TIMEOUT_MS);

    try {
      const fd = new FormData();
      if (currentProjectId) fd.append("projectId", currentProjectId);
      else if (currentOriginalFile) fd.append("image", currentOriginalFile);

      const res = await fetch("/api/enhance-image/preview", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });

      if (!res.ok) {
        let serverMsg = "";
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const data = (await res.json()) as {
        enhancedDataUrl: string;
        beforeUrl: string | null;
        usedBackupModel?: boolean;
      };
      setEnhancedDataUrl(data.enhancedDataUrl);
      if (data.beforeUrl) setEnhanceBeforeUrl(data.beforeUrl);
      setEnhancePhase("preview");
      if (data.usedBackupModel) {
        toast.info(
          "Used backup model for enhance — Pro is busy right now. Quality may be slightly lower.",
          { duration: 8000 },
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "Enhance took too long — the image model may be overloaded. Try again in a moment."
          : err instanceof TypeError
          ? friendlyError(0, "")
          : err instanceof Error
          ? err.message
          : "Enhance failed.";
      setError(msg);
      toast.error(msg);
      setEnhancePhase(null);
      setEnhancedDataUrl(null);
      setEnhanceBeforeUrl(null);
    } finally {
      clearTimeout(timeoutId);
      enhanceAbortRef.current = null;
    }
  }

  async function commitEnhance() {
    if (!enhancedDataUrl) return;
    setEnhancePhase("committing");
    setError(null);

    try {
      const blob = await (await fetch(enhancedDataUrl)).blob();
      const enhancedFile = new File([blob], "enhanced.jpg", { type: "image/jpeg" });

      const fd = new FormData();
      fd.append("cleanedImage", enhancedFile);
      if (currentProjectId) fd.append("projectId", currentProjectId);

      const res = await fetch("/api/preprocess-image/commit", {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        let serverMsg = "";
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const data = (await res.json()) as CleanedProject;
      applyCleanedProject(data);
      toast.success("Enhance complete!");
      setEnhancePhase(null);
      setEnhancedDataUrl(null);
      setEnhanceBeforeUrl(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't save enhanced photo.";
      setError(msg);
      toast.error(msg);
      setEnhancePhase("preview");
    }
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
    setRenamingHeader(false);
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
        let serverCode: string | undefined;
        try {
          const j = await res.json();
          if (j?.error) serverMsg = j.error;
          if (typeof j?.code === "string") serverCode = j.code;
        } catch {}
        throw new Error(friendlyError(res.status, serverMsg, serverCode));
      }

      const data: ApiResponse = await res.json();

      if (data.isNewProject) {
        if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
        setCurrentProjectId(data.projectId);
        setCurrentOriginalUrl(data.originalUrl);
        setCurrentOriginalFile(null);
        setProjects((prev) => [
          { id: data.projectId, name: data.projectName, originalUrl: data.originalUrl, generationCount: 1, creatorLabel: null, created_at: new Date().toISOString() },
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
      if (data.usedBackupModel) {
        toast.info(
          "Used backup model — Pro is busy right now. Quality may be slightly lower.",
          { duration: 8000 },
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "Generation took too long — the image model may be overloaded. Try again in a moment."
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
    // Desktop only — mobile is handled in handleDownload before any await so
    // the synchronous user-gesture window is preserved.
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function isMobileViewport() {
    return (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 639px)").matches
    );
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

  async function handleDownload(mode: DownloadMode, opts?: DownloadOptions) {
    if (!generatedUrl) return;
    const isMobile = isMobileViewport();

    if (mode === "image") {
      // Mobile: navigate directly to the signed image URL in a new tab.
      // This must happen synchronously (no await first) so iOS Safari honors
      // the click as a user gesture. The mobile browser then displays the
      // image with native save / share options.
      if (isMobile) {
        const opened = window.open(generatedUrl, "_blank", "noopener,noreferrer");
        if (!opened) {
          toast.error("Couldn't open the image. Allow popups for this site.");
        }
        return;
      }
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

    // Mobile: open a blank tab synchronously to retain the user gesture, then
    // fill it with the PDF blob once it's built. iOS Safari blocks window.open
    // after an await otherwise.
    let pendingTab: Window | null = null;
    if (isMobile) {
      pendingTab = window.open("", "_blank");
      if (!pendingTab) {
        toast.error("Couldn't open a new tab. Allow popups for this site.");
        return;
      }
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

      // Optionally fetch the cached cost estimate to append as a second page.
      // On failure, fall back to a plain before/after PDF rather than aborting.
      let estimate: EstimateResponse["estimate"] | undefined;
      let estimateConfidence: EstimateResponse["confidence"] | undefined;
      if (opts?.includeEstimate && viewingGenerationId) {
        try {
          const eres = await fetch("/api/estimate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ generationId: viewingGenerationId, country: opts.country }),
          });
          const edata = await eres.json();
          if (eres.ok) {
            estimate = (edata as EstimateResponse).estimate;
            estimateConfidence = (edata as EstimateResponse).confidence;
          } else {
            toast.error(edata?.error ?? "Couldn't add the estimate — exporting without it.");
          }
        } catch {
          toast.error("Couldn't add the estimate — exporting without it.");
        }
      }

      const blob = await buildBeforeAfterPdf({
        originalUrl: currentOriginalUrl,
        generatedUrl,
        categoryLabel: catLbl,
        optionLabel: optLbl,
        projectName: currentProject?.name ?? "Project",
        businessName,
        estimate,
        estimateConfidence,
      });

      if (isMobile && pendingTab) {
        const objectUrl = URL.createObjectURL(blob);
        pendingTab.location.href = objectUrl;
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      } else {
        triggerBlobDownload(blob, downloadFilename("pdf"));
      }
    } catch (err) {
      pendingTab?.close();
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

  // ── Rename ─────────────────────────────────────────────────────────────
  function startRenameSidebar(project: ProjectRecord) {
    setRenamingId(project.id);
    setRenameDraft(project.name);
  }

  function cancelRenameSidebar() {
    setRenamingId(null);
    setRenameDraft("");
  }

  async function commitRename(projectId: string, draft: string, prevName: string) {
    const next = draft.trim();
    if (!next || next === prevName) return;
    if (next.length > 80) {
      toast.error("Name too long (max 80).");
      return;
    }
    // Optimistic update
    setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, name: next } : p)));
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: next }),
      });
      if (!res.ok) throw new Error();
      toast.success("Renamed.");
    } catch {
      // Revert
      setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, name: prevName } : p)));
      toast.error("Rename failed.");
    }
  }

  async function handleSidebarRenameSubmit(project: ProjectRecord) {
    await commitRename(project.id, renameDraft, project.name);
    cancelRenameSidebar();
  }

  function startRenameHeader() {
    if (!currentProject) return;
    setRenamingHeader(true);
    setHeaderNameDraft(currentProject.name);
  }

  async function commitRenameHeader() {
    if (!currentProject) return setRenamingHeader(false);
    await commitRename(currentProject.id, headerNameDraft, currentProject.name);
    setRenamingHeader(false);
  }

  // ── Delete ─────────────────────────────────────────────────────────────
  async function handleDeleteProject(project: ProjectRecord) {
    setDeletingProject(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) throw new Error();
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      if (currentProjectId === project.id) {
        if (currentOriginalUrl?.startsWith("blob:")) URL.revokeObjectURL(currentOriginalUrl);
        setCurrentProjectId(null);
        setCurrentOriginalUrl(null);
        setCurrentOriginalFile(null);
        setGenerations([]);
        setViewingGenerationId(null);
        setShareMap(new Map());
      }
      toast.success("Project deleted.");
    } catch {
      toast.error("Failed to delete project.");
    } finally {
      setDeletingProject(false);
      setConfirmDeleteProject(null);
    }
  }

  async function handleDeleteGeneration(generationId: string) {
    setDeletingGen(true);
    try {
      const res = await fetch(`/api/generations/${generationId}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) throw new Error();
      setGenerations((prev) => prev.filter((g) => g.id !== generationId));
      setShareMap((prev) => {
        const next = new Map(prev);
        next.delete(generationId);
        return next;
      });
      if (viewingGenerationId === generationId) {
        // Pick the next generation, or null if none remain.
        const remaining = generations.filter((g) => g.id !== generationId);
        setViewingGenerationId(remaining[0]?.id ?? null);
      }
      if (currentProjectId) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === currentProjectId
              ? { ...p, generationCount: Math.max(0, p.generationCount - 1) }
              : p,
          ),
        );
      }
      toast.success("Generation deleted.");
    } catch {
      toast.error("Failed to delete generation.");
    } finally {
      setDeletingGen(false);
      setConfirmDeleteGenId(null);
    }
  }

  // ── Share actions — rendered in both desktop bar and mobile strip ───────
  function renderShareActions(size: "sm" | "md") {
    const btnCls =
      size === "md"
        ? "inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted"
        : "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-muted";
    // Narrow variant for icon-only / secondary buttons on mobile so they
    // don't share equal width with primary actions like Copy link.
    const narrowBtnCls =
      size === "md"
        ? btnCls
        : "inline-flex flex-none items-center justify-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-muted";
    const iconCls = size === "md" ? "size-4" : "size-3.5";

    if (!generatedUrl) return null;

    return (
      <>
        <DownloadMenu
          size={size}
          onDownload={handleDownload}
          estimateAvailable={!!(viewingGeneration?.category_id && viewingGeneration?.option_id)}
        />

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
                  className={cn(narrowBtnCls, "border-destructive/30 text-destructive hover:bg-destructive/10")}
                >
                  {isRevoking ? <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden /> : <Check className={iconCls} aria-hidden />}
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRevokeId(null)}
                  className={narrowBtnCls}
                >
                  <X className={iconCls} aria-hidden />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRevokeId(viewingGenerationId)}
                className={cn(narrowBtnCls, "text-destructive hover:bg-destructive/10")}
                aria-label={size === "sm" ? "Revoke share link" : undefined}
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
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-background lg:flex-row">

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
          <div className="flex flex-1 items-center justify-center min-w-0">
            {currentProject && renamingHeader ? (
              <input
                autoFocus
                value={headerNameDraft}
                onChange={(e) => setHeaderNameDraft(e.target.value)}
                onBlur={commitRenameHeader}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRenameHeader();
                  if (e.key === "Escape") setRenamingHeader(false);
                }}
                maxLength={80}
                className="w-full max-w-[16rem] rounded-md border border-border bg-background px-2 py-1 text-center text-xs font-medium focus:border-brand focus:outline-none"
              />
            ) : currentProject ? (
              <button
                type="button"
                onClick={startRenameHeader}
                className="group inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium text-foreground hover:bg-muted"
                title="Rename project"
              >
                <span className="truncate">{currentProject.name}</span>
                <Pencil className="size-3 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" aria-hidden />
              </button>
            ) : (
              <span className="truncate text-center text-xs font-medium text-foreground">
                {currentOriginalFile ? "New project" : ""}
              </span>
            )}
          </div>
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
            <PhotoSourcePanel onFile={handleFile} onAddressPicked={handleAddressPicked} />
          )}

          {/* Generating overlay (cleanup progress lives inside CleanupModal) */}
          {isGenerating && (() => {
            const copy = loadingCopy("Generating", elapsed);
            return (
              <div className="absolute inset-3 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl bg-background/85 backdrop-blur-sm lg:inset-4">
                <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
                <div className="flex flex-col items-center gap-1 text-center">
                  <p className="text-sm font-semibold">
                    {copy.headline}{" "}
                    <span className="tabular-nums text-muted-foreground">{elapsed}s</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{copy.sub}</p>
                </div>
                <div className="h-1 w-48 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-brand transition-[width] duration-300 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            );
          })()}

        </div>

        {/* Projects panel — desktop sidebar (lg+) and mobile bottom sheet */}
        {showProjects && (
          <>
            <div
              className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
              onClick={() => { setShowProjects(false); cancelRenameSidebar(); }}
            />
            <div
              className={cn(
                "fixed z-50 flex flex-col overflow-hidden border-border bg-card shadow-xl",
                // Mobile: full-width bottom sheet
                "inset-x-0 bottom-0 max-h-[80vh] rounded-t-2xl border-t",
                // Desktop+: left-anchored, full-height side panel so the
                // inner list can actually scroll. (Was previously
                // `lg:bottom-auto` + `lg:max-h-none` which left the wrapper
                // unbounded vertically — projects just overflowed off-screen
                // and the inner overflow-y-auto could never activate.)
                "lg:inset-y-0 lg:left-0 lg:w-80 lg:rounded-none lg:rounded-r-2xl lg:border-r lg:border-t-0",
              )}
            >
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold">Recent projects</h2>
                <button
                  type="button"
                  onClick={() => { setShowProjects(false); cancelRenameSidebar(); }}
                  className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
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
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {projects.length === 0 && (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No saved projects yet.
                  </p>
                )}
                {projects.map((project) => {
                  const isActive = project.id === currentProjectId;
                  const isLoading = loadingProjectId === project.id;
                  const isRenaming = renamingId === project.id;
                  return (
                    <div
                      key={project.id}
                      className={cn(
                        "group flex items-center gap-3 px-4 py-3 transition hover:bg-muted/50",
                        isActive && "bg-muted/60",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => !isRenaming && switchToProject(project)}
                        className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
                        aria-label={`Open ${project.name}`}
                      >
                        {project.originalUrl && <FadingThumb src={project.originalUrl} alt="" />}
                        {isLoading && (
                          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                            <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
                          </div>
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <input
                            autoFocus
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => handleSidebarRenameSubmit(project)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSidebarRenameSubmit(project);
                              if (e.key === "Escape") cancelRenameSidebar();
                            }}
                            maxLength={80}
                            className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm focus:border-brand focus:outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => switchToProject(project)}
                            className="block w-full text-left"
                          >
                            <p className={cn("truncate text-sm font-medium", isActive && "text-brand")}>
                              {project.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {project.creatorLabel ? `${project.creatorLabel} · ` : ""}
                              {project.generationCount}{" "}
                              {project.generationCount === 1 ? "generation" : "generations"}
                            </p>
                          </button>
                        )}
                      </div>
                      {!isRenaming && (
                        <div className="flex shrink-0 items-center gap-1 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); startRenameSidebar(project); }}
                            className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Rename project"
                            title="Rename"
                          >
                            <Pencil className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setConfirmDeleteProject(project); }}
                            className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Delete project"
                            title="Delete"
                          >
                            <X className="size-4" aria-hidden />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Generation history strip */}
        {generations.length > 0 && currentOriginalUrl && (
          <div className="shrink-0 border-t border-border">
            <div className="flex gap-2 overflow-x-auto px-4 py-2 lg:px-5 lg:py-2.5">
              {/* Original photo — always first; selecting it shows just the upload */}
              {(() => {
                const isViewing = viewingGenerationId === ORIGINAL_VIEW_ID;
                return (
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewingGenerationId(ORIGINAL_VIEW_ID)}
                      title="Original photo"
                      className={cn(
                        "relative overflow-hidden rounded-lg border-2 border-dashed transition",
                        isViewing ? "border-brand" : "border-border hover:border-foreground/40",
                      )}
                      style={{ width: 72, height: 54 }}
                    >
                      <FadingThumb src={currentOriginalUrl} alt="Original photo" />
                    </button>
                    <span
                      className={cn(
                        "flex max-w-[72px] items-center gap-0.5 truncate text-[11px] font-medium leading-none",
                        isViewing ? "text-brand" : "text-muted-foreground",
                      )}
                    >
                      <ImageIcon className="size-3 shrink-0" aria-hidden />
                      Original
                    </span>
                  </div>
                );
              })()}
              {generations.map((gen) => {
                const isViewing = gen.id === viewingGenerationId;
                const isCustomPrompt = !!gen.custom_prompt_text;
                const catLbl = categoryLabel(gen.category_id, gen.custom_category_id, customCategories);
                const stripLabel = isCustomPrompt ? "Custom" : catLbl;
                const optLbl = optionLabel(gen.category_id, gen.option_id, gen.custom_option_id, gen.custom_prompt_text, customOptions);
                return (
                  <div key={gen.id} className="group flex shrink-0 flex-col items-center gap-1">
                    <div
                      className={cn(
                        "relative overflow-hidden rounded-lg border-2 transition",
                        isViewing ? "border-brand" : "border-border/40 hover:border-border",
                      )}
                      style={{ width: 72, height: 54 }}
                    >
                      <button
                        type="button"
                        onClick={() => setViewingGenerationId(gen.id)}
                        title={`${stripLabel} · ${optLbl}`}
                        className="block size-full"
                      >
                        {gen.outputUrl && (
                          <FadingThumb src={gen.outputUrl} alt={`${stripLabel} variant`} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setConfirmDeleteGenId(gen.id); }}
                        className="absolute right-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-background/80 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-destructive hover:text-white focus:opacity-100"
                        aria-label="Delete generation"
                        title="Delete"
                      >
                        <X className="size-3" aria-hidden />
                      </button>
                    </div>
                    <span
                      className={cn(
                        "block max-w-[72px] truncate text-[11px] font-medium leading-none",
                        isViewing ? "text-brand" : "text-muted-foreground",
                      )}
                      title={stripLabel}
                    >
                      {stripLabel || "Variant"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mobile result-action row — sits with the result, under the image,
            so the estimate is reachable where the user is looking. */}
        {currentOriginalUrl && viewingGenerationId && viewingGeneration?.category_id && (
          <div className="flex shrink-0 items-center gap-2 border-t border-border px-4 py-2 md:hidden">
            <button
              type="button"
              onClick={() => setEstimateOpen(true)}
              aria-label="Get a quote estimate for this generation"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-brand bg-card px-3 py-2 text-sm font-semibold text-brand transition hover:bg-brand/10 active:bg-brand/15"
            >
              <Calculator className="size-4" aria-hidden />
              Get estimate
            </button>
          </div>
        )}

        {/* Desktop action bar */}
        {currentOriginalUrl && (
          <div className="hidden shrink-0 flex-wrap items-center gap-2 border-t border-border px-4 py-2 md:flex lg:px-5">
            {renderShareActions("md")}
            <div className="ml-auto flex items-center gap-2">
              {!isViewingSavedGeneration && (
                <>
                  <button
                    type="button"
                    onClick={openCleanupModal}
                    disabled={!canCleanup}
                    aria-label="Cleanup photo — remove trees and upscale"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground shadow-sm transition hover:opacity-90 active:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Wand2 className="size-4" aria-hidden />
                    Cleanup
                  </button>
                  <button
                    type="button"
                    onClick={openEnhanceModal}
                    disabled={!canEnhance}
                    aria-label="Enhance photo quality — sharpen and denoise without changing the scene"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-brand bg-card px-3 py-1.5 text-sm font-semibold text-brand transition hover:bg-brand/10 active:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Sparkles className="size-4" aria-hidden />
                    Enhance
                  </button>
                </>
              )}
              {viewingGenerationId && viewingGeneration?.category_id && (
                <button
                  type="button"
                  onClick={() => setEstimateOpen(true)}
                  aria-label="Get a quote estimate for this generation"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-brand bg-card px-3 py-1.5 text-sm font-semibold text-brand transition hover:bg-brand/10 active:bg-brand/15"
                >
                  <Calculator className="size-4" aria-hidden />
                  Get estimate
                </button>
              )}
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 px-2 text-sm text-muted-foreground hover:text-foreground">
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="sr-only"
                  disabled={isGenerating || isCleaning || isEnhancing}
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
          </div>
        )}

        {currentOriginalUrl && generatedUrl && (
          <p className="hidden shrink-0 pb-1 text-center text-xs text-muted-foreground md:block">
            Visualization only. Actual results may vary.
          </p>
        )}
      </section>

      {/* ── Configurator panel ───────────────────────────────────────────── */}
      <aside
        className={cn(
          "min-h-0 flex-1 flex-col overflow-hidden border-t border-border bg-card lg:min-w-0 lg:basis-[35%] lg:border-l lg:border-t-0",
          currentOriginalUrl ? "flex" : "hidden lg:flex",
        )}
      >
        <div className="hidden shrink-0 flex-col gap-1 border-b border-border lg:flex lg:px-6 lg:py-5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Customize
          </p>
          <h2 className="text-lg font-semibold tracking-tight">Pick a category, then a material</h2>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-2 lg:min-w-0 lg:px-6 lg:pt-5">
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
            customCategories={visibleCustomCategories}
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
              {!isViewingSavedGeneration && (
                <>
                  <button
                    type="button"
                    onClick={openCleanupModal}
                    disabled={!canCleanup}
                    aria-label="Cleanup photo — remove trees and upscale"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-brand px-2 py-1.5 text-xs font-semibold text-brand-foreground shadow-sm transition hover:opacity-90 active:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Wand2 className="size-3.5" aria-hidden />
                    Cleanup
                  </button>
                  <button
                    type="button"
                    onClick={openEnhanceModal}
                    disabled={!canEnhance}
                    aria-label="Enhance photo quality — sharpen and denoise without changing the scene"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-brand bg-card px-2 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/10 active:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Sparkles className="size-3.5" aria-hidden />
                    Enhance
                  </button>
                </>
              )}
              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-muted">
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="sr-only"
                  disabled={isGenerating || isCleaning || isEnhancing}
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

      {/* ── Cleanup modal ────────────────────────────────────────────────── */}
      <CleanupModal
        open={cleanupPhase !== null}
        phase={cleanupPhase ?? "intro"}
        beforeUrl={cleanupBeforeUrl}
        cleanedUrl={cleanedDataUrl}
        elapsed={cleaningElapsed}
        progressPct={cleaningProgressPct}
        onStart={startCleanup}
        onReplace={commitCleanup}
        onKeep={closeCleanupModal}
        onCancel={closeCleanupModal}
      />

      {/* ── Estimate modal ───────────────────────────────────────────────── */}
      <EstimateModal
        open={estimateOpen}
        generationId={viewingGenerationId}
        onClose={() => setEstimateOpen(false)}
      />

      {/* ── Enhance modal ────────────────────────────────────────────────── */}
      <EnhanceModal
        open={enhancePhase !== null}
        phase={enhancePhase ?? "intro"}
        beforeUrl={enhanceBeforeUrl}
        enhancedUrl={enhancedDataUrl}
        elapsed={enhancingElapsed}
        progressPct={enhancingProgressPct}
        onStart={startEnhance}
        onReplace={commitEnhance}
        onKeep={closeEnhanceModal}
        onCancel={closeEnhanceModal}
      />

      {/* ── Confirm dialogs ──────────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!confirmDeleteProject}
        title={confirmDeleteProject ? `Delete "${confirmDeleteProject.name}"?` : ""}
        body={
          confirmDeleteProject
            ? `This permanently removes ${confirmDeleteProject.generationCount} ${
                confirmDeleteProject.generationCount === 1 ? "generation" : "generations"
              } and revokes any share links.`
            : undefined
        }
        confirmLabel="Delete project"
        destructive
        busy={deletingProject}
        onConfirm={() => confirmDeleteProject && handleDeleteProject(confirmDeleteProject)}
        onCancel={() => setConfirmDeleteProject(null)}
      />
      <ConfirmDialog
        open={!!confirmDeleteGenId}
        title="Delete this generation?"
        body="Any share link for this image will stop working."
        confirmLabel="Delete"
        destructive
        busy={deletingGen}
        onConfirm={() => confirmDeleteGenId && handleDeleteGeneration(confirmDeleteGenId)}
        onCancel={() => setConfirmDeleteGenId(null)}
      />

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
          {isTouchDevice ? (
            <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-background">
              <TransformWrapper
                doubleClick={{ mode: "toggle" }}
                wheel={{ disabled: true }}
                minScale={1}
                maxScale={5}
              >
                <TransformComponent
                  wrapperClass="!h-full !w-full"
                  contentClass="!h-full !w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={overlayImage.url}
                    alt={overlayImage.label}
                    className="h-full w-full object-contain"
                  />
                </TransformComponent>
              </TransformWrapper>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOverlayImage(null)}
              className="relative min-h-0 flex-1 p-4 w-full cursor-zoom-out"
              aria-label="Close fullscreen"
            >
              <Image src={overlayImage.url} alt={overlayImage.label} fill unoptimized className="object-contain" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
