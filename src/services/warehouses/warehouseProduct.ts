// services
import api from "@/services";

// utils
import { getApiErrorMessage } from "@/utils";

// types
import type {
  TransferProductRequest,
  TransferProductResponse,
  GetWarehouseProductsParams,
  GetWarehouseProductsResponse,
  GetShopProductsParams,
  GetShopProductsResponse,
  SearchShopProductsParams,
  UpdateWarehouseSalePriceResponse,
  WarehouseSalePriceHistoryItem,
} from "@/types/warehouses/warehouseProduct";

const performRequest = async <T>(
  requestFn: (headers: { "X-CashRegister-Id": number }) => Promise<{ data: T }>,
  cashRegisterId: number,
  defaultErrorMessage: string,
): Promise<T> => {
  try {
    const response = await requestFn({ "X-CashRegister-Id": cashRegisterId });
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, defaultErrorMessage));
  }
};

export const transferProduct = ({
  cashRegisterId,
  ...body
}: TransferProductRequest) =>
  performRequest(
    (headers) =>
      api.post<TransferProductResponse>(`/WarehouseProduct/transfer`, body, {
        headers,
      }),
    cashRegisterId,
    "Failed to transfer product.",
  );

export const getWarehouseProducts = ({
  warehouseId,
  cashRegisterId,
}: GetWarehouseProductsParams) =>
  performRequest(
    (headers) =>
      api.get<GetWarehouseProductsResponse>(
        `/WarehouseProduct/${warehouseId}/products`,
        {
          headers,
        },
      ),
    cashRegisterId,
    "Failed to fetch warehouse products.",
  );

export const updateWarehouseProductSalePrice = async ({
  warehouseId,
  productId,
  salePrice,
  reason,
}: {
  warehouseId: number;
  productId: number;
  salePrice: number;
  reason: string | null;
}): Promise<UpdateWarehouseSalePriceResponse> => {
  const response = await api.put<UpdateWarehouseSalePriceResponse>(
    `/admin/warehouses/${warehouseId}/products/${productId}/sale-price`,
    { salePrice, reason },
  );
  return response.data;
};

export const getWarehouseProductSalePriceHistory = async (
  warehouseId: number,
  productId: number,
): Promise<WarehouseSalePriceHistoryItem[]> => {
  const response = await api.get<WarehouseSalePriceHistoryItem[]>(
    `/admin/warehouses/${warehouseId}/products/${productId}/sale-price-history`,
  );
  return response.data;
};

export const getShopProducts = ({
  shopId,
  cashRegisterId,
}: GetShopProductsParams) =>
  performRequest(
    (headers) =>
      api.get<GetShopProductsResponse>(
        `/WarehouseProduct/shop/${shopId}/products`,
        {
          headers,
        },
      ),
    cashRegisterId,
    "Failed to fetch shop products.",
  ).then((items) =>
    items.map((item) => ({
      ...item,
      productId: item.productId ?? item.product?.id,
    })),
  );

export const searchShopProductsBySku = ({
  shopId,
  cashRegisterId,
  sku,
}: SearchShopProductsParams) =>
  performRequest(
    (headers) =>
      api.get<GetShopProductsResponse>(
        `/WarehouseProduct/shop/${shopId}/products/search`,
        {
          headers,
          params: { sku },
        },
      ),
    cashRegisterId,
    "Failed to search shop products by SKU.",
  ).then((items) =>
    items.map((item) => ({
      ...item,
      productId: item.productId ?? item.product?.id,
    })),
  );


