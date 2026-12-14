export const AgentStatus = {
  Active: 0,
  Inactive: 1,
  Suspended: 2,
  Blocked: 3,
} as const;

export const ClassificationOperator = {
  Equal: 0,
  NotEqual: 1,
  GreaterThan: 2,
  GreaterThanOrEqual: 3,
  LessThan: 4,
  LessThanOrEqual: 5,
} as const;

export const AgentClassificationMetric = {
  CompletedAdvances: 0,
  TotalAdvances: 1,
  OnTimeRepaymentPercent: 2,
  LateRepaymentCount: 3,
  OverdueAdvanceCount: 4,
  DefaultCount: 5,
  TotalExtensions: 6,
  AverageRepaymentDays: 7,
  AverageExtensionCount: 8,
  CurrentOutstandingAmount: 9,
  TotalRepaidAmount: 10,
  TotalPowderValue: 11,
} as const;

export type AgentStatus = (typeof AgentStatus)[keyof typeof AgentStatus];
export type ClassificationOperator = (typeof ClassificationOperator)[keyof typeof ClassificationOperator];
export type AgentClassificationMetric = (typeof AgentClassificationMetric)[keyof typeof AgentClassificationMetric];

export interface PagedResult<T> {
  totalItems: number;
  page: number;
  pageSize: number;
  results: T[];
}

export interface AgentTypeDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  priority: number;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface AgentDto {
  id: string;
  code: string;
  customerId: number;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  customer?: {
    id: number;
    fullName?: string | null;
    phone?: string | null;
    email?: string | null;
    customerTypeId?: number;
    customerType?: { id?: number; code?: string } | null;
  } | null;
  address?: string | null;
  registrationDate: string;
  status: AgentStatus;
  agentType?: AgentTypeDto | null;
  notes?: string | null;
  hasStandardPortalAccess: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface AgentProductDebtDto {
  agentId: string;
  contractId: string | null;
  outstandingAmountAmd: number;
  totalAdvancedAmountAmd: number;
  totalPaidAmountAmd: number;
  totalReturnedAmountAmd?: number;
}

export interface AgentProductCreditSaleItemDto {
  productId: number;
  productCode?: string | null;
  productSku?: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface AgentProductCreditSaleDto {
  saleId: number;
  saleDate: string;
  agentId: string;
  contractId: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
  items: AgentProductCreditSaleItemDto[];
}

export interface AgentProductCreditSalesParams {
  contractId?: string;
  page?: number;
  pageSize?: number;
}

export interface AgentProductDebtPaymentDto {
  id: string;
  agentId: string;
  agentContractId: string;
  amountAmd: number;
  cashRegisterId: number;
  cashSessionId: number;
  cashLedgerEntryId: number;
  paymentDate: string;
  createdBy: string;
}

export interface CreateAgentProductDebtPaymentRequest {
  amountAmd: number;
  contractId: string;
  idempotencyKey: string;
}

export interface AgentProductDebtReturnDto {
  id: string;
  agentContractId: string;
  agentAdvanceId: string;
  requestedAmountAmd: number;
  appliedAmountAmd: number;
  unresolvedExcessAmd: number;
  idempotencyKey: string;
  approvedAt: string;
  approvedBy: string;
}

export interface CreateAgentProductDebtReturnRequest {
  agentAdvanceId: string;
  amountAmd: number;
  idempotencyKey: string;
}

export interface AgentClassificationRuleConditionDto {
  id: string;
  metric: AgentClassificationMetric;
  operator: ClassificationOperator;
  value: number;
  logicalGroup: number;
  order: number;
}

export interface AgentClassificationRuleDto {
  id: string;
  agentTypeId: string;
  agentTypeCode?: string | null;
  name: string;
  description?: string | null;
  priority: number;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
  conditions: AgentClassificationRuleConditionDto[];
}

export interface CreateAgentRequest {
  customerId: number;
  code: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  agentTypeId: string;
  address?: string | null;
  notes?: string | null;
}

export interface UpdateAgentRequest {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  registrationDate: string;
  notes?: string | null;
  hasStandardPortalAccess?: boolean;
}

export interface AgentTypeRequest {
  code?: string | null;
  name: string;
  description?: string | null;
  priority: number;
}

export interface AgentTypeHistoryDto {
  id: string;
  agentId: string;
  previousType?: AgentTypeDto | null;
  newType?: AgentTypeDto | null;
  reason?: string | null;
  changedAt: string;
  changedBy: string;
}

export interface AgentContractFinancialSnapshotDto {
  contractId: string;
  contractNumber: string;
  status: string;
  totalAdvancedAmount: number;
  totalRepaidAmount: number;
  outstandingAmount: number;
  activeAdvancesCount: number;
}

export interface AgentFinancialSummaryAgentDto {
  id: string;
  name: string;
  code: string;
  status: string;
  totalAdvancedAmount: number;
  totalRepaidAmount: number;
  outstandingAmount: number;
}

export interface AgentFinancialSummaryContractDto {
  id: string;
  number: string;
  status: string;
  effectiveDate?: string | null;
  debtRepaymentPercent?: number | null;
  agentPayoutPercent?: number | null;
  excessBusinessPercent?: number | null;
  excessAgentPercent?: number | null;
  defaultRepaymentPeriodDays?: number | null;
  maximumExtensions?: number | null;
}

export interface AgentFinancialSummaryAdvanceDto {
  id: string;
  number: string;
  date?: string | null;
  amount: number;
  outstanding: number;
  status: string;
}

export interface AgentFinancialSummaryDeliveryDto {
  id: string;
  number: string;
  date?: string | null;
  valueAmd: number;
  status: string;
}

export interface AgentFinancialSummaryRepaymentDto {
  id: string;
  number: string;
  date?: string | null;
  debtRepaymentAmd: number;
  agentPayoutAmd: number;
  outstandingAfterAmd: number;
  source: string;
}

export interface AgentFinancialSummaryDto {
  agent: AgentFinancialSummaryAgentDto;
  contract: AgentFinancialSummaryContractDto;
  advances: AgentFinancialSummaryAdvanceDto[];
  recentDeliveries: AgentFinancialSummaryDeliveryDto[];
  recentRepayments: AgentFinancialSummaryRepaymentDto[];
}

export interface SaveAgentClassificationRuleRequest {
  agentTypeId: string;
  name: string;
  description?: string | null;
  priority: number;
  conditions: Omit<AgentClassificationRuleConditionDto, "id">[];
}
