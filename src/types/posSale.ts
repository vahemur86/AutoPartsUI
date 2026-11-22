export interface POSSaleItemResponse {
  id: number;
  productId: number;
  productCode: string | null;
  productSku: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  originalUnitPrice: number;
}

export interface POSSaleDetails {
  id: number;
  shopId: number;
  cashRegisterId: number;
  cashSessionId: number;
  cashierUserId: string | null;
  customerId: number | null;
  agentId: string | null;
  agentContractId: string | null;
  isAgentCredit: boolean;
  agentProductTermsVersionId: string | null;
  agentProductTermsVersion: number | null;
  agentContractDiscountPercent: number | null;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  cashPaid: number;
  nonCashPaid: number;
  nonCashPaymentReference: string | null;
  changeAmount: number;
  saleDateTime: string;
  items: POSSaleItemResponse[] | null;
}

export interface POSSaleSummary {
  id: number;
  saleDateTime: string;
  totalAmount: number;
  cashPaid: number;
  nonCashPaid: number;
  itemsCount: number;
}

export interface POSSalesReportResponse {
  sales: POSSaleSummary[] | null;
  totalCash: number;
  totalNonCash: number;
  grandTotal: number;
  totalCount: number;
  pageNumber: number;
  pageSize: number;
}

export interface POSSalesReportParams {
  shopId: number;
  cashRegisterId?: number;
  cashSessionId?: number;
  fromDate: string;
  toDate: string;
  pageNumber: number;
  pageSize: number;
}
