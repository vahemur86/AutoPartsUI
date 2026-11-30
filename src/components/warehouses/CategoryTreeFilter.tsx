import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { Select } from "@/ui-kit";
import type { CategoryNode } from "@/types/settings";

interface CategoryTreeFilterProps {
  categories: CategoryNode[];
  selectedCategoryId: number | null;
  onChange: (categoryId: number | null) => void;
  label: string;
  disabled?: boolean;
}

interface CategoryLevel {
  categories: CategoryNode[];
  selectedCategoryId: number | null;
}

const findCategoryPath = (
  categories: CategoryNode[],
  categoryId: number,
  path: CategoryNode[] = [],
): CategoryNode[] | null => {
  for (const category of categories) {
    const currentPath = [...path, category];
    if (category.id === categoryId) return currentPath;
    const childPath = findCategoryPath(
      category.subCategories ?? [],
      categoryId,
      currentPath,
    );
    if (childPath) return childPath;
  }
  return null;
};

export const CategoryTreeFilter = ({
  categories,
  selectedCategoryId,
  onChange,
  label,
  disabled = false,
}: CategoryTreeFilterProps) => {
  const { t } = useTranslation();
  const levels = useMemo(() => {
    const selectedPath =
      selectedCategoryId === null
        ? []
        : findCategoryPath(categories, selectedCategoryId) ?? [];
    const result: CategoryLevel[] = [
      {
        categories,
        selectedCategoryId: selectedPath[0]?.id ?? null,
      },
    ];

    selectedPath.slice(1).forEach((category, index) => {
      result.push({
        categories: selectedPath[index].subCategories ?? [],
        selectedCategoryId: category.id,
      });
    });

    const deepestCategory = selectedPath[selectedPath.length - 1];
    if (deepestCategory?.subCategories.length) {
      result.push({
        categories: deepestCategory.subCategories,
        selectedCategoryId: null,
      });
    }

    return result;
  }, [categories, selectedCategoryId]);

  return (
    <>
      {levels.map((level, index) => (
        <Select
          key={index}
          label={
            index === 0
              ? label
              : t("warehouses.products.filters.subcategoryLabel", {
                  level: index,
                })
          }
          value={level.selectedCategoryId?.toString() ?? ""}
          onChange={(event) => {
            const value = event.target.value;
            if (value) {
              onChange(Number(value));
            } else {
              onChange(index === 0 ? null : levels[index - 1].selectedCategoryId);
            }
          }}
          searchable
          searchPlaceholder={t("warehouses.products.filters.categorySearch")}
          disabled={disabled}
        >
          <option value="">
            {index === 0
              ? t("warehouses.products.filters.allCategories")
              : t("warehouses.products.filters.selectSubcategory")}
          </option>
          {level.categories.map((category) => (
            <option key={category.id} value={String(category.id)}>
              {category.name?.trim() || category.code}
            </option>
          ))}
        </Select>
      ))}
    </>
  );
};
