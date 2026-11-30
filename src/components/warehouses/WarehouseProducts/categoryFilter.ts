import type { CategoryNode } from "@/types/settings";

export type CategoryFilterOption = {
  id: number;
  label: string;
};

export interface CategoryFilterProduct {
  id: number;
  categoryId?: number | null;
  categoryName?: string | null;
  category?: { code?: string | null } | null;
}

export const buildCategoryFilterData = (
  rootCategories: CategoryNode[],
  inventoryItems: Array<{ productId: number }>,
  productsById: ReadonlyMap<number, CategoryFilterProduct>,
) => {
  const options: CategoryFilterOption[] = [];
  const descendantIdsByCategoryId = new Map<number, Set<number>>();
  const categories = [...rootCategories];

  const visit = (category: CategoryNode, parentPath: string[]): Set<number> => {
    const categoryName = category.name?.trim() || category.code;
    const path = [...parentPath, categoryName];
    options.push({ id: category.id, label: path.join(" / ") });

    const descendantIds = new Set([category.id]);
    (category.subCategories ?? []).forEach((child) => {
      visit(child, path).forEach((id) => descendantIds.add(id));
    });
    descendantIdsByCategoryId.set(category.id, descendantIds);
    return descendantIds;
  };

  rootCategories.forEach((category) => visit(category, []));

  inventoryItems.forEach((item) => {
    const product = productsById.get(item.productId);
    const categoryId = product?.categoryId;
    if (
      !product ||
      categoryId == null ||
      categoryId <= 0 ||
      descendantIdsByCategoryId.has(categoryId)
    ) {
      return;
    }

    const categoryName =
      product.categoryName || product.category?.code || String(categoryId);
    options.push({
      id: categoryId,
      label: categoryName,
    });
    descendantIdsByCategoryId.set(categoryId, new Set([categoryId]));
    categories.push({
      id: categoryId,
      code: product.category?.code || String(categoryId),
      name: categoryName,
      parentCategoryId: null,
      level: 0,
      isActive: true,
      displayOrder: options.length,
      canHaveProducts: true,
      subCategories: [],
    });
  });

  return { categories, options, descendantIdsByCategoryId };
};
