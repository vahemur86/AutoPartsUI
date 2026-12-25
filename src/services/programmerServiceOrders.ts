import api from "@/services";
import type {
  ProgrammerServiceOffering,
  ProgrammerServiceOrder,
  ProgrammerServiceOrderPage,
  ProgrammerServiceOrderStatus,
  ProgrammerServicePayment,
  ProgrammerServicePaymentMethod,
  AgentEcuDebt,
  AgentEcuServicePrice,
} from "@/types/programmerServiceOrders";

export interface ProgrammerCustomer {
  id: string;
  name: string;
  phone: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProgrammerNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  relatedEntityId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface ProgrammerNotificationPage {
  totalCount: number;
  page: number;
  pageSize: number;
  unreadCount: number;
  items: ProgrammerNotification[];
}

const getAgentServiceOrderPage = async (status: ProgrammerServiceOrderStatus | undefined, page: number, pageSize: number): Promise<ProgrammerServiceOrderPage> =>
  (await api.get<ProgrammerServiceOrderPage>("/agent-portal/ecu/orders", {
    params: { page, pageSize, ...(status === undefined ? {} : { status }) },
  })).data;

const getAllAgentServiceOrders = async (): Promise<ProgrammerServiceOrder[]> => {
  const firstPage = await getAgentServiceOrderPage(undefined, 1, 100);
  const pageCount = Math.ceil(firstPage.totalItems / firstPage.pageSize);
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      getAgentServiceOrderPage(undefined, index + 2, 100),
    ),
  );
  return [firstPage, ...remainingPages].flatMap((page) => page.results);
};

export const programmerServiceOrdersService = {
  getForProgrammer: async (agentId?: string, status?: ProgrammerServiceOrderStatus, page = 1, pageSize = 100): Promise<ProgrammerServiceOrderPage> =>
    (await api.get<ProgrammerServiceOrderPage>("/programmer-portal/service-orders", {
      params: { ...(agentId ? { agentId } : {}), ...(status === undefined ? {} : { status }), page, pageSize },
    })).data,

  getAllForProgrammer: async (): Promise<ProgrammerServiceOrder[]> => {
    const firstPage = await programmerServiceOrdersService.getForProgrammer(undefined, undefined, 1, 100);
    const pageCount = Math.ceil(firstPage.totalItems / firstPage.pageSize);
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
        programmerServiceOrdersService.getForProgrammer(undefined, undefined, index + 2, 100),
      ),
    );
    return [firstPage, ...remainingPages].flatMap((page) => page.results);
  },

  getForAgent: async (status?: ProgrammerServiceOrderStatus, page = 1, pageSize = 50): Promise<ProgrammerServiceOrderPage> =>
    getAgentServiceOrderPage(status, page, pageSize),

  getAllForAgent: async (): Promise<ProgrammerServiceOrder[]> => getAllAgentServiceOrders(),

  getAgentOfferings: async (programmerUserId: number): Promise<ProgrammerServiceOffering[]> =>
    (await api.get<ProgrammerServiceOffering[]>("/agent-portal/ecu/offerings", { params: { programmerUserId } })).data,

  getAgentServicePrices: async (programmerUserId: number): Promise<AgentEcuServicePrice[]> =>
    (await api.get<AgentEcuServicePrice[]>("/agent-portal/ecu/prices", { params: { programmerUserId } })).data,

  updateAgentServicePrice: async (programmerUserId: number, vehicleEcuServiceId: number, sellingPrice: number): Promise<AgentEcuServicePrice> =>
    (await api.put<AgentEcuServicePrice>("/agent-portal/ecu/prices", { programmerUserId, vehicleEcuServiceId, sellingPrice })).data,

  getAgentPayments: async (): Promise<ProgrammerServicePayment[]> =>
    (await api.get<ProgrammerServicePayment[]>("/agent-portal/ecu/payments")).data,

  getForProgrammerPayments: async (agentId?: string): Promise<ProgrammerServicePayment[]> =>
    (await api.get<ProgrammerServicePayment[]>("/programmer-portal/service-payments", {
      params: agentId ? { agentId } : {},
    })).data,

  confirmProgrammerPayment: async (paymentId: string): Promise<ProgrammerServicePayment> =>
    (await api.post<ProgrammerServicePayment>(`/programmer-portal/service-payments/${encodeURIComponent(paymentId)}/confirm`, { allocations: [] })).data,

  rejectProgrammerPayment: async (paymentId: string, reason: string): Promise<ProgrammerServicePayment> =>
    (await api.post<ProgrammerServicePayment>(`/programmer-portal/service-payments/${encodeURIComponent(paymentId)}/reject`, { reason })).data,

  getAgentDebt: async (): Promise<AgentEcuDebt> =>
    (await api.get<AgentEcuDebt>("/agent-portal/ecu/debt")).data,

  submitAgentPayment: async (payment: {
    amountAmd: number;
    method: ProgrammerServicePaymentMethod;
    paymentDate: string;
    receiptReference: string | null;
    comment: string | null;
    orderId: string;
    programmerUserId: number;
  }): Promise<ProgrammerServicePayment> =>
    (await api.post<ProgrammerServicePayment>("/agent-portal/ecu/payments", payment)).data,

  submitProgrammerPayment: async (payment: {
    amountAmd: number;
    method: ProgrammerServicePaymentMethod;
    paymentDate: string;
    receiptReference: string | null;
    comment: string | null;
    agentId: string | null;
    orderId: string;
  }): Promise<ProgrammerServicePayment> =>
    (await api.post<ProgrammerServicePayment>("/programmer-portal/service-payments", payment)).data,

  createForProgrammerAgent: async (agentId: string | null, vehicleEcuServiceId: number, vinCode: string): Promise<ProgrammerServiceOrder> =>
    (await api.post<ProgrammerServiceOrder>("/programmer-portal/service-orders", { agentId, vehicleEcuServiceId, vinCode })).data,

  getProgrammerCustomers: async (): Promise<ProgrammerCustomer[]> =>
    (await api.get<ProgrammerCustomer[]>("/programmer-portal/customers")).data,

  createProgrammerCustomer: async (customer: { name: string; phone: string; notes: string | null }): Promise<ProgrammerCustomer> =>
    (await api.post<ProgrammerCustomer>("/programmer-portal/customers", customer)).data,

  createCustomerOrder: async (order: { customerId: string | null; customerName: string | null; customerPhone: string | null; vehicleEcuServiceId: number; vinCode: string; notes: string | null }): Promise<ProgrammerServiceOrder> =>
    (await api.post<ProgrammerServiceOrder>("/programmer-portal/customer-orders", order)).data,

  createForAgentProgrammer: async (programmerUserId: number, vehicleEcuServiceId: number, agentSellingPrice: number, vinCode: string): Promise<ProgrammerServiceOrder> =>
    (await api.post<ProgrammerServiceOrder>("/agent-portal/ecu/orders", { programmerUserId, vehicleEcuServiceId, agentSellingPrice, vinCode })).data,

  updateVin: async (orderId: string, vinCode: string, mode: "programmer" | "agent"): Promise<ProgrammerServiceOrder> =>
    (await api.put<ProgrammerServiceOrder>(`${mode === "programmer" ? "/programmer-portal/service-orders" : "/agent-portal/ecu/orders"}/${encodeURIComponent(orderId)}/vin`, { vinCode })).data,

  updateAgentSellingPrice: async (orderId: string, sellingPrice: number): Promise<ProgrammerServiceOrder> =>
    (await api.put<ProgrammerServiceOrder>(`/agent-portal/ecu/orders/${encodeURIComponent(orderId)}/selling-price`, { sellingPrice })).data,

  updateStatus: async (orderId: string, status: ProgrammerServiceOrderStatus, note?: string): Promise<ProgrammerServiceOrder> =>
    (await api.put<ProgrammerServiceOrder>(`/programmer-portal/service-orders/${encodeURIComponent(orderId)}/status`, { status, note })).data,

  cancelAgentOrder: async (orderId: string): Promise<ProgrammerServiceOrder> =>
    (await api.put<ProgrammerServiceOrder>(`/agent-portal/ecu/orders/${encodeURIComponent(orderId)}/status`, { status: 4 })).data,

  getProgrammerNotifications: async (): Promise<ProgrammerNotificationPage> =>
    (await api.get<ProgrammerNotificationPage>("/programmer-portal/notifications", { params: { page: 1, pageSize: 30 } })).data,

  markProgrammerNotificationRead: async (notificationId: string): Promise<void> => {
    await api.put(`/programmer-portal/notifications/${encodeURIComponent(notificationId)}/read`);
  },

  getAgentEarnings: async (): Promise<{ completedSalesTotal: number; grossEarnings: number; currency: string }> =>
    (await api.get<{ completedSalesTotal: number; grossEarnings: number; currency: string }>("/agent-portal/ecu/earnings")).data,
};


