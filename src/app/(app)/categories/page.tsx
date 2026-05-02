import { requireUser } from "@/lib/auth";
import {
  getHiddenCategories,
  getHiddenOptions,
  getCustomOptions,
} from "@/lib/db/queries";
import { CATEGORIES } from "@/lib/categories";
import CategoriesClient from "@/components/CategoriesClient";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const user = await requireUser();

  const [hiddenCatIds, hiddenOptPairs, customOpts] = await Promise.all([
    getHiddenCategories(user.businessId),
    getHiddenOptions(user.businessId),
    getCustomOptions(user.businessId),
  ]);

  const hiddenOptionKeys = hiddenOptPairs.map((p) => `${p.categoryId}:${p.optionId}`);

  return (
    <CategoriesClient
      categories={CATEGORIES}
      initialHiddenCategoryIds={hiddenCatIds}
      initialHiddenOptionKeys={hiddenOptionKeys}
      initialCustomOptions={customOpts}
    />
  );
}
