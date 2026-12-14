import api from "@/services";
import type { AgentOrderRequest, AgentOrderRequestStatus, CreateAgentOrderRequest } from "@/types/agentPortal";
import type { PagedResult } from "@/types/agents";
import type { ShopProductItem } from "@/types/warehouses/warehouseProduct";

export interface ProgrammerAgentAssignment {
  id: string;
  agentId: string;
  programmerUserId: number;
  programmerAgentTypeId: string | null;
  programmerAgentTypeName: string | null;
  programmerUsername: string;
  agentCode: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  createdAt: string;
  deactivatedAt: string | null;
}

export const programmerAgentAssignmentsService = {
  getMine: async (): Promise<ProgrammerAgentAssignment[]> =>
    (await api.get<ProgrammerAgentAssignment[]>("/programmer-agent-assignments/mine")).data,

  createMine: async (request: { firstName: string; lastName: string; phone: string; email: string; programmerAgentTypeId: string }): Promise<ProgrammerAgentAssignment> =>
    (await api.post<ProgrammerAgentAssignment>("/programmer-agent-assignments/mine/create", request)).data,

  updateMine: async (id: string, request: { firstName: string; lastName: string; phone: string; email: string; programmerAgentTypeId: string }): Promise<ProgrammerAgentAssignment> =>
    (await api.put<ProgrammerAgentAssignment>(`/programmer-agent-assignments/mine/${encodeURIComponent(id)}`, request)).data,

  getAll: async (): Promise<ProgrammerAgentAssignment[]> =>
    (await api.get<ProgrammerAgentAssignment[]>("/programmer-agent-assignments/admin")).data,

  assign: async (agentId: string, programmerUserId: number, programmerAgentTypeId: string): Promise<ProgrammerAgentAssignment> =>
    (await api.post<ProgrammerAgentAssignment>("/programmer-agent-assignments/admin", { agentId, programmerUserId, programmerAgentTypeId })).data,

  deactivate: async (id: string): Promise<void> => {
    await api.delete(`/programmer-agent-assignments/admin/${encodeURIComponent(id)}`);
  },

  getShopProducts: async (shopId: number): Promise<ShopProductItem[]> =>
    (await api.get<ShopProductItem[]>(`/WarehouseProduct/shop/${shopId}/products`)).data,

  getOrderRequests: async (agentId: string, status?: AgentOrderRequestStatus, page = 1, pageSize = 100): Promise<PagedResult<AgentOrderRequest>> =>
    (await api.get<PagedResult<AgentOrderRequest>>(`/programmer-portal/agents/${encodeURIComponent(agentId)}/order-requests`, {
      params: { ...(status ? { status } : {}), page, pageSize },
    })).data,

  createOrderRequest: async (agentId: string, request: CreateAgentOrderRequest): Promise<AgentOrderRequest> =>
    (await api.post<AgentOrderRequest>(`/programmer-portal/agents/${encodeURIComponent(agentId)}/order-requests`, request)).data,
};
