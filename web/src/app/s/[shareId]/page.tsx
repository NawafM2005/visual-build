import type { Metadata } from "next";
import Image from "next/image";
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

async function resolveBusinessName(
  admin: ReturnType<typeof createAdminClient>,
  businessId: string | null,
): Promise<string | null> {
  if (!businessId) return null;
  const { data } = await admin
    .from("businesses")
    .select("name")
    .eq("id", businessId)
    .single();
  const name = (data?.name as string | undefined)?.trim() ?? "";
  if (!name || name === "__admin__") return null;
  return name;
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

  const gen = Array.isArray(share.generations) ? share.generations[0] : share.generations;
  const catLabel = await resolveCategoryLabel(
    admin,
    gen?.category_id ?? null,
    gen?.custom_category_id ?? null,
  );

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
    .select(
      "id, is_public, view_count, generations(category_id, custom_category_id, business_id)",
    )
    .eq("id", shareId)
    .eq("is_public", true)
    .single();

  if (!share) notFound();

  void admin
    .from("shares")
    .update({ view_count: (share.view_count ?? 0) + 1 })
    .eq("id", shareId);

  const gen = Array.isArray(share.generations) ? share.generations[0] : share.generations;
  const [categoryLabel, businessName] = await Promise.all([
    resolveCategoryLabel(admin, gen?.category_id ?? null, gen?.custom_category_id ?? null),
    resolveBusinessName(admin, gen?.business_id ?? null),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Brand accent strip */}
      <div className="h-1 w-full bg-brand" aria-hidden />

      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
        <a
          href="/"
          aria-label="VisualBuild — home"
          className="inline-flex items-center gap-2"
        >
          <Image
            src="/logo.png"
            alt="VisualBuild"
            width={358}
            height={279}
            priority
            className="h-8 w-auto sm:h-9"
          />
          <span className="sr-only">VisualBuild</span>
        </a>
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
        >
          Try it free
        </a>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10">
        {/* Hero card */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-[0.18em] text-brand">
              Renovation preview
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {categoryLabel}
            </h1>
            {businessName && (
              <p className="mt-1 text-sm text-muted-foreground">
                Prepared for you by{" "}
                <span className="font-semibold text-foreground">{businessName}</span>
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              AI-generated visualization · Actual results may vary based on materials
              and installation.
            </p>
          </div>

          <div className="mt-5">
            <ShareImageViewer
              originalUrl={imgUrl(shareId, "original")}
              outputUrl={imgUrl(shareId, "output")}
            />
          </div>
        </section>

        {/* CTA */}
        <section className="mt-8 rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center sm:p-8">
          <p className="text-base font-semibold sm:text-lg">
            Want to visualize your own home renovation?
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a photo or paste an address and see results in seconds.
          </p>
          <a
            href="/"
            className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground transition hover:opacity-90"
          >
            Try VisualBuild free
          </a>
        </section>
      </main>

      <footer className="shrink-0 border-t border-border bg-card px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
        Powered by{" "}
        <a href="/" className="font-semibold text-brand hover:underline">
          VisualBuild
        </a>{" "}
        · AI home transformation for contractors
      </footer>
    </div>
  );
}
