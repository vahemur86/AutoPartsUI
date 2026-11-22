import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock("@/utils", () => ({
  getHeaders: (cashRegisterId?: number) =>
    cashRegisterId ? { "X-CashRegister-Id": String(cashRegisterId) } : {},
}));

import api from "@/services";
import {
  getReturnableStock,
  returnShopProductToOrigin,
} from "./shopProductReturn";

describe("shop product origin returns", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads returnable stock for a shop with the cash-register header", async () => {
    const stock = [
      { shopId: 3, warehouseId: 8, productId: 12, availableQuantity: 4 },
    ];
    vi.mocked(api.get).mockResolvedValue({ data: stock });

    await expect(getReturnableStock(3, 6)).resolves.toBe(stock);

    expect(api.get).toHaveBeenCalledWith(
      "/WarehouseProduct/shop/3/returnable-stock",
      { headers: { "X-CashRegister-Id": "6" } },
    );
  });

  it("posts the origin return request unchanged with the cash-register header", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: undefined });
    const request = {
      operationId: "a0b1c2d3-e4f5-4678-9012-abcdefabcdef",
      shopId: 3,
      warehouseId: 8,
      productId: 12,
      quantity: 2,
    };

    await returnShopProductToOrigin(request, 6);

    expect(api.post).toHaveBeenCalledWith(
      "/WarehouseProduct/return-to-origin",
      request,
      { headers: { "X-CashRegister-Id": "6" } },
    );
  });
});
