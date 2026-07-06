import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAdmin } from "@/lib/admin-auth";
import { getCachedSignedUrl } from "@/lib/db/signed-url-cache";
import { CATEGORIES } from "@/lib/categories";

export const runtime = "nodejs";

const LIMIT = 60;

export type AdminGenerationThumb = {
  id: string;
  outputUrl: string;
  categoryLabel: string;
  optionLabel: string;
  memberEmail: string;
  createdAt: string;
};

// Read-only gallery of a business's most recent generations for the admin panel.
// Service-role (bypasses RLS); lazy-loaded per business so signed URLs are only
// minted for the one the operator opened.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.res;

  const { id: businessId } = await ctx.params;
  if (!businessId) return NextResponse.json({ error: "businessId is required" }, { status: 400 });

  const admin = createAdminClient();

  const { data: gens } = await admin
    .from("generations")
    .select("id, category_id, custom_category_id, option_id, custom_option_id, custom_prompt_text, output_image_path, created_by, created_at")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(LIMIT);

  if (!gens?.length) return NextResponse.json({ generations: [] });

  // Resolve custom option/category labels + member emails in bulk.
  const [{ data: customOpts }, { data: customCats }, { data: authUsers }] = await Promise.all([
    admin.from("custom_options").select("id, label").eq("business_id", businessId),
    admin.from("custom_categories").select("id, label").eq("business_id", businessId),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const customOptLabel = new Map((customOpts ?? []).map((o) => [o.id as string, o.label as string]));
  const customCatLabel = new Map((customCats ?? []).map((c) => [c.id as string, c.label as string]));
  const emailMap = new Map((authUsers?.users ?? []).map((u) => [u.id, u.email ?? "—"]));

  function categoryLabel(g: { category_id: string | null; custom_category_id: string | null; custom_prompt_text: string | null }): string {
    if (g.custom_category_id) return customCatLabel.get(g.custom_category_id) ?? "Custom category";
    if (g.category_id) return CATEGORIES.find((c) => c.id === g.category_id)?.label ?? g.category_id;
    if (g.custom_prompt_text) return "Custom prompt";
    return "—";
  }
  function optionLabel(g: { category_id: string | null; option_id: string | null; custom_option_id: string | null; custom_prompt_text: string | null }): string {
    if (g.custom_prompt_text) return "Custom prompt";
    if (g.custom_option_id) return customOptLabel.get(g.custom_option_id) ?? "Custom option";
    if (!g.option_id) return "";
    if (!g.category_id) return g.option_id;
    return CATEGORIES.find((c) => c.id === g.category_id)?.options.find((o) => o.id === g.option_id)?.label ?? g.option_id;
  }

  const generations: AdminGenerationThumb[] = await Promise.all(
    gens.map(async (g) => ({
      id: g.id as string,
      outputUrl: await getCachedSignedUrl(admin, "generations", g.output_image_path as string),
      categoryLabel: categoryLabel(g),
      optionLabel: optionLabel(g),
      memberEmail: g.created_by ? emailMap.get(g.created_by as string) ?? "—" : "—",
      createdAt: g.created_at as string,
    })),
  );

  return NextResponse.json({ generations });
}
