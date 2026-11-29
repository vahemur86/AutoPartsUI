import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services", () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock("@/utils", () => ({
  getApiErrorMessage: (_error: unknown, fallback: string) => fallback,
}));

import api from "@/services";
import {
  getWarehouseProductSalePriceHistory,
  updateWarehouseProductSalePrice,
} from "./warehouseProduct";

describe("warehouse product sale price service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates sale price with the exact warehouse-scoped payload", async () => {
    const response = { salePrice: 125.5 };
    vi.mocked(api.put).mockResolvedValue({ data: response });

    await expect(
      updateWarehouseProductSalePrice({
        warehouseId: 8,
        productId: 12,
        salePrice: 125.5,
        reason: "Price adjustment",
      }),
    ).resolves.toBe(response);

    expect(api.put).toHaveBeenCalledWith(
      "/admin/warehouses/8/products/12/sale-price",
      { salePrice: 125.5, reason: "Price adjustment" },
    );
  });

  it("loads warehouse-scoped price history without changing server order", async () => {
    const history = [
      {
        changedAt: "2026-11-28T15:00:00Z",
        previousSalePrice: 100,
        newSalePrice: 125,
        source: "Manual",
        reason: null,
        changedByUserId: 3,
        changedByUserName: "Admin",
      },
    ];
    vi.mocked(api.get).mockResolvedValue({ data: history });

    await expect(getWarehouseProductSalePriceHistory(8, 12)).resolves.toBe(history);
    expect(api.get).toHaveBeenCalledWith(
      "/admin/warehouses/8/products/12/sale-price-history",
    );
  });
});
