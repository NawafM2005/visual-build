import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert } from "react-native";

import { apiFetch, type ApiError } from "./api";
import type {
  GetProjectGenerationsResponse,
  GetProjectsResponse,
  ProjectListItem,
  UpdateProjectResponse,
} from "@shared/api-types";

const PROJECTS_QK = ["projects"] as const;
const generationsQK = (projectId: string) => ["generations", projectId] as const;

function showError(prefix: string, err: unknown) {
  const e = err as ApiError | { message?: string } | undefined;
  const msg =
    (e as ApiError)?.error ??
    (e as { message?: string })?.message ??
    "Try again in a moment.";
  Alert.alert(prefix, msg);
}

export function useProjects() {
  return useQuery({
    queryKey: PROJECTS_QK,
    queryFn: () => apiFetch<GetProjectsResponse>("/api/projects?limit=50"),
  });
}

export function useProjectGenerations(projectId: string | null | undefined) {
  return useQuery({
    queryKey: projectId ? generationsQK(projectId) : ["generations", "none"],
    enabled: !!projectId,
    queryFn: () =>
      apiFetch<GetProjectGenerationsResponse>(
        `/api/projects/${projectId}/generations`,
      ),
  });
}

// Optimistic rename — patches the cached project list before the server
// responds. Rolls back on error.
export function useRenameProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; name: string }) =>
      apiFetch<UpdateProjectResponse>(`/api/projects/${args.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: args.name }),
      }),
    onMutate: async (args) => {
      await qc.cancelQueries({ queryKey: PROJECTS_QK });
      const previous = qc.getQueryData<GetProjectsResponse>(PROJECTS_QK);
      if (previous) {
        qc.setQueryData<GetProjectsResponse>(
          PROJECTS_QK,
          previous.map((p) => (p.id === args.id ? { ...p, name: args.name } : p)),
        );
      }
      return { previous };
    },
    onError: (err, _args, ctx) => {
      if (ctx?.previous) qc.setQueryData(PROJECTS_QK, ctx.previous);
      showError("Couldn't rename project", err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: PROJECTS_QK }),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: true } | null>(`/api/projects/${id}`, { method: "DELETE" }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: PROJECTS_QK });
      const previous = qc.getQueryData<GetProjectsResponse>(PROJECTS_QK);
      if (previous) {
        qc.setQueryData<GetProjectsResponse>(
          PROJECTS_QK,
          previous.filter((p) => p.id !== id),
        );
      }
      return { previous };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(PROJECTS_QK, ctx.previous);
      showError("Couldn't delete project", err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: PROJECTS_QK }),
  });
}

export function useDeleteGeneration(projectId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (generationId: string) =>
      apiFetch<{ ok: true } | null>(`/api/generations/${generationId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      if (projectId) {
        qc.invalidateQueries({ queryKey: generationsQK(projectId) });
      }
      qc.invalidateQueries({ queryKey: PROJECTS_QK });
    },
    onError: (err) => showError("Couldn't delete generation", err),
  });
}

export type { ProjectListItem };
