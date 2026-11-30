import { describe, expect, it } from "vitest";
import type { CategoryNode } from "@/types/settings";
import type { Product } from "@/types/products";
import type { WarehouseProductItem } from "@/types/warehouses/warehouseProduct";
import { buildCategoryFilterData } from "./categoryFilter";

const category = (
  id: number,
  name: string,
  subCategories: CategoryNode[] = [],
): CategoryNode => ({
  id,
  code: `category-${id}`,
  name,
  parentCategoryId: null,
  level: 0,
  isActive: true,
  displayOrder: id,
  subCategories,
});

const product = (id: number, categoryId: number): Product => ({
  id,
  code: `product-${id}`,
  sku: `sku-${id}`,
  brandId: 1,
  categoryId,
  unitTypeId: 1,
  boxSizeId: 1,
  vehicleDependent: false,
});

const warehouseProduct = (productId: number): WarehouseProductItem => ({
  id: productId,
  warehouseId: 8,
  productId,
  originalPrice: 100,
  salePrice: 120,
  quantity: 1,
  createdAt: "",
  updatedAt: "",
});

describe("warehouse inventory category filter tree", () => {
  it("keeps the hierarchy in labels and includes descendants for parent filters", () => {
    const root = category(1, "Parts", [
      category(2, "Brakes", [category(3, "Pads")]),
    ]);
    const { options, descendantIdsByCategoryId } = buildCategoryFilterData(
      [root],
      [warehouseProduct(10)],
      new Map([[10, product(10, 3)]]),
    );

    expect(options.map((option) => option.label)).toEqual([
      "Parts",
      "Parts / Brakes",
      "Parts / Brakes / Pads",
    ]);
    expect(descendantIdsByCategoryId.get(1)).toEqual(new Set([1, 2, 3]));
    expect(descendantIdsByCategoryId.get(2)).toEqual(new Set([2, 3]));
  });

  it("retains a warehouse category absent from the returned tree", () => {
    const { options, descendantIdsByCategoryId } = buildCategoryFilterData(
      [],
      [warehouseProduct(10)],
      new Map([[10, { ...product(10, 99), categoryName: "Legacy category" }]]),
    );

    expect(options).toEqual([{ id: 99, label: "Legacy category" }]);
    expect(descendantIdsByCategoryId.get(99)).toEqual(new Set([99]));
  });
});
