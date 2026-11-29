export type ReceiptStatus = 1 | 2 | 3;

export type ExpenseAllocationMethod = 1 | 2 | 3 | 4 | 5 | 6;

export interface WarehouseExpenseType {
  id: number;
  name: string;
  defaultAllocationMethod: ExpenseAllocationMethod;
  isCapitalizable: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface WarehouseReceiptItem {
  id: number;
  productId: number;
  quantity: number;
  purchaseUnitPrice: number;
  purchaseTotal: number;
  weightKgSnapshot: number | null;
  volumeSnapshot: number | null;
  markupPercentageSnapshot: number | null;
  allocatedExpensesTotal: number;
  landedCostTotal: number;
  landedUnitCost: number;
  proposedSalePrice: number | null;
  approvedSalePrice: number | null;
  priceApprovedBy: number | null;
  priceApprovedAt: string | null;
}

export interface WarehouseReceiptAllocation {
  productId: number;
  amount: number;
}

export interface WarehouseReceiptExpense {
  id: number;
  expenseTypeId: number;
  expenseNameSnapshot: string;
  amount: number;
  currencyCode: string;
  allocationMethod: ExpenseAllocationMethod;
  isCapitalizableSnapshot: boolean;
  allocations: WarehouseReceiptAllocation[];
}

export interface WarehouseReceipt {
  id: number;
  warehouseId: number;
  status: ReceiptStatus;
  receiptDate: string;
  totalPurchaseAmount: number;
  totalAdditionalExpenses: number;
  totalLandedCost: number;
  createdBy: number;
  createdAt: string;
  confirmedBy: number | null;
  confirmedAt: string | null;
  items: WarehouseReceiptItem[];
  expenses: WarehouseReceiptExpense[];
}

export interface WarehouseReceiptItemInput {
  productId: number;
  quantity: number;
  purchaseUnitPrice: number;
}

export interface WarehouseReceiptExpenseInput {
  expenseTypeId: number;
  amount: number;
  allocationMethod: ExpenseAllocationMethod | null;
  manualAllocations: WarehouseReceiptAllocation[] | null;
}

export interface ProductReceivingSettings {
  id: number;
  code: string;
  weightKg: number | null;
  volume: number | null;
  markupPercentage: number | null;
}

export interface WarehousePriceProposal {
  receiptId: number;
  warehouseId: number;
  productId: number;
  currentSellingPrice: number;
  markupPercentage: number | null;
  landedUnitCost: number;
  proposedSalePrice: number | null;
}
