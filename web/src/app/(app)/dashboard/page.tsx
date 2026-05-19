import { requireUser } from "@/lib/auth";
import {
  getRecentProjects,
  getProjectGenerations,
  getHiddenCategories,
  getHiddenOptions,
  getCustomOptions,
  getCustomCategories,
} from "@/lib/db/queries";
import DashboardClient from "@/components/DashboardClient";
import MobileAppPromoModal from "@/components/MobileAppPromoModal";

export const metadata = { title: "Generate" };

export default async function DashboardPage() {
  const user = await requireUser();

  const [projects, hiddenCatIds, hiddenOptPairs, customOpts, customCats] = await Promise.all([
    getRecentProjects(user.businessId, 10),
    getHiddenCategories(user.businessId),
    getHiddenOptions(user.businessId),
    getCustomOptions(user.businessId),
    getCustomCategories(user.businessId),
  ]);

  const latestProject = projects[0] ?? null;
  const initialGenerations = latestProject
    ? await getProjectGenerations(latestProject.id)
    : [];

  const hiddenOptionKeys = hiddenOptPairs.map((p) => `${p.categoryId}:${p.optionId}`);

  return (
    <>
      <DashboardClient
        initialProjects={projects}
        initialProjectId={latestProject?.id ?? null}
        initialOriginalUrl={latestProject?.originalUrl ?? null}
        initialGenerations={initialGenerations}
        hiddenCategoryIds={hiddenCatIds}
        hiddenOptionKeys={hiddenOptionKeys}
        customOptions={customOpts}
        customCategories={customCats}
        businessName={user.businessName}
      />
      <MobileAppPromoModal />
    </>
  );
}
