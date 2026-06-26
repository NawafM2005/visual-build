import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccessBanner } from "@/components/AccessBanner";
import { AIConsentModal } from "@/components/AIConsentModal";
import { CategoryPicker } from "@/components/CategoryPicker";
import { CleanupModal } from "@/components/CleanupModal";
import { EnhanceModal } from "@/components/EnhanceModal";
import { EstimateModal } from "@/components/EstimateModal";
import {
  CustomPromptPanel,
  type CustomPromptState,
} from "@/components/CustomPromptPanel";
import { DownloadMenu } from "@/components/DownloadMenu";
import { GenerateButton } from "@/components/GenerateButton";
import { GenerationStrip } from "@/components/GenerationStrip";
import { HouseViewer } from "@/components/HouseViewer";
import { PhotoSourceTabs } from "@/components/PhotoSourceTabs";
import { GenerateCaption } from "@/components/PrivacyFooterLink";
import { ProfileMenu } from "@/components/ProfileMenu";
import { ProjectsSheet } from "@/components/ProjectsSheet";
import { ShareActions } from "@/components/ShareActions";
import { hasAcceptedAIConsent, recordAIConsent } from "@/lib/aiConsent";
import { apiFetch } from "@/lib/api";
import { useCategoriesData } from "@/lib/categoriesQuery";
import {
  useDeleteGeneration,
  useProjectGenerations,
  type ProjectListItem,
} from "@/lib/projectsQuery";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, builtinReferenceUrl, type CategoryId } from "@shared/categories";
import type { GenerateResponse } from "@shared/api-types";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL!;

type LocalPhoto = {
  uri: string;
  mimeType: string;
  fileName: string;
};

type LoadedProject = {
  id: string;
  name: string;
  originalUrl: string;
};

type Mode = "builtin" | "custom";

export default function Dashboard() {
  const router = useRouter();
  const categoriesData = useCategoriesData();

  // ── Project / photo state ──
  // Either a server-side project (we know its id + signed originalUrl) OR a
  // local photo the user just picked but hasn't generated against yet.
  const [project, setProject] = useState<LoadedProject | null>(null);
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);

  // Generation viewer state — which generation (if any) the viewer is showing.
  const [viewingId, setViewingId] = useState<string | null>(null);

  // ── Configurator state ──
  const [mode, setMode] = useState<Mode>("builtin");
  // Exactly one of categoryId / customCategoryId is set at a time.
  const [categoryId, setCategoryId] = useState<CategoryId | null>("roof");
  const [customCategoryId, setCustomCategoryId] = useState<string | null>(null);
  const [optionId, setOptionId] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState<CustomPromptState>({
    text: "",
    refAsset: null,
  });

  // ── UI state ──
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [enhanceOpen, setEnhanceOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [consentVisible, setConsentVisible] = useState(false);

  // Fetch generations for the loaded project (no-op until project is set).
  const generationsQuery = useProjectGenerations(project?.id ?? null);
  const generations = useMemo(
    () => generationsQuery.data ?? [],
    [generationsQuery.data],
  );
  const deleteGeneration = useDeleteGeneration(project?.id ?? null);
  const queryClient = useQueryClient();

  // Tracks whether the app was sent to the background while a generation was
  // in flight. The server keeps generating across the dropped connection, so
  // a backgrounded request that "fails" on the client has usually still
  // succeeded — we surface it via refetch instead of an error alert.
  const wasBackgroundedDuringGenRef = useRef(false);
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  // Elapsed ticker.
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [busy]);

  // Keep results fresh across app backgrounding. A generation can finish
  // server-side while the app is suspended, so refetch when we return to the
  // foreground. `refetch`/`queryClient` are referentially stable, so we only
  // re-subscribe when the loaded project changes.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        if (busyRef.current) wasBackgroundedDuringGenRef.current = true;
        return;
      }
      if (project?.id) generationsQuery.refetch();
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id]);

  // Prefetch visible built-in option thumbnails for the active category so
  // they paint instantly when the user scrolls the picker. Skips custom
  // options (1h-signed URLs — prefetch would race the expiry).
  useEffect(() => {
    if (!categoryId) return;
    const hidden = categoriesData.data?.hiddenOptionKeys;
    const cat = CATEGORIES.find((c) => c.id === categoryId);
    if (!cat) return;
    const urls = cat.options
      .filter((o) => !hidden?.has(`${cat.id}::${o.id}`))
      .map((o) => builtinReferenceUrl(API_BASE, cat.id, o.id));
    if (urls.length) Image.prefetch(urls).catch(() => {});
  }, [categoryId, categoriesData.data?.hiddenOptionKeys]);

  // ── Photo picking ──
  async function pickFromLibrary() {
    const { status } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need access to your photo library to pick a house photo.",
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.85,
      exif: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setPhoto({
        uri: a.uri,
        mimeType: a.mimeType ?? "image/jpeg",
        fileName: a.fileName ?? "house.jpg",
      });
      // New local photo = new project — discard the server-side one.
      setProject(null);
      setViewingId(null);
    }
  }

  async function takeWithCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need camera access to take a house photo.",
      );
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      exif: false,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setPhoto({
        uri: a.uri,
        mimeType: a.mimeType ?? "image/jpeg",
        fileName: a.fileName ?? "house.jpg",
      });
      setProject(null);
      setViewingId(null);
    }
  }

  function onChoosePhoto() {
    Alert.alert("Add a house photo", undefined, [
      { text: "Take photo", onPress: takeWithCamera },
      { text: "Pick from library", onPress: pickFromLibrary },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  function onSelectProject(p: ProjectListItem) {
    setProject({ id: p.id, name: p.name, originalUrl: p.originalUrl });
    setPhoto(null);
    setViewingId(null);
  }

  function onNewProject() {
    setProject(null);
    setPhoto(null);
    setViewingId(null);
    setOptionId(null);
    setCustomPrompt({ text: "", refAsset: null });
  }

  // ── Generate ──
  async function onGenerate() {
    if (busy) return;
    if (!photo && !project) return;
    if (mode === "builtin" && !optionId) return;
    if (mode === "custom" && customPrompt.text.trim().length < 8) return;

    // Apple guideline 5.1.2(i): get explicit permission before sending
    // user data to Google Gemini. Show the consent modal on first run.
    if (!(await hasAcceptedAIConsent())) {
      setConsentVisible(true);
      return;
    }
    await runGenerate();
  }

  async function runGenerate() {
    setBusy(true);
    setElapsed(0);
    wasBackgroundedDuringGenRef.current = false;
    // Keep the screen awake so iOS auto-lock doesn't interrupt the wait.
    activateKeepAwakeAsync("generate").catch(() => {});
    try {
      const formData = new FormData();
      if (project) {
        formData.append("projectId", project.id);
      } else if (photo) {
        formData.append("image", {
          uri: photo.uri,
          name: photo.fileName,
          type: photo.mimeType,
        } as unknown as Blob);
      }

      if (mode === "builtin") {
        if (customCategoryId) {
          formData.append("customCategoryId", customCategoryId);
        } else if (categoryId) {
          formData.append("categoryId", categoryId);
        }
        // Selected option might be a built-in option id OR a custom option UUID.
        const customOpts = categoriesData.data?.customOptions ?? [];
        const isCustomOption = !!customOpts.find((o) => o.id === optionId);
        if (isCustomOption) {
          formData.append("customOptionId", optionId!);
        } else {
          formData.append("optionId", optionId!);
        }
      } else {
        formData.append("customPromptText", customPrompt.text.trim());
        if (customPrompt.refAsset) {
          formData.append("customRefImage", {
            uri: customPrompt.refAsset.uri,
            name: customPrompt.refAsset.fileName,
            type: customPrompt.refAsset.mimeType,
          } as unknown as Blob);
        }
      }

      const res = await apiFetch<GenerateResponse>("/api/generate", {
        method: "POST",
        body: formData,
      });

      // First generation also gives us a stable project for subsequent runs.
      if (!project) {
        setProject({
          id: res.projectId,
          name: res.projectName || "Untitled",
          originalUrl: res.originalUrl,
        });
        setPhoto(null);
      }
      setViewingId(res.generationId);
      // Refetch generations strip so the new variant appears.
      generationsQuery.refetch();

      if (res.usedBackupModel) {
        Alert.alert(
          "Used backup model",
          "Pro was busy — we used Flash. Output quality is still solid.",
        );
      }
    } catch (err) {
      const e = err as { error?: string; status?: number; code?: string };
      // A dropped connection (no HTTP status) after the app was backgrounded
      // means the request was interrupted client-side, but the server keeps
      // generating and persists the result. Refetch instead of alarming.
      if (wasBackgroundedDuringGenRef.current && e.status === undefined) {
        if (project?.id) generationsQuery.refetch();
        queryClient.invalidateQueries({ queryKey: ["projects"] });
        Alert.alert(
          "Finishing up",
          project
            ? "You left while generating — your result will appear here in a moment."
            : "You left while generating — find your result under Projects shortly.",
        );
      } else {
        const title =
          e.code === "MODEL_TIMEOUT"
            ? "Took too long"
            : e.code === "MODEL_UNAVAILABLE"
            ? "Model busy"
            : e.code === "SUBSCRIPTION_REQUIRED"
            ? "Free trial ended"
            : e.status === 402
            ? "Fair-use limit reached"
            : "Generation failed";
        Alert.alert(title, e.error ?? "Try again in a moment.");
      }
    } finally {
      deactivateKeepAwake("generate");
      setBusy(false);
    }
  }

  // ── Viewer source resolution ──
  const viewingGen = viewingId
    ? generations.find((g) => g.id === viewingId) ?? null
    : null;
  const originalUrl = project?.originalUrl ?? photo?.uri ?? null;
  const outputUrl = viewingGen?.outputUrl ?? null;

  const canGenerate =
    !busy &&
    (!!photo || !!project) &&
    (mode === "builtin"
      ? !!optionId
      : customPrompt.text.trim().length >= 8 &&
        customPrompt.text.trim().length <= 600);

  const showActionStrip = !!photo || !!project;
  const headerTitle = project?.name ?? (photo ? "New project" : "Dashboard");

  // Clean up / Enhance operate on the working input photo — a local upload OR
  // a saved project's original. They don't apply while viewing a generated
  // "after", so disable them then (mirrors web's canCleanup/canEnhance).
  const canPreprocess = !busy && (!!photo || !!project) && !viewingGen;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {/* ── Header ── */}
        <View className="flex-row items-center px-3 py-2 border-b border-border">
          {/* Left + right groups are equal-width (flex-1) so the centered title
              sits in the true middle of the screen, not just the leftover gap. */}
          <View className="flex-1 flex-row items-center gap-2">
            <Pressable
              onPress={() => setProjectsOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-muted active:opacity-80"
            >
              <Text className="text-xs font-medium text-foreground">
                Projects
              </Text>
            </Pressable>
            {/* Jump straight to the upload / find-by-address screen without
                going through Projects → New. */}
            <Pressable
              onPress={onNewProject}
              className="px-3 py-1.5 rounded-lg border border-brand bg-card active:opacity-80"
            >
              <Text className="text-xs font-semibold text-brand">+ New</Text>
            </Pressable>
          </View>
          <Text
            className="px-2 text-base font-semibold text-foreground text-center"
            numberOfLines={1}
          >
            {headerTitle}
          </Text>
          <View className="flex-1 flex-row items-center justify-end">
            <Pressable
              onPress={() => setProfileOpen(true)}
              hitSlop={6}
              className="size-9 rounded-full bg-muted items-center justify-center active:opacity-80"
              accessibilityLabel="Profile menu"
            >
              <Text className="text-base font-bold text-foreground">⋯</Text>
            </Pressable>
          </View>
        </View>

        {/* Billing access banner — shows when trial ended / subscription inactive */}
        <AccessBanner />

        {originalUrl ? (
          <HouseViewer
            originalUrl={originalUrl}
            outputUrl={outputUrl}
            onChoosePhoto={onChoosePhoto}
            busy={busy}
            elapsed={elapsed}
          />
        ) : (
          <PhotoSourceTabs
            onChoosePhoto={onChoosePhoto}
            onPickedFromAddress={(asset) => {
              // Set the picked Street View image as the local photo, then
              // immediately surface the cleanup modal — Street View shots
              // benefit from the AI cleanup (removes foliage, centers house).
              setPhoto(asset);
              setProject(null);
              setViewingId(null);
              setCleanupOpen(true);
            }}
          />
        )}

        {showActionStrip ? (
          <View className="px-3 pt-2 pb-1 flex-row items-center justify-end gap-2 flex-wrap">
            {viewingGen && project ? (
              <>
                <Pressable
                  onPress={() => setDownloadOpen(true)}
                  disabled={busy}
                  className="px-3 py-1.5 rounded-lg bg-muted active:opacity-80"
                >
                  <Text className="text-xs font-medium text-foreground">
                    Download
                  </Text>
                </Pressable>
                <ShareActions
                  generationId={viewingGen.id}
                  shareId={viewingGen.shareId}
                  projectId={project.id}
                />
                {/* Estimates only work for built-in category + option (the
                    /api/estimate route rejects custom categories/options). */}
                {viewingGen.category_id && viewingGen.option_id ? (
                  <Pressable
                    onPress={() => setEstimateOpen(true)}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-lg border border-brand bg-card active:opacity-80"
                  >
                    <Text className="text-xs font-medium text-brand">
                      Estimate
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}
            <Pressable
              onPress={() => setCleanupOpen(true)}
              disabled={!canPreprocess}
              className={`px-3 py-1.5 rounded-lg ${
                !canPreprocess
                  ? "bg-muted opacity-50"
                  : "bg-muted active:opacity-80"
              }`}
            >
              <Text className="text-xs font-medium text-foreground">
                Clean up
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setEnhanceOpen(true)}
              disabled={!canPreprocess}
              className={`px-3 py-1.5 rounded-lg ${
                !canPreprocess
                  ? "bg-muted opacity-50"
                  : "bg-muted active:opacity-80"
              }`}
            >
              <Text className="text-xs font-medium text-foreground">
                Enhance
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* ── Generation history strip ── */}
        {project && (originalUrl || generations.length > 0) ? (
          <GenerationStrip
            originalUrl={project.originalUrl}
            generations={generations}
            viewingId={viewingId}
            onSelect={setViewingId}
            onDelete={(genId) => {
              deleteGeneration.mutate(genId);
              if (viewingId === genId) setViewingId(null);
            }}
          />
        ) : null}

        {/* Configurator: only shown once a photo / project is loaded. Before
            that the PhotoSourceTabs above fills the lower area on its own. */}
        {originalUrl ? (
          <>
            <View className="flex-row border-t border-border bg-background">
              {(["builtin", "custom"] as const).map((m) => {
                const active = m === mode;
                return (
                  <Pressable
                    key={m}
                    onPress={() => !busy && setMode(m)}
                    disabled={busy}
                    className="flex-1 py-2.5"
                  >
                    <Text
                      className={`text-center text-sm font-medium ${
                        active ? "text-brand" : "text-muted-foreground"
                      }`}
                    >
                      {m === "builtin" ? "Built-in" : "Custom prompt"}
                    </Text>
                    <View
                      className={`h-0.5 mt-2 mx-6 ${
                        active ? "bg-brand" : "bg-transparent"
                      }`}
                    />
                  </Pressable>
                );
              })}
            </View>

            {mode === "builtin" ? (
              <CategoryPicker
                apiBase={API_BASE}
                selectedCategoryId={categoryId}
                selectedCustomCategoryId={customCategoryId}
                selectedOptionId={optionId}
                onSelectCategory={(id) => {
                  setCategoryId(id);
                  setCustomCategoryId(null);
                  setOptionId(null);
                }}
                onSelectCustomCategory={(id) => {
                  setCustomCategoryId(id);
                  setCategoryId(null);
                  setOptionId(null);
                }}
                onSelectOption={setOptionId}
                disabled={busy}
                hiddenCategoryIds={categoriesData.data?.hiddenCategoryIds}
                hiddenOptionKeys={categoriesData.data?.hiddenOptionKeys}
                customCategories={categoriesData.data?.customCategories}
                customOptions={categoriesData.data?.customOptions}
              />
            ) : (
              <CustomPromptPanel
                value={customPrompt}
                onChange={setCustomPrompt}
                disabled={busy}
              />
            )}

            <GenerateButton
              disabled={!canGenerate}
              busy={busy}
              elapsed={elapsed}
              onPress={onGenerate}
            />
            <GenerateCaption />
          </>
        ) : null}
      </KeyboardAvoidingView>

      <CleanupModal
        visible={cleanupOpen}
        photoUri={photo?.uri ?? null}
        photoMimeType={photo?.mimeType ?? "image/jpeg"}
        projectId={photo ? null : project?.id ?? null}
        onClose={() => setCleanupOpen(false)}
        onCommitted={(out) => {
          setProject({
            id: out.projectId,
            name: out.projectName || "Untitled",
            originalUrl: out.originalUrl,
          });
          setPhoto(null);
          setViewingId(null);
          generationsQuery.refetch();
        }}
      />

      <EnhanceModal
        visible={enhanceOpen}
        photoUri={photo?.uri ?? null}
        photoMimeType={photo?.mimeType ?? "image/jpeg"}
        projectId={photo ? null : project?.id ?? null}
        onClose={() => setEnhanceOpen(false)}
        onCommitted={(out) => {
          setProject({
            id: out.projectId,
            name: out.projectName || "Untitled",
            originalUrl: out.originalUrl,
          });
          setPhoto(null);
          setViewingId(null);
          generationsQuery.refetch();
        }}
      />

      <ProjectsSheet
        visible={projectsOpen}
        selectedProjectId={project?.id ?? null}
        onClose={() => setProjectsOpen(false)}
        onSelectProject={onSelectProject}
        onNewProject={onNewProject}
      />

      {viewingGen ? (
        <DownloadMenu
          visible={downloadOpen}
          generationId={viewingGen.id}
          outputUrl={viewingGen.outputUrl}
          estimateAvailable={!!(viewingGen.category_id && viewingGen.option_id)}
          onClose={() => setDownloadOpen(false)}
        />
      ) : null}

      {viewingGen ? (
        <EstimateModal
          visible={estimateOpen}
          generationId={viewingGen.id}
          onClose={() => setEstimateOpen(false)}
        />
      ) : null}

      <ProfileMenu
        visible={profileOpen}
        onClose={() => setProfileOpen(false)}
      />

      <AIConsentModal
        visible={consentVisible}
        onAccept={async () => {
          setConsentVisible(false);
          await recordAIConsent();
          await runGenerate();
        }}
        onCancel={() => setConsentVisible(false)}
      />
    </SafeAreaView>
  );
}
