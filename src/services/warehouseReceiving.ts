import axios from "axios";
import api from "@/services";
import { getApiErrorMessage } from "@/utils";
import type {
  ProductReceivingSettings,
  WarehouseExpenseType,
  WarehousePriceProposal,
  WarehouseReceipt,
  WarehouseReceiptExpenseInput,
  WarehouseReceiptItemInput,
} from "@/types/warehouseReceiving";

export class WarehouseReceiptDeleteError extends Error {
  public readonly status: number | undefined;

  constructor(
    status: number | undefined,
    message: string,
  ) {
    super(message);
    this.name = "WarehouseReceiptDeleteError";
    this.status = status;
  }
}

const request = async <T>(
  action: () => Promise<{ data: T }>,
  fallback: string,
): Promise<T> => {
  try {
    const response = await action();
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, fallback));
  }
};

export const warehouseReceivingService = {
  listExpenseTypes: (activeOnly = true) =>
    request(
      () =>
        api.get<WarehouseExpenseType[]>("/admin/warehouse-expense-types", {
          params: { activeOnly },
        }),
      "Failed to load warehouse expense types.",
    ),

  createExpenseType: (data: Omit<WarehouseExpenseType, "id" | "isActive" | "createdAt">) =>
    request(
      () => api.post<WarehouseExpenseType>("/admin/warehouse-expense-types", data),
      "Failed to create warehouse expense type.",
    ),

  updateExpenseType: (
    id: number,
    data: Omit<WarehouseExpenseType, "id" | "isActive" | "createdAt">,
  ) =>
    request(
      () => api.put<WarehouseExpenseType>(`/admin/warehouse-expense-types/${id}`, data),
      "Failed to update warehouse expense type.",
    ),

  deactivateExpenseType: async (id: number): Promise<void> => {
    try {
      await api.delete(`/admin/warehouse-expense-types/${id}`);
    } catch (error: unknown) {
      throw new Error(getApiErrorMessage(error, "Failed to deactivate expense type."));
    }
  },

  getProductReceivingSettings: (productId: number) =>
    request(
      () =>
        api.get<ProductReceivingSettings>(
          `/admin/products/${productId}/receiving-settings`,
        ),
      "Failed to load product receiving settings.",
    ),

  updateProductReceivingSettings: (
    productId: number,
    settings: Pick<ProductReceivingSettings, "weightKg" | "volume" | "markupPercentage">,
  ) =>
    request(
      () =>
        api.put<ProductReceivingSettings>(
          `/admin/products/${productId}/receiving-settings`,
          settings,
        ),
      "Failed to update product receiving settings.",
    ),

  createReceipt: (warehouseId: number, receiptDate: string) =>
    request(
      () =>
        api.post<WarehouseReceipt>("/admin/warehouse-receipts", {
          warehouseId,
          receiptDate,
        }),
      "Failed to create warehouse receipt.",
    ),

  listReceipts: (warehouseId: number) =>
    request(
      () =>
        api.get<WarehouseReceipt[]>("/admin/warehouse-receipts", {
          params: { warehouseId },
        }),
      "Failed to load warehouse receipts.",
    ),

  deleteReceipt: async (receiptId: number): Promise<void> => {
    try {
      await api.delete(`/admin/warehouse-receipts/${receiptId}`);
    } catch (error: unknown) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      throw new WarehouseReceiptDeleteError(
        status,
        getApiErrorMessage(error, "Failed to delete warehouse receipt."),
      );
    }
  },

  getReceipt: (receiptId: number) =>
    request(
      () =>
        api.get<WarehouseReceipt>(`/admin/warehouse-receipts/${receiptId}`),
      "Failed to load warehouse receipt.",
    ),

  replaceReceiptItems: (receiptId: number, items: WarehouseReceiptItemInput[]) =>
    request(
      () =>
        api.put<WarehouseReceipt>(`/admin/warehouse-receipts/${receiptId}/items`, {
          items,
        }),
      "Failed to save receipt items.",
    ),

  replaceReceiptExpenses: (
    receiptId: number,
    expenses: WarehouseReceiptExpenseInput[],
  ) =>
    request(
      () =>
        api.put<WarehouseReceipt>(`/admin/warehouse-receipts/${receiptId}/expenses`, {
          expenses,
        }),
      "Failed to save receipt expenses.",
    ),

  calculateReceipt: (receiptId: number) =>
    request(
      () =>
        api.post<WarehouseReceipt>(
          `/admin/warehouse-receipts/${receiptId}/calculate`,
        ),
      "Failed to calculate warehouse receipt.",
    ),

  confirmReceipt: (receiptId: number) =>
    request(
      () =>
        api.post<WarehouseReceipt>(
          `/admin/warehouse-receipts/${receiptId}/confirm`,
        ),
      "Failed to confirm warehouse receipt.",
    ),

  getPriceProposals: (receiptId: number) =>
    request(
      () =>
        api.get<WarehousePriceProposal[]>(
          `/admin/warehouse-receipts/${receiptId}/price-proposals`,
        ),
      "Failed to load price proposals.",
    ),

  getPendingPriceApprovals: (warehouseId?: number) =>
    request(
      () =>
        api.get<WarehousePriceProposal[]>(
          "/admin/warehouse-receipts/pending-price-approvals",
          warehouseId == null ? undefined : { params: { warehouseId } },
        ),
      "Failed to load pending selling-price approvals.",
    ),

  approvePriceProposals: (
    receiptId: number,
    productIds: number[] | null,
    manualSalePrices?: Record<string, number>,
  ) =>
    request(
      () =>
        api.post<WarehousePriceProposal[]>(
          `/admin/warehouse-receipts/${receiptId}/price-proposals/approve`,
          {
            productIds,
            ...(manualSalePrices && Object.keys(manualSalePrices).length > 0
              ? { manualSalePrices }
              : {}),
          },
        ),
      "Failed to approve price proposals.",
    ),
};
