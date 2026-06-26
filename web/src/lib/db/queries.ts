import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCachedSignedUrl } from "@/lib/db/signed-url-cache";
import { CATEGORIES } from "@/lib/categories";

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
  isHidden: boolean;
  created_at: string;
};

export type ProjectRecord = {
  id: string;
  name: string;
  originalUrl: string;
  generationCount: number;
  creatorLabel: string | null;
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

// Note: the actual signed-URL lifetime used at sign time lives inside
// signed-url-cache.ts. This module just hands paths to the cache helper.
// (Kept as a label so older diffs reading this file have context.)

// First day of the current UTC month (offsetMonths=-1 → previous month, etc.) as YYYY-MM-DD.
function monthStartIso(offsetMonths = 0): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() + offsetMonths);
  return d.toISOString().slice(0, 10);
}

export async function getRecentProjects(
  businessId: string,
  limit = 10,
): Promise<ProjectRecord[]> {
  const supabase = await createClient();

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, original_image_path, created_at, created_by")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (!projects?.length) return [];

  const admin = createAdminClient();

  // Map creator user IDs to a display label (name when set, else email).
  const creatorIds = Array.from(
    new Set(projects.map((p) => p.created_by).filter((id): id is string => !!id)),
  );
  const labelMap = new Map<string, string>();
  if (creatorIds.length > 0) {
    const { data: bus } = await admin
      .from("business_users")
      .select("user_id, name")
      .in("user_id", creatorIds);
    const nameMap = new Map<string, string | null>(
      (bus ?? []).map((b: { user_id: string; name: string | null }) => [b.user_id, b.name]),
    );
    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const emailMap = new Map(users.map((u) => [u.id, u.email ?? ""]));
    for (const id of creatorIds) {
      const name = nameMap.get(id)?.trim();
      labelMap.set(id, name || emailMap.get(id) || "");
    }
  }

  return Promise.all(
    projects.map(async (p) => {
      const [originalUrl, { count }] = await Promise.all([
        // Admin client bypasses storage RLS — reliable for server-side signed URLs
        getCachedSignedUrl(admin, "house-photos", p.original_image_path),
        supabase
          .from("generations")
          .select("id", { count: "exact", head: true })
          .eq("project_id", p.id),
      ]);

      return {
        id: p.id,
        name: p.name,
        originalUrl,
        generationCount: count ?? 0,
        creatorLabel: p.created_by ? labelMap.get(p.created_by) ?? null : null,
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
      const outputUrl = await getCachedSignedUrl(admin, "generations", g.output_image_path);

      return {
        id: g.id,
        category_id: g.category_id,
        custom_category_id: g.custom_category_id,
        option_id: g.option_id,
        custom_option_id: g.custom_option_id,
        custom_prompt_text: g.custom_prompt_text,
        outputUrl,
        created_at: g.created_at,
        shareId: shareByGenId.get(g.id)?.id ?? null,
        shareViewCount: shareByGenId.get(g.id)?.viewCount ?? null,
      };
    }),
  );
}

// Sums the monthly_usage counter for a business across all members.
// Tamper-proof: independent of the generations table (which can be deleted).
async function sumMonthlyUsage(businessId: string, monthStart: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("monthly_usage")
    .select("used")
    .eq("business_id", businessId)
    .eq("month_start", monthStart);
  return (data ?? []).reduce((acc, r) => acc + ((r as { used: number }).used ?? 0), 0);
}

export async function getMonthlyGenerationCount(
  businessId: string,
): Promise<number> {
  return sumMonthlyUsage(businessId, monthStartIso());
}

export async function getLastMonthGenerationCount(
  businessId: string,
): Promise<number> {
  return sumMonthlyUsage(businessId, monthStartIso(-1));
}

export type BusinessBillingInfo = {
  name: string;
  plan: string;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  monthlyGenerationCap: number;
  createdAt: string | null;
};

// Billing/trial details for the current business. RLS lets owners + members
// read their own business row.
export async function getBusinessBillingInfo(
  businessId: string,
): Promise<BusinessBillingInfo | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select("name, plan, subscription_status, trial_ends_at, monthly_generation_cap, created_at")
    .eq("id", businessId)
    .single();
  if (!data) return null;
  return {
    name: data.name,
    plan: data.plan,
    subscriptionStatus: data.subscription_status,
    trialEndsAt: data.trial_ends_at,
    monthlyGenerationCap: data.monthly_generation_cap,
    createdAt: data.created_at,
  };
}

export type EmployeeUsage = {
  userId: string;
  name: string | null;
  email: string;
  role: string;
  generationsThisMonth: number;
};

export type BusinessTeam = {
  businessId: string;
  businessName: string;
  cap: number;
  generationsThisMonth: number;
  members: EmployeeUsage[];
};

// Admin-only view: every business and its members, with per-member generation counts.
export async function getAllBusinessTeams(): Promise<BusinessTeam[]> {
  const admin = createAdminClient();

  const { data: businesses } = await admin
    .from("businesses")
    .select("id, name, monthly_generation_cap")
    .order("created_at", { ascending: false });

  if (!businesses?.length) return [];

  const { data: bizUsers } = await admin
    .from("business_users")
    .select("user_id, business_id, role, name");

  const { data: usageRows } = await admin
    .from("monthly_usage")
    .select("business_id, user_id, used")
    .eq("month_start", monthStartIso());

  const genByBiz = new Map<string, number>();
  const genByUser = new Map<string, number>();
  for (const row of usageRows ?? []) {
    const r = row as { business_id: string; user_id: string; used: number };
    genByBiz.set(r.business_id, (genByBiz.get(r.business_id) ?? 0) + r.used);
    genByUser.set(r.user_id, (genByUser.get(r.user_id) ?? 0) + r.used);
  }

  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const emailMap = new Map(users.map((u) => [u.id, u.email ?? ""]));

  return businesses.map((biz) => {
    const memberRows = (bizUsers ?? []).filter((bu) => bu.business_id === biz.id);
    const members: EmployeeUsage[] = memberRows
      .map((bu) => ({
        userId: bu.user_id,
        name: (bu as { name?: string | null }).name ?? null,
        email: emailMap.get(bu.user_id) ?? bu.user_id,
        role: bu.role as string,
        generationsThisMonth: genByUser.get(bu.user_id) ?? 0,
      }))
      .sort((a, b) => {
        if (b.generationsThisMonth !== a.generationsThisMonth) {
          return b.generationsThisMonth - a.generationsThisMonth;
        }
        if (a.role === "owner" && b.role !== "owner") return -1;
        if (b.role === "owner" && a.role !== "owner") return 1;
        return 0;
      });
    return {
      businessId: biz.id,
      businessName: biz.name,
      cap: biz.monthly_generation_cap,
      generationsThisMonth: genByBiz.get(biz.id) ?? 0,
      members,
    };
  });
}

export async function getEmployeeUsage(
  businessId: string,
): Promise<EmployeeUsage[]> {
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: businessUsers } = await supabase
    .from("business_users")
    .select("user_id, role, name")
    .eq("business_id", businessId);

  if (!businessUsers?.length) return [];

  const { data: usageRows } = await supabase
    .from("monthly_usage")
    .select("user_id, used")
    .eq("business_id", businessId)
    .eq("month_start", monthStartIso());

  const countMap = new Map<string, number>();
  for (const row of usageRows ?? []) {
    const r = row as { user_id: string; used: number };
    countMap.set(r.user_id, (countMap.get(r.user_id) ?? 0) + r.used);
  }

  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const emailMap = new Map(users.map((u) => [u.id, u.email ?? ""]));

  return businessUsers
    .map((bu) => ({
      userId: bu.user_id,
      name: (bu as { name?: string | null }).name ?? null,
      email: emailMap.get(bu.user_id) ?? bu.user_id,
      role: bu.role as string,
      generationsThisMonth: countMap.get(bu.user_id) ?? 0,
    }))
    .sort((a, b) => {
      if (b.generationsThisMonth !== a.generationsThisMonth) {
        return b.generationsThisMonth - a.generationsThisMonth;
      }
      // Owners ranked above members on ties.
      if (a.role === "owner" && b.role !== "owner") return -1;
      if (b.role === "owner" && a.role !== "owner") return 1;
      return 0;
    });
}

// ── Usage analytics ───────────────────────────────────────────────────────

export type MonthlyUsagePoint = { monthStart: string; label: string; count: number };

// Generations per month over the last `months` calendar months (oldest→newest),
// summed from the tamper-proof monthly_usage counter. Missing months are 0-filled
// so the trend chart shows a continuous run of months.
export async function getMonthlyUsageTrend(
  businessId: string,
  months = 12,
): Promise<MonthlyUsagePoint[]> {
  const supabase = await createClient();
  const earliest = monthStartIso(-(months - 1));
  const { data } = await supabase
    .from("monthly_usage")
    .select("month_start, used")
    .eq("business_id", businessId)
    .gte("month_start", earliest);

  const sums = new Map<string, number>();
  for (const row of data ?? []) {
    const r = row as { month_start: string; used: number };
    sums.set(r.month_start, (sums.get(r.month_start) ?? 0) + (r.used ?? 0));
  }

  const points: MonthlyUsagePoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const ms = monthStartIso(-i);
    points.push({
      monthStart: ms,
      label: new Date(`${ms}T00:00:00Z`).toLocaleString("en-US", {
        month: "short",
        timeZone: "UTC",
      }),
      count: sums.get(ms) ?? 0,
    });
  }
  return points;
}

export type DailyGenerationPoint = { day: string; label: string; count: number };

// Per-day generation counts for the given month, from the generations table.
// Reflects non-deleted generations (rows can be deleted), so this is a view of
// recent activity rather than the billing-grade monthly_usage counter.
export async function getDailyGenerationCounts(
  businessId: string,
  monthStart: string = monthStartIso(),
): Promise<DailyGenerationPoint[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("generations")
    .select("created_at")
    .eq("business_id", businessId)
    .gte("created_at", `${monthStart}T00:00:00Z`);

  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const day = (row as { created_at: string }).created_at.slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }

  // Fill every day from the month start through today (current month) or the
  // month's last day (a past month), so the bar chart has no gaps.
  const start = new Date(`${monthStart}T00:00:00Z`);
  const isCurrentMonth = monthStart === monthStartIso();
  const end = isCurrentMonth
    ? new Date()
    : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
  const points: DailyGenerationPoint[] = [];
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    points.push({ day: iso, label: String(d.getUTCDate()), count: counts.get(iso) ?? 0 });
  }
  return points;
}

export type CategoryUsagePoint = { label: string; count: number };

// Generation counts grouped by category for the given month. Built-in categories
// resolve to their display label; custom categories and freeform prompts bucket
// into "Custom". Sorted by count descending.
export async function getCategoryBreakdown(
  businessId: string,
  monthStart: string = monthStartIso(),
): Promise<CategoryUsagePoint[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("generations")
    .select("category_id")
    .eq("business_id", businessId)
    .gte("created_at", `${monthStart}T00:00:00Z`);

  const labelById = new Map<string, string>(CATEGORIES.map((c) => [c.id, c.label]));
  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const catId = (row as { category_id: string | null }).category_id;
    const label = (catId && labelById.get(catId)) || "Custom";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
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
      const referenceImageUrl = await getCachedSignedUrl(
        admin,
        "custom-references",
        row.reference_image_path as string,
      );

      return {
        id: row.id as string,
        categoryId: (row.category_id ?? null) as string | null,
        customCategoryId: (row.custom_category_id ?? null) as string | null,
        label: row.label as string,
        description: (row.description ?? null) as string | null,
        referenceImagePath: row.reference_image_path as string,
        referenceImageUrl,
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
    .select("id, label, target_description, preserve_hints, is_active, is_hidden, created_at")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  return (data ?? []).map((row) => ({
    id: row.id as string,
    label: row.label as string,
    targetDescription: row.target_description as string,
    preserveHints: row.preserve_hints as string,
    isActive: row.is_active as boolean,
    isHidden: ((row as { is_hidden?: boolean }).is_hidden ?? false),
    created_at: row.created_at as string,
  }));
}
