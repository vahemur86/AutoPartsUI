// services
import api from "@/services";

// utils
import { getApiErrorMessage } from "@/utils";

// types
import type {
  CreateSalesLotRequest,
  CreateSalesLotPackagesRequest,
  CreateSalesLotPackageResponse,
  DollarCalculatorRequest,
  DollarCalculatorResponse,
  GetLotDetailsResponse,
  GetLotPreviewResponse,
  GetPowderSalesAdjustmentsResponse,
  GetPowderSalesParams,
  GetPowderSalesResponse,
  GetSalesLotsParams,
  GetSalesLotsResponse,
  ReconcilePowderSaleRequest,
  SalesLotPreviewRequest,
  SalesLotPreviewResponse,
  SalesLotsCalculatorRequest,
  SalesLotsCalculatorResponse,
  SalesLotsSellFormResponse,
  SellRecalculationResponse,
  SellSalesLotRequest,
  SellSalesLotResponse,
} from "@/types/warehouses/salesLots";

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

export const getSalesLots = ({
  cashRegisterId,
  ...params
}: GetSalesLotsParams) =>
  performRequest(
    (headers) =>
      api.get<GetSalesLotsResponse>(`/admin/sales-lots`, { params, headers }),
    cashRegisterId,
    "Failed to get sales lots.",
  );

export const getSalesLot = (id: number, cashRegisterId: number) =>
  performRequest(
    (headers) =>
      api.get<GetLotDetailsResponse>(`/admin/sales-lots/${id}`, { headers }),
    cashRegisterId,
    "Failed to get lot details.",
  );

export const createSalesLot = ({
  cashRegisterId,
  ...body
}: CreateSalesLotRequest) =>
  performRequest(
    (headers) => api.post<number>(`/admin/sales-lots`, body, { headers }),
    cashRegisterId,
    "Failed to create sales lot.",
  );

export const createSalesLotPackages = ({
  cashRegisterId,
  ...body
}: CreateSalesLotPackagesRequest) =>
  performRequest(
    (headers) =>
      api.post<CreateSalesLotPackageResponse[]>(
        `/admin/sales-lots/packages`,
        body,
        { headers },
      ),
    cashRegisterId,
    "Failed to create sales lot packages.",
  );

export const sellSalesLot = ({
  id,
  cashRegisterId,
  body,
}: SellSalesLotRequest) =>
  performRequest(
    (headers) =>
      api.post<SellSalesLotResponse>(`/admin/sales-lots/${id}/sell`, body, {
        headers,
      }),
    cashRegisterId,
    "Failed to complete sales lot transaction.",
  );

export const getPowderSales = ({
  cashRegisterId,
  ...params
}: GetPowderSalesParams) =>
  performRequest(
    (headers) =>
      api.get<GetPowderSalesResponse>(`/admin/powder-sales`, {
        params,
        headers,
      }),
    cashRegisterId,
    "Failed to get powder sales.",
  );

export const previewSalesLot = ({
  cashRegisterId,
  ...body
}: SalesLotPreviewRequest) =>
  performRequest(
    (headers) =>
      api.post<SalesLotPreviewResponse>(`/admin/sales-lots/preview`, body, {
        headers,
      }),
    cashRegisterId,
    "Failed to preview sales lot calculations.",
  );

export const getPowderSalesAdjustments = ({
  cashRegisterId,
  ...params
}: GetPowderSalesParams) =>
  performRequest(
    (headers) =>
      api.get<GetPowderSalesAdjustmentsResponse>(
        `/admin/powder-sales/adjustments`,
        {
          params,
          headers,
        },
      ),
    cashRegisterId,
    "Failed to get powder sales adjustments.",
  );

export const reconcilePowderSale = ({
  id,
  cashRegisterId,
  body,
}: ReconcilePowderSaleRequest) =>
  performRequest(
    (headers) =>
      api.post<void>(`/admin/powder-sales/${id}/reconcile`, body, {
        headers,
      }),
    cashRegisterId,
    "Failed to reconcile powder sale.",
  );

export const getSalesLotsSellForm = (id: number, cashRegisterId: number) =>
  performRequest(
    (headers) =>
      api.get<SalesLotsSellFormResponse>(`/admin/sales-lots/${id}/sell-form`, {
        headers,
      }),
    cashRegisterId,
    "Failed to get lot form details.",
  );

export const sellRecalculation = ({
  id,
  cashRegisterId,
  body,
}: SellRecalculationResponse) =>
  performRequest(
    (headers) =>
      api.post<number>(`/admin/sales-lots/${id}/sell-recalculate`, body, {
        headers,
      }),
    cashRegisterId,
    "Failed to complete sales lot transaction.",
  );

export const getSalesLotsPreview = (id: number, cashRegisterId: number) =>
  performRequest(
    (headers) =>
      api.get<GetLotPreviewResponse>(
        `/admin/powder-sales/${id}/change-report`,
        {
          headers,
        },
      ),
    cashRegisterId,
    "Failed to get lot preview.",
  );

export const calculateSalesLot = ({
  cashRegisterId,
  ...body
}: SalesLotsCalculatorRequest) =>
  performRequest(
    (headers) =>
      api.post<SalesLotsCalculatorResponse>(
        `/admin/sales-lots/calculator`,
        body,
        { headers },
      ),
    cashRegisterId,
    "Failed to calculate sales lot.",
  );

export const calculateDollarSalesLot = (body: DollarCalculatorRequest) => {
  try {
    return api.post<DollarCalculatorResponse>(
      `/admin/sales-lots/calculator/dollar`,
      body,
    );
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to calculate dollar sales lot."));
  }
};
