export interface BaseLot {
  id: number;
  warehouseId: number;
  sealNumber?: string;
  status: number;
  totalPowderKg: number;
  itemsCostTotalAmd: number;
  profitAmd: number;
  costTotalAmd: number;
  ptTotal_g: number;
  pdTotal_g: number;
  rhTotal_g: number;
  createdAt: string;
  soldAt: string | null;
  /** True when the lot contains items from special-customer (prevent-merge) lots. */
  hasSpecialItems?: boolean;
  containsIronPowder?: boolean;
}

export interface LotItem {
  id: number;
  inventoryLotId: number;
  powderKg: number;
  costPartAmd: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
  fromSpecialCustomerLot?: boolean;
  sourceType?: "Catalyst Powder" | "Iron-derived Powder";
  processingBatchId?: number | null;
  specialCustomerId?: number | null;
  specialCustomerName?: string | null;
}

export interface GetSalesLotsParams {
  warehouseId?: number;
  sealNumber?: string;
  status?: number;
  fromDate?: string;
  toDate?: string;
  containsIronPowder?: boolean;
  page?: number;
  pageSize?: number;
  cashRegisterId: number;
}

export interface CreateSalesLotItem {
  inventoryLotId: number;
  powderKg: number;
}

export interface CreateSalesLotRequest {
  warehouseId: number;
  sealNumber: string;
  items: CreateSalesLotItem[];
  cashRegisterId: number;
}

export interface CreateSalesLotPackageItem {
  sealNumber: string;
  powderKg: number;
}

export interface CreateSalesLotPackagesRequest {
  warehouseId: number;
  items: CreateSalesLotItem[];
  packages: CreateSalesLotPackageItem[];
  cashRegisterId: number;
}

export interface CreateSalesLotPackageResponse {
  salesLotId: number;
  sealNumber: string;
  totalPowderKg: number;
}

export interface SellSalesLotRequest {
  id: number;
  cashRegisterId: number;
  body: {
    currencyCode: string;
    oldRevenue: number;
    ptPrice: number;
    pdPrice: number;
    rhPrice: number;
    powderKg: number;
    pt_g: number;
    pd_g: number;
    rh_g: number;
  };
}

export interface PaginatedResponse<T> {
  totalItems: number;
  page: number;
  pageSize: number;
  results: T[];
}

export type GetSalesLotsResponse = PaginatedResponse<BaseLot>;

export interface GetLotDetailsResponse {
  lot: BaseLot;
  items: LotItem[];
}

export interface SellSalesLotResponse {
  id: number;
  salesLotId: number;
  warehouseId: number;
  currencyCode: string;
  revenueTotal: number;
  revenueTotalAmd: number;
  costAmd: number;
  profitAmd: number;
  soldPowderKg: number;
  createdAt: string;
}

export interface GetPowderSalesParams {
  warehouseId?: number;
  fromUtc?: string;
  toUtc?: string;
  page?: number;
  pageSize?: number;
  cashRegisterId: number;
}

export interface PowderSale {
  id: number;
  salesLotId: number;
  warehouseId: number;
  sealNumber?: string;
  currencyCode: string;
  revenueTotal: number;
  revenueTotalAmd: number;
  costAmd: number;
  profitAmd: number;
  soldPowderKg: number;
  createdAt: string;
  /** True when the sale includes special-customer lots. */
  hasSpecialCustomerLots?: boolean;
}

export type GetPowderSalesResponse = PaginatedResponse<PowderSale>;

export interface SalesLotPreviewItem {
  inventoryLotId: number;
  powderKg: number;
  costPartAmd: number;
  ptPerKg_g: number;
  pdPerKg_g: number;
  rhPerKg_g: number;
  fromSpecialCustomerLot?: boolean;
  sourceType?: "Catalyst Powder" | "Iron-derived Powder";
  processingBatchId?: number | null;
  specialCustomerId?: number | null;
  specialCustomerName?: string | null;
}

export interface SalesLotPreviewRequest {
  warehouseId: number;
  items: Array<{
    inventoryLotId: number;
    powderKg: number;
  }>;
  cashRegisterId: number;
}

export interface SalesLotPreviewResponse {
  items: SalesLotPreviewItem[];
  totalPowderKg: number;
  totalCost: number;
  totalCostAmd: number;
  totalRevenueAmd: number;
  ptTotal_g: number;
  pdTotal_g: number;
  rhTotal_g: number;
  createdLotId: number | null;
}

export interface PowderSaleAdjustments {
  id: number;
  powderSaleId: number;
  oldAmount: number;
  newAmount: number;
  difference: number;
  currencyCode: string;
  oldAmountAmd: number;
  newAmountAmd: number;
  differenceAmd: number;
  exchangeRate: number;
  reason: string;
  createdAt: string;
  /** True when the adjusted sale includes special-customer lots. */
  hasSpecialCustomerLots?: boolean;
}

export type GetPowderSalesAdjustmentsResponse =
  PaginatedResponse<PowderSaleAdjustments>;

export interface ReconcilePowderSaleRequest {
  id: number;
  cashRegisterId: number;
  body: {
    finalAmount: number;
    reason: string;
  };
}
export interface SalesLotsSellFormResponse {
  powderKg: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
  ptPrice: number;
  pdPrice: number;
  rhPrice: number;
  usdRate: number;
  revenueAmd: number;
}
export interface SellRecalculationResponse {
  id: number;
  cashRegisterId: number;
  body: {
    currencyCode: string;
    ptPrice: number;
    pdPrice: number;
    rhPrice: number;
    powderKg: number;
    pt_g: number;
    pd_g: number;
    rh_g: number;
  };
}

export interface LotPreviewValues {
  powderKg: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
  ptPrice: number;
  pdPrice: number;
  rhPrice: number;
  usdRate: number;
  revenueAmd: number;
}

export interface LotPreviewDiff {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface GetLotPreviewResponse {
  saleId: number;
  before: LotPreviewValues;
  after: LotPreviewValues;
  diffs: LotPreviewDiff[];
}
export interface SalesLotsCalculatorRequest {
  cashRegisterId: number;
  powderKg: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
  customerBonusPercent: number;
  minProfitMarginPercent: number;
  priceMode: number;
  ptPrice: number;
  pdPrice: number;
  rhPrice: number;
  usdRate: number;
}

export interface SalesLotsCalculatorResponse {
  kitcoAmd: number;
  finalBaseAmd: number;
  sale?: number;
  tr1?: number;
  commission?: number;
  tr2?: number;
  customerOfferAmd: number;
  kitcoUsd: number;
  finalBaseUsd: number;
  customerOfferUsd: number;
  saleUsd: number;
  transport1Usd: number;
  commissionUsd: number;
  transport2Usd: number;
  customerPercent: number;
  maxCustomerPercent: number;
  profitAmd: number;
  profitUsd: number;
  profitPercent: number;
  totalpt_g: number;
  totalpd_g: number;
  totalrh_g: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
}

export interface DollarCalculatorRequest {
  powderKg: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
  ptPrice: number;
  pdPrice: number;
  rhPrice: number;
  ptReducePercent: number;
  pdReducePercent: number;
  rhReducePercent: number;
  salePercent: number;
  moisturePercent: number | null;
  dollarCostPerKg: number | null;
}

export interface DollarCalculatorResponse {
  kitcoPricePerKgUsd: number;
  kitcoTotalUsd: number;
  originalPowderKg: number;
  actualPowderKg: number;
  dollarCostPerKgUsd: number;
  totalDollarCostUsd: number;
  finalTotalUsd: number;
  totalPt_g: number;
  totalPd_g: number;
  totalRh_g: number;
  pt_g: number;
  pd_g: number;
  rh_g: number;
}
