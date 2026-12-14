import api from "@/services";

export interface ProgrammerAgentType {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
  priceCount: number;
}

export interface ProgrammerAgentTypePrice {
  id: string;
  programmerAgentTypeId: string;
  vehicleEcuServiceId: number;
  programmerPrice: number;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export const programmerAgentTypesService = {
  getMine: async (): Promise<ProgrammerAgentType[]> =>
    (await api.get<ProgrammerAgentType[]>("/programmer-agent-types")).data,

  getForProgrammer: async (programmerUserId: number): Promise<ProgrammerAgentType[]> =>
    (await api.get<ProgrammerAgentType[]>("/programmer-agent-types", { params: { programmerUserId } })).data,

  create: async (name: string, description?: string): Promise<ProgrammerAgentType> =>
    (await api.post<ProgrammerAgentType>("/programmer-agent-types", { name, description })).data,

  update: async (type: ProgrammerAgentType): Promise<ProgrammerAgentType> =>
    (await api.put<ProgrammerAgentType>(`/programmer-agent-types/${encodeURIComponent(type.id)}`, {
      name: type.name,
      description: type.description,
      isActive: type.isActive,
    })).data,

  getPrices: async (typeId: string): Promise<ProgrammerAgentTypePrice[]> =>
    (await api.get<ProgrammerAgentTypePrice[]>(`/programmer-agent-types/${encodeURIComponent(typeId)}/prices`)).data,

  savePrice: async (typeId: string, request: {
    vehicleEcuServiceId: number;
    programmerPrice: number;
    isActive: boolean;
  }): Promise<ProgrammerAgentTypePrice> =>
    (await api.put<ProgrammerAgentTypePrice>(`/programmer-agent-types/${encodeURIComponent(typeId)}/prices`, request)).data,
};
