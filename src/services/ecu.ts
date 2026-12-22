import api from ".";
import type {
  EcuDto,
  EcuVersionDto,
  EcuProgrammerPricingDto,
  VehicleEcuDto,
  VehicleEcuServiceDto,
  VehicleEcuVersionDto,
} from "@/types/ecu";

export const searchEcus = async (query?: string): Promise<EcuDto[]> => {
  const response = await api.get("/ecu", { params: query ? { query } : undefined });
  return Array.isArray(response.data) ? response.data : [];
};

export const getApprovedVehicleEcuLinks = async (): Promise<VehicleEcuDto[]> => {
  const response = await api.get("/ecu/vehicle-links/catalog");
  return Array.isArray(response.data) ? response.data : [];
};

export const getEcuVersions = async (ecuId: number): Promise<EcuVersionDto[]> => {
  const response = await api.get(`/ecu/${ecuId}/versions`);
  return Array.isArray(response.data) ? response.data : [];
};

export const createEcuVersion = async (payload: {
  ecuId: number;
  hardwareNumber?: string;
  softwareNumber?: string;
}): Promise<EcuVersionDto> => {
  const response = await api.post("/ecu/versions", payload);
  return response.data;
};

export const updateEcuPricingStatus = async (
  id: number,
  isActive: boolean,
): Promise<EcuProgrammerPricingDto> => {
  const response = await api.put("/ecu/pricing/status", { id, isActive });
  return response.data;
};

export const getVehicleEcuVersions = async (vehicleEcuId: number): Promise<VehicleEcuVersionDto[]> => {
  const response = await api.get(`/ecu/vehicle-link/${vehicleEcuId}/versions`);
  return Array.isArray(response.data) ? response.data : [];
};

export const linkVehicleEcuVersion = async (payload: {
  vehicleEcuId: number;
  ecuVersionId: number;
}): Promise<VehicleEcuVersionDto> => {
  const response = await api.post("/ecu/vehicle-link/versions", payload);
  return response.data;
};

export const getMyEcus = async (): Promise<EcuDto[]> => {
  const response = await api.get("/ecu/mine");
  return Array.isArray(response.data) ? response.data : [];
};

export const createEcu = async (payload: {
  manufacturer: string;
  model: string;
  hardwareNumber?: string;
  softwareNumber?: string;
  description?: string;
}): Promise<EcuDto> => {
  const response = await api.post("/ecu", payload);
  return response.data;
};

export const approveEcu = async (id: number): Promise<EcuDto> => {
  const response = await api.post(`/ecu/${id}/approve`);
  return response.data;
};

export const rejectEcu = async (id: number, reason: string): Promise<EcuDto> => {
  const response = await api.post(`/ecu/${id}/reject`, { id, reason });
  return response.data;
};

export const linkVehicleEcu = async (vehicleDefinitionId: number, ecuId: number): Promise<VehicleEcuDto> => {
  const response = await api.post("/ecu/vehicle-link", { vehicleDefinitionId, ecuId });
  return response.data;
};

export const getVehicleEcuLinks = async (vehicleDefinitionId: number): Promise<VehicleEcuDto[]> => {
  const response = await api.get(`/ecu/vehicle/${vehicleDefinitionId}/links`);
  return Array.isArray(response.data) ? response.data : [];
};

export const getMyVehicleEcuLinks = async (): Promise<VehicleEcuDto[]> => {
  const response = await api.get("/ecu/vehicle-links/mine");
  return Array.isArray(response.data) ? response.data : [];
};

export const getAllVehicleEcuLinks = async (): Promise<VehicleEcuDto[]> => {
  const response = await api.get("/ecu/vehicle-links/admin/all");
  return Array.isArray(response.data) ? response.data : [];
};

export const approveVehicleEcuLink = async (id: number): Promise<VehicleEcuDto> => {
  const response = await api.post(`/ecu/vehicle-link/${id}/approve`);
  return response.data;
};

export const rejectVehicleEcuLink = async (id: number, reason: string): Promise<VehicleEcuDto> => {
  const response = await api.post(`/ecu/vehicle-link/${id}/reject`, { id, reason });
  return response.data;
};

export const linkVehicleEcuService = async (vehicleEcuId: number, serviceId: number, ecuVersionId?: number): Promise<VehicleEcuServiceDto> => {
  const response = await api.post("/ecu/service-link", { vehicleEcuId, serviceId, ecuVersionId });
  return response.data;
};

export const getVehicleEcuServices = async (vehicleDefinitionId: number): Promise<VehicleEcuServiceDto[]> => {
  const response = await api.get(`/ecu/vehicle/${vehicleDefinitionId}/services`);
  return Array.isArray(response.data) ? response.data : [];
};

export const getAllVehicleEcuServices = async (): Promise<VehicleEcuServiceDto[]> => {
  const response = await api.get("/ecu/service-links/admin/all");
  return Array.isArray(response.data) ? response.data : [];
};

export const submitEcuProgrammerPricing = async (payload: {
  vehicleEcuServiceId: number;
  programmerPrice: number;
  sellingPrice: number;
  notes?: string;
}): Promise<EcuProgrammerPricingDto> => {
  const response = await api.post("/ecu/pricing", payload);
  return response.data;
};

export const approveEcuProgrammerPricing = async (id: number): Promise<EcuProgrammerPricingDto> => {
  const response = await api.post(`/ecu/pricing/${id}/approve`);
  return response.data;
};

export const rejectEcuProgrammerPricing = async (id: number, reason: string): Promise<EcuProgrammerPricingDto> => {
  const response = await api.post(`/ecu/pricing/${id}/reject`, { id, reason });
  return response.data;
};

export const getMyEcuPricing = async (): Promise<EcuProgrammerPricingDto[]> => {
  const response = await api.get("/ecu/pricing/mine");
  return Array.isArray(response.data) ? response.data : [];
};

export const getAgentEcuPricing = async (): Promise<EcuProgrammerPricingDto[]> => {
  const response = await api.get("/ecu/pricing/for-agent");
  return Array.isArray(response.data) ? response.data : [];
};

export const getAllEcuPricing = async (): Promise<EcuProgrammerPricingDto[]> => {
  const response = await api.get("/ecu/pricing/admin/all");
  return Array.isArray(response.data) ? response.data : [];
};

export const updateEcuPricingSellingPrice = async (
  id: number,
  sellingPrice: number,
): Promise<EcuProgrammerPricingDto> => {
  const response = await api.put("/ecu/pricing/admin/selling-price", {
    id,
    sellingPrice,
  });
  return response.data;
};
