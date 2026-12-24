import api from "..";

import { getApiErrorMessage } from "@/utils";
import type {
  AddProgrammingPricingPayload,
  ProgrammingPricingEntry,
  ProgrammingServiceItem,
  ProgrammerReportResponse,
  UpdateProgrammingAdminSellingPricePayload,
  UpdateProgrammingMyCostPayload,
  VehicleBestProgrammerPricingResponse,
  VehicleDefinitionLookups,
  VehicleDefinitionSearchParams,
  VehicleDefinitionSearchResponse,
} from "@/types/settings";

import { mapI18nCodeToApiCode } from "@/utils";
import { getHeaders } from "@/utils";

const toApiLang = (lang: string) => mapI18nCodeToApiCode(lang);

const normalizeProgrammingEntry = (item: any): ProgrammingPricingEntry => {
  const brandName = item?.brandName ?? "";
  const modelName = item?.modelName ?? "";
  const year = item?.year ?? "";
  const location = item?.location ?? "";

  return {
    id: Number(item?.id ?? 0),
    vehicleDefinitionId: Number(item?.vehicleDefinitionId ?? 0),
    vehicleName:
      item?.vehicleName ?? (`${brandName} ${modelName} ${year}`.trim() || "-"),
    serviceId: Number(item?.serviceId ?? 0),
    serviceName: item?.serviceName ?? "-",
    programmerUserId: Number(item?.programmerUserId ?? 0),
    programmerUsername: item?.programmerUsername ?? "-",
    serviceCost: Number(item?.serviceCost ?? 0),
    sellingPrice: Number(item?.sellingPrice ?? 0),
    profit: Number(item?.profit ?? 0),
    isActive: Boolean(item?.isActive ?? true),
    createdAt: item?.createdAt ?? "",
    updatedAt: item?.updatedAt ?? null,
    location,
  };
};

export const getVehicleDefinitionLookups = async (
  lang: string = "hy",
  brandId?: number,
  cashRegisterId?: number,
): Promise<VehicleDefinitionLookups> => {
  try {
    const response = await api.get("/lookups/vehicle-definitions", {
      timeout: 30_000,
      headers: getHeaders(cashRegisterId),
      params: {
        lang: toApiLang(lang),
        ...(brandId ? { brandId } : {}),
      },
    });

    return {
      brands: Array.isArray(response.data?.brands) ? response.data.brands : [],
      models: Array.isArray(response.data?.models) ? response.data.models : [],
      trimNames: Array.isArray(response.data?.trimNames)
        ? response.data.trimNames
        : [],
      fuelTypes: Array.isArray(response.data?.fuelTypes)
        ? response.data.fuelTypes
        : [],
      engines: Array.isArray(response.data?.engines) ? response.data.engines : [],
      markets: Array.isArray(response.data?.markets) ? response.data.markets : [],
      driveTypes: Array.isArray(response.data?.driveTypes)
        ? response.data.driveTypes
        : [],
      years: Array.isArray(response.data?.years) ? response.data.years : [],
    };
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to load vehicle lookups."));
  }
};

export const getFilteredVehicleDefinitionLookups = async (
  params: VehicleDefinitionSearchParams,
  cashRegisterId?: number,
): Promise<VehicleDefinitionLookups> => {
  try {
    const response = await api.get("/lookups/vehicle-definitions/filtered", {
      timeout: 30_000,
      headers: getHeaders(cashRegisterId),
      params: {
        brandIds: params.brandIds ?? (params.brandId ? [params.brandId] : undefined),
        modelIds: params.modelIds ?? (params.modelId ? [params.modelId] : undefined),
        trimNameIds: params.trimNameIds ?? (params.trimNameId ? [params.trimNameId] : undefined),
        fuelTypeIds: params.fuelTypeIds ?? (params.fuelTypeId ? [params.fuelTypeId] : undefined),
        engineIds: params.engineIds ?? (params.engineId ? [params.engineId] : undefined),
        marketIds: params.marketIds ?? (params.marketId ? [params.marketId] : undefined),
        driveTypeIds: params.driveTypeIds ?? (params.driveTypeId ? [params.driveTypeId] : undefined),
        years: params.years ?? (params.year ? [params.year] : undefined),
        hpMin: params.hpMin,
        hpMax: params.hpMax,
        lang: toApiLang(params.lang ?? "hy"),
      },
      paramsSerializer: {
        serialize: (queryParams) => {
          const query = new URLSearchParams();
          Object.entries(queryParams).forEach(([key, value]) => {
            if (Array.isArray(value)) {
              value.forEach((item) => query.append(key, String(item)));
            } else if (value !== undefined && value !== null) {
              query.append(key, String(value));
            }
          });
          return query.toString();
        },
      },
    });
    return {
      brands: Array.isArray(response.data?.brands) ? response.data.brands : [],
      models: Array.isArray(response.data?.models) ? response.data.models : [],
      trimNames: Array.isArray(response.data?.trimNames) ? response.data.trimNames : [],
      fuelTypes: Array.isArray(response.data?.fuelTypes) ? response.data.fuelTypes : [],
      engines: Array.isArray(response.data?.engines) ? response.data.engines : [],
      markets: Array.isArray(response.data?.markets) ? response.data.markets : [],
      driveTypes: Array.isArray(response.data?.driveTypes) ? response.data.driveTypes : [],
      years: Array.isArray(response.data?.years) ? response.data.years : [],
    };
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to load matching vehicle filter options."));
  }
};

export const searchVehicleDefinitions = async (
  params: VehicleDefinitionSearchParams,
  cashRegisterId?: number,
): Promise<VehicleDefinitionSearchResponse> => {
  try {
    const response = await api.get("/vehicle-definitions", {
      timeout: 30_000,
      headers: getHeaders(cashRegisterId),
      params: {
        ...params,
        lang: toApiLang(params.lang ?? "hy"),
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        ...(params.onlyWithAttachedServices ? { onlyWithAttachedServices: true } : {}),
      },
      paramsSerializer: {
        serialize: (queryParams) => {
          const query = new URLSearchParams();
          Object.entries(queryParams).forEach(([key, value]) => {
            if (Array.isArray(value)) {
              value.forEach((item) => query.append(key, String(item)));
            } else if (value !== undefined && value !== null) {
              query.append(key, String(value));
            }
          });
          return query.toString();
        },
      },
    });

    return {
      totalItems: Number(response.data?.totalItems ?? 0),
      page: Number(response.data?.page ?? 1),
      pageSize: Number(response.data?.pageSize ?? 20),
      results: Array.isArray(response.data?.results) ? response.data.results : [],
    };
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to search vehicles."));
  }
};

export const getProgrammingServices = async (): Promise<ProgrammingServiceItem[]> => {
  try {
    const response = await api.get("/Service/by-category-code", {
      params: {
        code: "PROGRAMMING",
      },
    });

    return Array.isArray(response.data)
      ? response.data.filter(
          (item: ProgrammingServiceItem) => item.isActive !== false,
        )
      : [];
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(error, "Failed to load programming services."),
    );
  }
};

export const addProgrammingPricing = async (
  payload: AddProgrammingPricingPayload,
): Promise<ProgrammingPricingEntry[]> => {
  try {
    const response = await api.post("/ProgrammerServicePricing", payload);
    return Array.isArray(response.data)
      ? response.data.map(normalizeProgrammingEntry)
      : [];
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(error, "Failed to create programming pricing entry."),
    );
  }
};

export const updateMyProgrammingCost = async (
  payload: UpdateProgrammingMyCostPayload,
): Promise<ProgrammingPricingEntry> => {
  try {
    const response = await api.put("/ProgrammerServicePricing/my-cost", payload);
    return normalizeProgrammingEntry(response.data);
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to update service cost."));
  }
};

export const getMyProgrammingPricing = async (): Promise<
  ProgrammingPricingEntry[]
> => {
  try {
    const response = await api.get("/ProgrammerServicePricing/mine");
    return Array.isArray(response.data)
      ? response.data.map(normalizeProgrammingEntry)
      : [];
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(error, "Failed to load your programming entries."),
    );
  }
};

export const getAllProgrammingPricingForAdmin = async (): Promise<
  ProgrammingPricingEntry[]
> => {
  try {
    const response = await api.get("/ProgrammerServicePricing/admin/all");
    return Array.isArray(response.data)
      ? response.data.map(normalizeProgrammingEntry)
      : [];
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(error, "Failed to load programming entries."),
    );
  }
};

export const searchProgrammingPricingForAdmin = async (params?: {
  programmerUsername?: string;
  brandId?: number;
  modelId?: number;
}): Promise<ProgrammingPricingEntry[]> => {
  try {
    const response = await api.get("/ProgrammerServicePricing/admin/search", {
      params: {
        ...(params?.programmerUsername
          ? { programmerUsername: params.programmerUsername }
          : {}),
        ...(params?.brandId ? { brandId: params.brandId } : {}),
        ...(params?.modelId ? { modelId: params.modelId } : {}),
      },
    });

    return Array.isArray(response.data)
      ? response.data.map(normalizeProgrammingEntry)
      : [];
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(error, "Failed to search programming entries."),
    );
  }
};

export const getProgrammingPricingByVehicleForAdmin = async (
  vehicleDefinitionId: number,
): Promise<ProgrammingPricingEntry[]> => {
  try {
    const response = await api.get(
      `/vehicleservicepricing/programming/admin/vehicle/${vehicleDefinitionId}`,
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(
        error,
        "Failed to load programming entries for selected vehicle.",
      ),
    );
  }
};

export const updateProgrammingSellingPriceAsAdmin = async (
  payload: UpdateProgrammingAdminSellingPricePayload,
): Promise<ProgrammingPricingEntry> => {
  try {
    const response = await api.put(
      "/ProgrammerServicePricing/admin/selling-price",
      payload,
    );
    return normalizeProgrammingEntry(response.data);
  } catch (error: unknown) {
    throw new Error(
      getApiErrorMessage(error, "Failed to update selling price."),
    );
  }
};

export const getVehiclePricingWithBestProgrammer = async (
  vehicleDefinitionId: number,
): Promise<VehicleBestProgrammerPricingResponse> => {
  try {
    const response = await api.get(
      `/vehicleservicepricing/vehicle/${vehicleDefinitionId}`,
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to load vehicle pricing."));
  }
};

export const getMyProgrammerReport = async (params?: {
  from?: string;
  to?: string;
}): Promise<ProgrammerReportResponse> => {
  try {
    const response = await api.post("/admin/reports/programmer", {
      programmerUserId: 0,
      employeeId: 0,
      ...(params?.from ? { from: params.from } : {}),
      ...(params?.to ? { to: params.to } : {}),
    });

    return response.data as ProgrammerReportResponse;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to load programmer report."));
  }
};
