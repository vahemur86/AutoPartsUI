import api from "@/services";
import { getHeaders } from "@/utils";
import type {
  ReturnableStockItem,
  ReturnToOriginRequest,
} from "@/types/warehouses/shopProductReturn";

export const getReturnableStock = async (
  shopId: number,
  cashRegisterId: number,
): Promise<ReturnableStockItem[]> => {
  const response = await api.get<ReturnableStockItem[]>(
    `/WarehouseProduct/shop/${shopId}/returnable-stock`,
    { headers: getHeaders(cashRegisterId) },
  );
  return response.data;
};

export const returnShopProductToOrigin = async (
  request: ReturnToOriginRequest,
  cashRegisterId: number,
): Promise<void> => {
  await api.post(
    "/WarehouseProduct/return-to-origin",
    request,
    { headers: getHeaders(cashRegisterId) },
  );
};
