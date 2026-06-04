// Seed/cleanup helpers used by both Playwright fixtures and Vitest API tests.
// All operations use the service-role admin client — bypass RLS, scoped to
// whichever business id you pass in.

import { randomUUID } from "node:crypto";
import { createAdminClient } from "./supa";

export type SeededProject = {
  id: string;
  name: string;
  businessId: string;
};

export async function createTestProject(
  businessId: string,
  opts: { originalPath?: string } = {},
): Promise<SeededProject> {
  const admin = createAdminClient();
  const id = randomUUID();
  const name = `e2e-project-${Date.now()}`;
  const { error } = await admin.from("projects").insert({
    id,
    business_id: businessId,
    name,
    original_image_path:
      opts.originalPath ?? `seed/${businessId}/${id}.jpg`,
  });
  if (error) throw new Error(`createTestProject: ${error.message}`);
  return { id, name, businessId };
}

export async function deleteTestProject(id: string): Promise<void> {
  const admin = createAdminClient();
  // generations + shares fall in cascade-or-cleanup order depending on FKs.
  await admin.from("shares").delete().eq("project_id", id);
  await admin.from("generations").delete().eq("project_id", id);
  await admin.from("projects").delete().eq("id", id);
}

export async function cleanupBusinessE2EProjects(
  businessId: string,
): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("projects")
    .select("id")
    .eq("business_id", businessId)
    .like("name", "e2e-project-%");
  if (error) throw error;
  for (const row of data ?? []) await deleteTestProject(row.id as string);
  return (data ?? []).length;
}

export async function getMonthlyUsage(businessId: string): Promise<number> {
  const admin = createAdminClient();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { data } = await admin
    .from("monthly_usage")
    .select("used")
    .eq("business_id", businessId)
    .gte("month_start", monthStart.toISOString().slice(0, 10));
  return (data ?? []).reduce((sum, r) => sum + ((r.used as number) ?? 0), 0);
}

// ── Cross-tenant fixture helpers ─────────────────────────────────────────────
// Cheap rows that just exist so we can probe ownership checks. They are NEVER
// referenced by Gemini / storage flows, so fake paths are fine.

export type SeededGeneration = { id: string; projectId: string };
export async function createTestGeneration(
  businessId: string,
): Promise<SeededGeneration> {
  const admin = createAdminClient();
  const project = await createTestProject(businessId);
  const id = randomUUID();
  const { error } = await admin.from("generations").insert({
    id,
    project_id: project.id,
    business_id: businessId,
    category_id: "roof",
    option_id: "charcoal-architectural",
    output_image_path: `seed/${businessId}/${id}.jpg`,
  });
  if (error) throw new Error(`createTestGeneration: ${error.message}`);
  return { id, projectId: project.id };
}

export async function createTestShare(
  businessId: string,
  generationId: string,
): Promise<{ id: string }> {
  const admin = createAdminClient();
  const id = randomUUID();
  const { error } = await admin.from("shares").insert({
    id,
    generation_id: generationId,
    business_id: businessId,
    is_public: true,
  });
  if (error) throw new Error(`createTestShare: ${error.message}`);
  return { id };
}

export async function createTestCustomOption(
  businessId: string,
  categoryId = "roof",
): Promise<{ id: string }> {
  const admin = createAdminClient();
  const id = randomUUID();
  const { error } = await admin.from("custom_options").insert({
    id,
    business_id: businessId,
    category_id: categoryId,
    label: `e2e-opt-${Date.now()}`,
    reference_image_path: `seed/${businessId}/refs/${id}.jpg`,
  });
  if (error) throw new Error(`createTestCustomOption: ${error.message}`);
  return { id };
}

export async function createTestCustomCategory(
  businessId: string,
): Promise<{ id: string }> {
  const admin = createAdminClient();
  const id = randomUUID();
  const label = `e2e-cat-${Date.now()}`;
  const { error } = await admin.from("custom_categories").insert({
    id,
    business_id: businessId,
    label,
    target_description: "e2e seed target",
    preserve_hints: "e2e seed preserve",
  });
  if (error) throw new Error(`createTestCustomCategory: ${error.message}`);
  return { id };
}

export async function deleteTestRow(
  table: "generations" | "shares" | "custom_options" | "custom_categories",
  id: string,
): Promise<void> {
  const admin = createAdminClient();
  await admin.from(table).delete().eq("id", id);
}
