export interface ReturnableStockItem {
  shopId: number;
  warehouseId: number;
  productId: number;
  availableQuantity: number;
}

export interface ReturnToOriginRequest {
  operationId: string;
  shopId: number;
  warehouseId: number;
  productId: number;
  quantity: number;
}

export type ReturnableStockResponse = ReturnableStockItem[];
