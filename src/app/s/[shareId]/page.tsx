import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATEGORIES } from "@/lib/categories";
import ShareImageViewer from "@/components/ShareImageViewer";

type Props = { params: Promise<{ shareId: string }> };

function imgUrl(shareId: string, file: "original" | "output") {
  return `/s/${shareId}/img/${file}`;
}

async function resolveCategoryLabel(
  admin: ReturnType<typeof createAdminClient>,
  categoryId: string | null,
  customCategoryId: string | null,
): Promise<string> {
  if (customCategoryId) {
    const { data } = await admin
      .from("custom_categories")
      .select("label")
      .eq("id", customCategoryId)
      .single();
    return (data?.label as string) ?? "Home";
  }
  if (categoryId) {
    return CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
  }
  return "Home";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareId } = await params;
  const admin = createAdminClient();

  const { data: share } = await admin
    .from("shares")
    .select("id, is_public, generations(category_id, custom_category_id)")
    .eq("id", shareId)
    .eq("is_public", true)
    .single();

  if (!share) return { title: "Not found" };

  const gen = Array.isArray(share.generations)
    ? share.generations[0]
    : share.generations;
  const catLabel = await resolveCategoryLabel(admin, gen?.category_id ?? null, gen?.custom_category_id ?? null);

  const title = `${catLabel} Renovation Preview | VisualBuild`;
  const description = `See what this home looks like with a new ${catLabel.toLowerCase()} — AI-generated before & after visualization by VisualBuild.`;
  const outputImgUrl = imgUrl(shareId, "output");

  return {
    title,
    description,
    openGraph: {
      type: "website",
      title,
      description,
      images: [{ url: outputImgUrl, width: 1200, height: 800, alt: `${catLabel} renovation — after` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [outputImgUrl],
    },
  };
}

export default async function SharePage({ params }: Props) {
  const { shareId } = await params;
  const admin = createAdminClient();

  const { data: share } = await admin
    .from("shares")
    .select("id, is_public, view_count, generations(category_id, custom_category_id)")
    .eq("id", shareId)
    .eq("is_public", true)
    .single();

  if (!share) notFound();

  // Increment view count (fire and forget — failure is non-critical)
  void admin
    .from("shares")
    .update({ view_count: (share.view_count ?? 0) + 1 })
    .eq("id", shareId);

  const gen = Array.isArray(share.generations)
    ? share.generations[0]
    : share.generations;
  const categoryLabel = await resolveCategoryLabel(admin, gen?.category_id ?? null, gen?.custom_category_id ?? null);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <a href="/" className="text-sm font-semibold tracking-tight">
          VisualBuild
        </a>
        <a
          href="/"
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-brand-foreground hover:opacity-90"
        >
          Try it free
        </a>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10">
        <h1 className="mb-1 text-xl font-bold sm:text-2xl">
          {categoryLabel} renovation preview
        </h1>
        <p className="mb-6 text-sm text-muted-foreground">
          AI-generated visualization · Actual results may vary based on materials and installation.
        </p>

        <ShareImageViewer
          originalUrl={imgUrl(shareId, "original")}
          outputUrl={imgUrl(shareId, "output")}
        />

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">
            Want to visualize your own home renovation?
          </p>
          <a
            href="/"
            className="rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-brand-foreground hover:opacity-90"
          >
            Try VisualBuild free
          </a>
        </div>
      </main>
    </div>
  );
}
