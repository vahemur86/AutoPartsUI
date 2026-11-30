import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/utils", () => ({
  getApiErrorMessage: (_error: unknown, fallback: string) => fallback,
}));

import api from "@/services";
import { warehouseReceivingService } from "./warehouseReceiving";

describe("warehouse receiving API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("replaces receipt items with the complete list, including an empty list", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { id: 12, items: [] } });

    await warehouseReceivingService.replaceReceiptItems(12, []);

    expect(api.put).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/items",
      { items: [] },
    );
  });

  it("replaces receipt expenses with the complete expense list", async () => {
    const expenses = [{
      expenseTypeId: 4,
      amount: 125,
      allocationMethod: 6 as const,
      manualAllocations: [{ productId: 9, amount: 125 }],
    }];
    vi.mocked(api.put).mockResolvedValue({ data: { id: 12 } });

    await warehouseReceivingService.replaceReceiptExpenses(12, expenses);

    expect(api.put).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/expenses",
      { expenses },
    );
  });

  it("approves selected product price proposals", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: [] });

    await warehouseReceivingService.approvePriceProposals(12, [9, 10]);

    expect(api.post).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/price-proposals/approve",
      { productIds: [9, 10] },
    );
  });

  it("approves all pending price proposals with a null product list", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: [] });

    await warehouseReceivingService.approvePriceProposals(12, null);

    expect(api.post).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/price-proposals/approve",
      { productIds: null },
    );
  });

  it("loads pending price approvals across all warehouses", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await warehouseReceivingService.getPendingPriceApprovals();

    expect(api.get).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/pending-price-approvals",
      undefined,
    );
  });

  it("loads pending price approvals for one warehouse", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await warehouseReceivingService.getPendingPriceApprovals(8);

    expect(api.get).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/pending-price-approvals",
      { params: { warehouseId: 8 } },
    );
  });

  it("sends manual selling prices with selected proposal approvals", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: [] });

    await warehouseReceivingService.approvePriceProposals(
      12,
      [1025],
      { "1025": 4500 },
    );

    expect(api.post).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/price-proposals/approve",
      { productIds: [1025], manualSalePrices: { "1025": 4500 } },
    );
  });

  it("calculates receipt totals through the backend endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 12, status: 2 } });

    await warehouseReceivingService.calculateReceipt(12);

    expect(api.post).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/calculate",
    );
  });

  it("deletes a receipt through the receipt endpoint", async () => {
    vi.mocked(api.delete).mockResolvedValue({ data: undefined });

    await warehouseReceivingService.deleteReceipt(12);

    expect(api.delete).toHaveBeenCalledWith("/admin/warehouse-receipts/12");
  });

  it.each([400, 403, 404, 500])(
    "preserves HTTP %i from a failed receipt deletion",
    async (status) => {
      vi.mocked(api.delete).mockRejectedValue({
        isAxiosError: true,
        response: { status },
        message: "Request failed",
      });

      await expect(warehouseReceivingService.deleteReceipt(12))
        .rejects.toMatchObject({ status });
    },
  );

  it("confirms only through the dedicated confirm endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 12, status: 3 } });

    await warehouseReceivingService.confirmReceipt(12);

    expect(api.post).toHaveBeenCalledWith(
      "/admin/warehouse-receipts/12/confirm",
    );
  });
});
