// Quote estimator. Loads a saved generation, calls a vision model to estimate
// the surface area of the edited material, runs the pricing engine, and caches
// the result in the `estimates` table keyed by (generation_id, country). Re-
// requesting the same combo returns the cached row instantly.

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { estimateSurfaceAreaSqFt } from "@/lib/area-estimator";
import { estimateForCategory } from "@/lib/pricing-tables";
import type { Estimate } from "@/lib/pricing-tables/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);

function isCategoryId(v: string | null): v is CategoryId {
  return v != null && (CATEGORY_IDS as readonly string[]).includes(v);
}

type Body = {
  generationId?: string;
  country?: string;
};

export async function POST(req: Request) {
  // ── Auth ────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();
  if (!bizUser) {
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });
  }
  const businessId = bizUser.business_id;

  // ── Input ───────────────────────────────────────────────────────────────
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { generationId, country } = body;
  if (!generationId || typeof generationId !== "string") {
    return NextResponse.json({ error: "Missing generationId" }, { status: 400 });
  }
  if (country !== "US" && country !== "CA") {
    return NextResponse.json({ error: "country must be 'US' or 'CA'" }, { status: 400 });
  }

  // ── Cache lookup ────────────────────────────────────────────────────────
  const { data: cached } = await supabase
    .from("estimates")
    .select("area_sq_ft, confidence, materials_json, labor_low, labor_high, total_low, total_high, currency")
    .eq("generation_id", generationId)
    .eq("country", country)
    .maybeSingle();

  if (cached) {
    const estimate: Estimate = {
      currency: cached.currency as "USD" | "CAD",
      areaSqFt: Number(cached.area_sq_ft),
      materials: cached.materials_json as Estimate["materials"],
      laborLow: Number(cached.labor_low),
      laborHigh: Number(cached.labor_high),
      totalLow: Number(cached.total_low),
      totalHigh: Number(cached.total_high),
    };
    return NextResponse.json({
      estimate,
      confidence: cached.confidence as "normal" | "low",
      cached: true,
    });
  }

  // ── Load generation + verify ownership ──────────────────────────────────
  const { data: gen, error: genErr } = await supabase
    .from("generations")
    .select("id, category_id, custom_category_id, option_id, output_image_path")
    .eq("id", generationId)
    .eq("business_id", businessId)
    .single();

  if (genErr || !gen) {
    return NextResponse.json({ error: "Generation not found" }, { status: 404 });
  }

  if (gen.custom_category_id) {
    return NextResponse.json(
      { error: "Estimates are not yet available for custom categories" },
      { status: 400 },
    );
  }

  if (!isCategoryId(gen.category_id) || !gen.option_id) {
    return NextResponse.json({ error: "Generation is missing category/option" }, { status: 400 });
  }

  // ── Download output image (admin client bypasses RLS on storage) ───────
  const admin = createAdminClient();
  const { data: file, error: dlErr } = await admin.storage
    .from("generations")
    .download(gen.output_image_path);

  if (dlErr || !file) {
    return NextResponse.json({ error: "Failed to load generated image" }, { status: 502 });
  }
  const imageBuffer = Buffer.from(await file.arrayBuffer());

  // ── Estimate area, then price ───────────────────────────────────────────
  const areaSignal = AbortSignal.any([req.signal, AbortSignal.timeout(45_000)]);
  const { areaSqFt, confidence } = await estimateSurfaceAreaSqFt(
    imageBuffer,
    "image/jpeg",
    gen.category_id,
    areaSignal,
  );

  const result = estimateForCategory(gen.category_id, gen.option_id, areaSqFt, country);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  // ── Persist (admin client; RLS already enforced ownership of generation) ─
  const { error: insErr } = await admin.from("estimates").insert({
    generation_id: gen.id,
    business_id: businessId,
    country,
    area_sq_ft: result.areaSqFt,
    confidence,
    materials_json: result.materials,
    labor_low: result.laborLow,
    labor_high: result.laborHigh,
    total_low: result.totalLow,
    total_high: result.totalHigh,
    currency: result.currency,
  });

  if (insErr) {
    console.error("[/api/estimate] insert failed:", insErr.message);
    // Don't fail the request — caller still gets the estimate, just no cache.
  }

  return NextResponse.json({ estimate: result, confidence, cached: false });
}
