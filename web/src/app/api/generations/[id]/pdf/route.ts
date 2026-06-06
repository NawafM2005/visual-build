import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATEGORIES } from "@/lib/categories";
import { buildBeforeAfterPdf } from "@/lib/pdf/before-after";
import type { Estimate } from "@/lib/pricing-tables/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const SIGNED_URL_TTL = 600;

// GET /api/generations/[id]/pdf
// Returns the before/after PDF bytes for a single generation.
// Mobile downloads this via apiFetch and opens via the native share sheet.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: generationId } = await params;
  const url = new URL(req.url);
  const wantEstimate = url.searchParams.get("estimate") === "1";
  const estimateCountry = url.searchParams.get("country");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id, businesses(name)")
    .eq("user_id", user.id)
    .single();
  if (!bizUser) {
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });
  }
  const businessId = bizUser.business_id as string;
  const businessRow = (
    Array.isArray(bizUser.businesses) ? bizUser.businesses[0] : bizUser.businesses
  ) as { name?: string } | null | undefined;
  const businessName = businessRow?.name ?? "Your Business";

  // Generation + project + category resolution.
  const { data: gen } = await supabase
    .from("generations")
    .select(
      "id, project_id, category_id, custom_category_id, option_id, custom_option_id, custom_prompt_text, output_image_path",
    )
    .eq("id", generationId)
    .eq("business_id", businessId)
    .single();
  if (!gen) {
    return NextResponse.json({ error: "Generation not found" }, { status: 404 });
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id, name, original_image_path")
    .eq("id", gen.project_id as string)
    .eq("business_id", businessId)
    .single();
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Resolve category + option labels (built-in or custom).
  let categoryLabel = "Home";
  let optionLabel = "Update";
  if (gen.category_id && gen.option_id) {
    const cat = CATEGORIES.find((c) => c.id === gen.category_id);
    categoryLabel = cat?.label ?? (gen.category_id as string);
    const opt = cat?.options.find((o) => o.id === gen.option_id);
    optionLabel = opt?.label ?? (gen.option_id as string);
  } else if (gen.custom_category_id) {
    const { data: cc } = await supabase
      .from("custom_categories")
      .select("label")
      .eq("id", gen.custom_category_id)
      .single();
    categoryLabel = (cc?.label as string) ?? "Custom";
    if (gen.custom_option_id) {
      const { data: co } = await supabase
        .from("custom_options")
        .select("label")
        .eq("id", gen.custom_option_id)
        .single();
      optionLabel = (co?.label as string) ?? "Custom option";
    }
  } else if (gen.custom_prompt_text) {
    categoryLabel = "Custom prompt";
    optionLabel = (gen.custom_prompt_text as string).slice(0, 60);
  }

  // Signed URLs for both images.
  const admin = createAdminClient();
  const [origUrlRes, outUrlRes] = await Promise.all([
    admin.storage
      .from("house-photos")
      .createSignedUrl(project.original_image_path as string, SIGNED_URL_TTL),
    admin.storage
      .from("generations")
      .createSignedUrl(gen.output_image_path as string, SIGNED_URL_TTL),
  ]);
  if (!origUrlRes.data?.signedUrl || !outUrlRes.data?.signedUrl) {
    return NextResponse.json(
      { error: "Couldn't load images for PDF" },
      { status: 502 },
    );
  }

  // Optional cost-estimate page. Reads the *cached* estimate only (the client
  // pre-computes it via POST /api/estimate before requesting the PDF), so this
  // route stays a fast lookup rather than running the slow vision model.
  let estimate: Estimate | undefined;
  let estimateConfidence: "normal" | "low" | undefined;
  if (
    wantEstimate &&
    gen.category_id &&
    gen.option_id &&
    (estimateCountry === "US" || estimateCountry === "CA")
  ) {
    const { data: est } = await supabase
      .from("estimates")
      .select(
        "area_sq_ft, confidence, materials_json, labor_low, labor_high, total_low, total_high, currency",
      )
      .eq("generation_id", generationId)
      .eq("country", estimateCountry)
      .maybeSingle();
    if (est) {
      estimate = {
        currency: est.currency as "USD" | "CAD",
        areaSqFt: Number(est.area_sq_ft),
        materials: est.materials_json as Estimate["materials"],
        laborLow: Number(est.labor_low),
        laborHigh: Number(est.labor_high),
        totalLow: Number(est.total_low),
        totalHigh: Number(est.total_high),
      };
      estimateConfidence = est.confidence as "normal" | "low";
    }
  }

  try {
    const blob = await buildBeforeAfterPdf({
      originalUrl: origUrlRes.data.signedUrl,
      generatedUrl: outUrlRes.data.signedUrl,
      categoryLabel,
      optionLabel,
      projectName: (project.name as string) ?? "Project",
      businessName,
      estimate,
      estimateConfidence,
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="visualbuild-${generationId}.pdf"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[/api/generations/[id]/pdf] build error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PDF build failed" },
      { status: 500 },
    );
  }
}
