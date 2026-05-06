import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type CustomOption = {
  id: string;
  categoryId: string | null;        // built-in id when nonnull
  customCategoryId: string | null;  // custom category UUID when nonnull
  label: string;
  description: string | null;
  referenceImagePath: string;
  referenceImageUrl: string; // 1-hour signed URL
  isActive: boolean;
  created_at: string;
};

export type CustomCategory = {
  id: string;
  label: string;
  targetDescription: string;
  preserveHints: string;
  isActive: boolean;
  created_at: string;
};

export type ProjectRecord = {
  id: string;
  name: string;
  originalUrl: string;
  generationCount: number;
  created_at: string;
};

export type GenerationRecord = {
  id: string;
  category_id: string | null;
  custom_category_id: string | null;
  option_id: string | null;
  custom_option_id: string | null;
  custom_prompt_text: string | null;
  outputUrl: string;
  created_at: string;
  shareId: string | null;
  shareViewCount: number | null;
};

const SIGNED_URL_TTL = 3600; // 1 hour

export async function getRecentProjects(
  businessId: string,
  limit = 10,
): Promise<ProjectRecord[]> {
  const supabase = await createClient();

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, original_image_path, created_at")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (!projects?.length) return [];

  const admin = createAdminClient();

  return Promise.all(
    projects.map(async (p) => {
      const [{ data: urlData }, { count }] = await Promise.all([
        // Admin client bypasses storage RLS — reliable for server-side signed URLs
        admin.storage
          .from("house-photos")
          .createSignedUrl(p.original_image_path, SIGNED_URL_TTL),
        supabase
          .from("generations")
          .select("id", { count: "exact", head: true })
          .eq("project_id", p.id),
      ]);

      return {
        id: p.id,
        name: p.name,
        originalUrl: urlData?.signedUrl ?? "",
        generationCount: count ?? 0,
        created_at: p.created_at,
      };
    }),
  );
}

export async function getProjectGenerations(
  projectId: string,
): Promise<GenerationRecord[]> {
  const supabase = await createClient();

  const { data: generations } = await supabase
    .from("generations")
    .select("id, category_id, custom_category_id, option_id, custom_option_id, custom_prompt_text, output_image_path, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (!generations?.length) return [];

  // Fetch active shares for these generations in one query
  const genIds = generations.map((g) => g.id);
  const { data: shares } = await supabase
    .from("shares")
    .select("id, generation_id, view_count")
    .in("generation_id", genIds)
    .eq("is_public", true);

  const shareByGenId = new Map(
    (shares ?? []).map((s) => [
      s.generation_id as string,
      { id: s.id as string, viewCount: (s.view_count as number) ?? 0 },
    ]),
  );

  const admin = createAdminClient();

  return Promise.all(
    generations.map(async (g) => {
      const { data: urlData } = await admin.storage
        .from("generations")
        .createSignedUrl(g.output_image_path, SIGNED_URL_TTL);

      return {
        id: g.id,
        category_id: g.category_id,
        custom_category_id: g.custom_category_id,
        option_id: g.option_id,
        custom_option_id: g.custom_option_id,
        custom_prompt_text: g.custom_prompt_text,
        outputUrl: urlData?.signedUrl ?? "",
        created_at: g.created_at,
        shareId: shareByGenId.get(g.id)?.id ?? null,
        shareViewCount: shareByGenId.get(g.id)?.viewCount ?? null,
      };
    }),
  );
}

export async function getMonthlyGenerationCount(
  businessId: string,
): Promise<number> {
  const supabase = await createClient();

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const { count } = await supabase
    .from("generations")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .gte("created_at", startOfMonth.toISOString());

  return count ?? 0;
}

export async function getLastMonthGenerationCount(
  businessId: string,
): Promise<number> {
  const supabase = await createClient();

  const startOfLastMonth = new Date();
  startOfLastMonth.setUTCDate(1);
  startOfLastMonth.setUTCHours(0, 0, 0, 0);
  startOfLastMonth.setUTCMonth(startOfLastMonth.getUTCMonth() - 1);

  const startOfThisMonth = new Date();
  startOfThisMonth.setUTCDate(1);
  startOfThisMonth.setUTCHours(0, 0, 0, 0);

  const { count } = await supabase
    .from("generations")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .gte("created_at", startOfLastMonth.toISOString())
    .lt("created_at", startOfThisMonth.toISOString());

  return count ?? 0;
}

export type EmployeeUsage = {
  userId: string;
  email: string;
  role: string;
  generationsThisMonth: number;
};

export async function getEmployeeUsage(
  businessId: string,
): Promise<EmployeeUsage[]> {
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: businessUsers } = await supabase
    .from("business_users")
    .select("user_id, role")
    .eq("business_id", businessId);

  if (!businessUsers?.length) return [];

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const { data: genRows } = await supabase
    .from("generations")
    .select("created_by")
    .eq("business_id", businessId)
    .gte("created_at", startOfMonth.toISOString());

  const countMap = new Map<string, number>();
  for (const g of genRows ?? []) {
    if (g.created_by) {
      countMap.set(g.created_by, (countMap.get(g.created_by) ?? 0) + 1);
    }
  }

  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const emailMap = new Map(users.map((u) => [u.id, u.email ?? ""]));

  return businessUsers
    .map((bu) => ({
      userId: bu.user_id,
      email: emailMap.get(bu.user_id) ?? bu.user_id,
      role: bu.role as string,
      generationsThisMonth: countMap.get(bu.user_id) ?? 0,
    }))
    .sort((a, b) => b.generationsThisMonth - a.generationsThisMonth);
}

// Returns category_ids that are hidden for this business
export async function getHiddenCategories(businessId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hidden_categories")
    .select("category_id")
    .eq("business_id", businessId);
  return (data ?? []).map((r) => r.category_id as string);
}

// Returns { categoryId, optionId } pairs hidden for this business
export async function getHiddenOptions(
  businessId: string,
): Promise<{ categoryId: string; optionId: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hidden_options")
    .select("category_id, option_id")
    .eq("business_id", businessId);
  return (data ?? []).map((r) => ({
    categoryId: r.category_id as string,
    optionId: r.option_id as string,
  }));
}

// Returns active custom options for this business (with signed URLs)
export async function getCustomOptions(businessId: string): Promise<CustomOption[]> {
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data } = await supabase
    .from("custom_options")
    .select("id, category_id, custom_category_id, label, description, reference_image_path, is_active, created_at")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (!data?.length) return [];

  return Promise.all(
    data.map(async (row) => {
      const { data: urlData } = await admin.storage
        .from("custom-references")
        .createSignedUrl(row.reference_image_path, SIGNED_URL_TTL);

      return {
        id: row.id as string,
        categoryId: (row.category_id ?? null) as string | null,
        customCategoryId: (row.custom_category_id ?? null) as string | null,
        label: row.label as string,
        description: (row.description ?? null) as string | null,
        referenceImagePath: row.reference_image_path as string,
        referenceImageUrl: urlData?.signedUrl ?? "",
        isActive: row.is_active as boolean,
        created_at: row.created_at as string,
      };
    }),
  );
}

// Returns active custom categories for this business
export async function getCustomCategories(businessId: string): Promise<CustomCategory[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("custom_categories")
    .select("id, label, target_description, preserve_hints, is_active, created_at")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  return (data ?? []).map((row) => ({
    id: row.id as string,
    label: row.label as string,
    targetDescription: row.target_description as string,
    preserveHints: row.preserve_hints as string,
    isActive: row.is_active as boolean,
    created_at: row.created_at as string,
  }));
}
