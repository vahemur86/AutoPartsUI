export type ProgrammerServiceOrderStatus = 0 | 1 | 2 | 3 | 4;
export type ProgrammerServicePaymentMethod = 0 | 1;
export type ProgrammerServicePaymentStatus = 0 | 1 | 2 | 3;

export interface ProgrammerServicePayment {
  id: string;
  agentId: string | null;
  programmerUserId: number;
  amountAmd: number;
  method: ProgrammerServicePaymentMethod;
  status: ProgrammerServicePaymentStatus;
  paymentDate: string;
  receiptReference: string | null;
  comment: string | null;
  createdAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
  allocatedAmountAmd: number;
  orderIds: string[];
}

export interface AgentEcuDebt {
  totalDebtAmd: number;
  confirmedPaymentsAmd: number;
  unallocatedAdvanceAmd: number;
  outstandingAmd: number;
}

export interface ProgrammerServiceOrderStatusHistory {
  previousStatus: ProgrammerServiceOrderStatus | null;
  newStatus: ProgrammerServiceOrderStatus;
  changedByUserId: number;
  changedAt: string;
  note: string | null;
}

export interface ProgrammerServiceOrder {
  id: string;
  programmerUserId: number;
  programmerName: string | null;
  agentId: string | null;
  programmerCustomerId: string | null;
  agentName: string | null;
  customerName: string | null;
  customerPhone: string | null;
  agentCode: string | null;
  programmerAgentTypeId: string | null;
  vehicleEcuServiceId: number;
  vinCode: string | null;
  serviceName: string | null;
  vehicleName: string | null;
  ecuName: string | null;
  status: ProgrammerServiceOrderStatus;
  programmerPriceSnapshot: number | null;
  sellingPriceSnapshot: number | null;
  paidAmountAmd: number;
  balanceAmd: number;
  currency: string;
  notes: string | null;
  createdAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  statusHistory: ProgrammerServiceOrderStatusHistory[];
}

export interface ProgrammerServiceOffering {
  vehicleEcuServiceId: number;
  programmerPrice: number;
  currency: string;
}

export interface AgentEcuServicePrice {
  vehicleEcuServiceId: number;
  programmerPrice: number;
  sellingPrice: number | null;
  currency: string;
}

export interface ProgrammerServiceOrderPage {
  totalItems: number;
  page: number;
  pageSize: number;
  results: ProgrammerServiceOrder[];
}
