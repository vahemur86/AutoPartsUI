import api from "@/services";
import { getApiErrorMessage, getHeaders } from "@/utils";
import { ROUTE_PAGE_KEYS } from "@/constants/pageKeys";
import type {
  POSSaleDetails,
  POSSalesReportParams,
  POSSalesReportResponse,
} from "@/types/posSale";

export type { POSSaleDetails, POSSaleItemResponse, POSSaleSummary, POSSalesReportResponse } from "@/types/posSale";

export interface POSSaleItem {
  productId: number;
  shopStockId: number;
  quantity: number;
  unitPrice: number;
}

export interface POSSaleRequest {
  shopId: number;
  customerId?: number | null;
  isAgentCredit?: boolean;
  agentId?: string | number | null;
  agentContractId?: string | number | null;
  discountAmount?: number;
  cashPaid: number;
  nonCashPaid: number;
  items: POSSaleItem[];
}

export type POSSaleResponse = POSSaleDetails;

export const createPOSSale = async (
  request: POSSaleRequest,
  cashRegisterId: number,
): Promise<POSSaleResponse> => {
  try {
    const response = await api.post<POSSaleResponse>(`/POSSale`, request, {
      headers: getHeaders(cashRegisterId),
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to complete sale."));
  }
};

export const getPOSSalesReport = async ({
  shopId,
  cashRegisterId,
  cashSessionId,
  fromDate,
  toDate,
  pageNumber,
  pageSize,
}: POSSalesReportParams): Promise<POSSalesReportResponse> => {
  try {
    const { data } = await api.get<POSSalesReportResponse>("/POSSale/report", {
      params: {
        shopId,
        ...(cashRegisterId != null ? { cashRegisterId } : {}),
        ...(cashSessionId != null ? { cashSessionId } : {}),
        fromDate,
        toDate,
        pageNumber,
        pageSize,
      },
      headers: getHeaders(cashRegisterId, ROUTE_PAGE_KEYS.reports),
    });
    return data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to get POS sales report."));
  }
};

export const getPOSSaleDetails = async (
  saleId: number,
  cashRegisterId?: number,
): Promise<POSSaleDetails> => {
  try {
    const { data } = await api.get<POSSaleDetails>(`/POSSale/${saleId}`, {
      headers: getHeaders(cashRegisterId, ROUTE_PAGE_KEYS.reports),
    });
    return data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to get POS sale details."));
  }
};
