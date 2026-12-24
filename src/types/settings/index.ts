/* eslint-disable @typescript-eslint/no-explicit-any */

// Languages
export interface Language {
  id: number;
  code: string;
  name: string;
  isDefault: boolean;
  isEnabled: boolean;
  flag?: string;
}

// Shop & Warehouse
export interface ExistingShop {
  id: string;
  name: string;
  enabled: boolean;
}

export interface Warehouse {
  id: number;
  code: string;
}

export interface Shop {
  id: number;
  code: string;
  warehouseId: number;
}

export interface ShopPricing {
  id: number;
  shopId: number;
  markupPercentage: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface Tag {
  id: number;
  name: string;
}

export interface Task {
  id: number;
  code: string;
  laborCost: number | null;
  shopId?: number | null;
  warehouseId?: number | null;
  paymentDay?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceCategoryItem {
  id: number;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceCategoryCreatePayload {
  code: string;
  name: string;
  description?: string;
  displayOrder: number;
}

export interface ServiceCategoryUpdatePayload {
  id: number;
  name: string;
  description?: string;
  displayOrder: number;
}

export type EmployeeSalaryType =
  | "FixedDaily"
  | "PercentageBased"
  | "ProgrammerPricing";
export type EmployeeType = "Regular" | "Director";
export type EmployeeAttendanceStatus = "Present" | "Absent";

export interface EmployeeItem {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  phone: string;
  shopId: number;
  shopCode?: string;
  serviceCategoryId: number;
  serviceCategoryName?: string;
  hireDate: string;
  isActive: boolean;
  employeeType: EmployeeType;
  powderBonusKgThreshold?: number | null;
  powderBonusAmount?: number | null;
  salaryType: EmployeeSalaryType;
  fixedDailySalary: number;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmployeeCreatePayload {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  shopId: number;
  serviceCategoryId: number;
  hireDate: string;
  employeeType: EmployeeType;
  powderBonusKgThreshold?: number;
  powderBonusAmount?: number;
  salaryType: EmployeeSalaryType;
  fixedDailySalary: number;
  notes?: string;
}

export interface EmployeeUpdatePayload {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  shopId: number;
  serviceCategoryId: number;
  employeeType: EmployeeType;
  powderBonusKgThreshold?: number;
  powderBonusAmount?: number;
  salaryType: EmployeeSalaryType;
  fixedDailySalary: number;
  notes?: string;
}

export interface EmployeeServicePercentageItem {
  id: number;
  serviceId: number;
  serviceName: string;
  employeeId: number;
  employeeFullName: string;
  percentage: number;
}

export interface EmployeeDepositItem {
  id: number;
  employeeId: number;
  employeeFullName: string;
  amount: number;
  remainingBalance: number;
  notes?: string | null;
  createdAt: string;
  fullyRecoveredAt?: string | null;
  isActive: boolean;
}

export interface EmployeeAttendanceItem {
  id: number;
  employeeId: number;
  employeeFullName: string;
  workDate: string;
  status: EmployeeAttendanceStatus;
  source?: "Manual" | "ServiceOrder" | "Hikvision" | "System" | string;
  notes?: string | null;
  createdAt: string;
}

export interface EmployeeSalaryRecordItem {
  id?: number;
  employeeId: number;
  employeeFullName: string;
  employeeType: EmployeeType;
  shopId?: number;
  workDate: string;
  salaryType: EmployeeSalaryType;
  grossSalary: number;
  depositDeduction: number;
  depositRemainingAfter: number;
  netPayable: number;
  createdAt?: string;
  isPaid?: boolean;
  paidAt?: string | null;
  paidByUserId?: string | number | null;
  directorPowderQuantityKg?: number | null;
  directorPowderBonusKgThreshold?: number | null;
  directorPowderBonusAmount?: number | null;
  directorPowderBonus?: number | null;
  directorPowderBonusIncludedInNetPayable?: boolean;
  calculationSource?: string | null;
}

export interface EmployeeUnpaidSalarySummary {
  employeeId: number;
  employeeFullName: string;
  employeeType?: EmployeeType;
  salaryType?: EmployeeSalaryType;
  firstUnpaidDate?: string | null;
  lastIncludedDate?: string | null;
  salaryPeriodEndDate?: string | null;
  unpaidRecordCount: number;
  totalUnpaidGrossSalary: number;
  recordedDepositDeductions: number;
  netPayableAmount: number;
  activeAdvanceBalance: number;
  paymentAllowed: boolean;
  paymentBlockedReason?: string | null;
  directorPowderQuantityKg?: number | null;
  directorPowderBonus?: number | null;
  directorPowderBonusIncludedInNetPayable?: boolean;
}

export interface EmployeeUnpaidSalaryPaymentResult {
  employeeId: number;
  employeeFullName: string;
  paidRecordCount?: number;
  totalUnpaidGrossSalary: number;
  recordedDepositDeductions: number;
  netPayableAmount: number;
  activeAdvanceBalance: number;
  paidAt?: string | null;
}

export interface EmployeeServicePercentagePayload {
  serviceId: number;
  employeeId: number;
  percentage: number;
}

export interface EmployeeDepositPayload {
  employeeId: number;
  amount: number;
  notes?: string;
}

export interface EmployeeDepositsAllParams {
  shopId?: number;
  activeOnly?: boolean;
}

export interface EmployeeAttendancePayload {
  employeeId: number;
  workDate: string;
  status: EmployeeAttendanceStatus;
  notes?: string | null;
}

export interface EmployeesOnDutyParams {
  shopId: number;
  serviceCategoryId: number;
  date?: string;
  cashRegisterId?: number;
}

export interface EmployeeSalaryCalculatePayload {
  workDate: string;
  shopId?: number;
  employeeId?: number;
}

export interface ServiceCatalogItem {
  id: number;
  code: string;
  name: string;
  description?: string;
  serviceCategoryId: number;
  serviceCategoryName?: string;
  internalCost: number;
  estimatedDurationMinutes: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceCreatePayload {
  code: string;
  name: string;
  description?: string;
  serviceCategoryId: number;
  internalCost: number;
  estimatedDurationMinutes: number;
}

export interface ServiceUpdatePayload {
  id: number;
  name: string;
  description?: string;
  serviceCategoryId: number;
  internalCost: number;
  estimatedDurationMinutes: number;
}

export interface VehicleServiceTemplateLineItem {
  id?: number;
  serviceId: number;
  serviceName?: string;
  serviceCategoryId?: number;
  serviceCategoryName?: string;
  internalCost?: number;
  customerPrice: number | null;
  employeeId?: number;
  profit?: number | null;
  profitMargin?: number | null;
  isProgrammerService?: boolean;
  bestProgrammerUserId?: number | null;
  bestProgrammerUsername?: string | null;
  programmerServiceCost?: number | null;
  programmerSellingPrice?: number | null;
  programmerProfit?: number | null;
}

export interface VehicleServiceTemplateItem {
  id: number;
  brandId: number;
  brandName?: string;
  modelId: number;
  modelName?: string;
  year: number;
  fuelTypeId?: number;
  fuelTypeName?: string;
  engineId?: number;
  engineName?: string;
  location: string;
  electricityPrice: number;
  serviceCategoryId?: number;
  serviceCategoryName?: string;
  categories?: VehicleServiceTemplateCategoryItem[];
  notes?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string | null;
  items: VehicleServiceTemplateLineItem[];
}

export interface VehicleServiceTemplateCategoryItem {
  serviceCategoryId: number;
  serviceCategoryName?: string;
  isProgrammerCategory?: boolean;
  services: VehicleServiceTemplateLineItem[];
}

export interface VehicleServiceTemplateUpsertPayload {
  brandId: number;
  modelId: number;
  year: number;
  fuelTypeId: number;
  engineId: number;
  location: string;
  electricityPrice: number;
  serviceCategoryId?: number;
  notes?: string;
  services?: Array<{
    serviceId: number;
    customerPrice: number;
  }>;
  categories: Array<{
    serviceCategoryId: number;
    services: Array<{
      serviceId: number;
      customerPrice: number;
    }>;
  }>;
}

export type VehicleServiceTemplateCreatePayload =
  VehicleServiceTemplateUpsertPayload;

export interface VehicleServiceTemplateUpdatePayload
  extends VehicleServiceTemplateUpsertPayload {
  id: number;
}

export interface CreateVehiclePayload {
  brandId: number;
  modelId: number;
  fuelTypeId: number;
  engineId: number;
  marketId: number;
  horsePower: number;
  driveTypeId: number;
}

export interface VehicleFilter {
  brandId?: number;
  modelId?: number;
  fuelTypeId?: number;
  engineId?: number;
  marketId?: number;
  driveTypeId?: number;
  year?: number;
  hpMin?: number;
  hpMax?: number;
  page?: number;
  pageSize?: number;
  bucketCode?: string;
  cashRegisterId?: number;
}

export interface MetalRate {
  id: number;
  currencyCode: string;
  ptPricePerGram: number;
  pdPricePerGram: number;
  rhPricePerGram: number;
  effectiveFrom: string;
  isActive: boolean;
}

export interface MetalPrice {
  metalName: string;
  price: number;
}

export interface ExistingItem {
  id: string;
  name: string;
}

// Product Settings
export interface ProductSettingItem {
  id: number;
  code: string;
  name?: string;
  parentCategoryId?: number | null;
  level?: number;
  isActive?: boolean;
  displayOrder?: number;
  canHaveProducts?: boolean;
  enabled?: boolean;
}

export interface CategoryNode {
  id: number;
  code: string;
  name?: string;
  parentCategoryId: number | null;
  parentName?: string | null;
  level: number;
  isActive: boolean;
  displayOrder: number;
  canHaveProducts?: boolean;
  subCategories: CategoryNode[];
}

export interface CategoriesTreeResponse {
  rootCategories: CategoryNode[];
}

export interface CreateCategoryPayload {
  code: string;
  parentCategoryId: number | null;
  displayOrder: number;
}

export interface UpdateCategoryPayload {
  id: number;
  code: string;
  parentCategoryId: number | null;
  isActive: boolean;
  displayOrder: number;
}

// Exchange Rates
export interface ExchangeRate {
  id: number;
  baseCurrencyCode: string;
  quoteCurrencyCode: string;
  rate: number;
  effectiveFrom: string;
  isActive: boolean;
  createdAt: string;
  createdByUserId: number;
}

export interface CurrentUsdAmdExchangeRate {
  rate: number;
  scrapedAt?: string;
  source?: string;
}

export interface CreateExchangeRate {
  baseCurrencyCode: string;
  quoteCurrencyCode: string;
  rate: number;
  effectiveFrom: string;
  isActive: boolean;
}

export type DataKey = "brands" | "categories" | "unitTypes" | "boxSizes";
export type TabId = "brand" | "category" | "unitType" | "boxSize";

type TabActions = {
  fetch: () => any;
  add: (code: string) => any;
  update: (payload: { id: number; code: string }) => any;
  remove: (id: number) => any;
};

export type TabConfig = {
  dataKey: DataKey;
  actions: TabActions;
};

export type CrudService<TItem> = {
  create: (code: string) => Promise<TItem>;
  getAll: () => Promise<TItem[]>;
  delete: (id: number) => Promise<unknown>;
  update: (id: number, code: string) => Promise<TItem>;
};

export type ProductSettingsTab = {
  id: TabId;
  label: string;
  type: string;
  service: CrudService<ProductSettingItem>;
};

export type Vehicle = {
  id: string;
  brand: string;
  model: string;
  year: number;
  engine: string;
  fuelType: string;
  market: string;
  horsePower: number;
  driveType: string;
  bucketCodes?: string[];
};

export interface VehicleDefinition {
  lang: string;
  brands: Array<{ id: number; code: string; name: string }>;
  models: Array<{ id: number; code: string; name: string }>;
  fuelTypes: Array<{ id: number; code: string; name: string }>;
  engines: Array<{ id: number; code: string; name: string }>;
  markets?: Array<{ id: number; code: string; name: string }>;
  driveTypes?: Array<{ id: number; code: string; name: string }>;
}

export interface VehicleDefinitionByBucket {
  id: number;
  brand: { id: number; code: string; name: string };
  bucketCodes: string[];
  driveType?: { id: number; code: string; name: string };
  engine: { id: number; code: string; name: string };
  fuelType: { id: number; code: string; name: string };
  market?: { id: number; code: string; name: string };
  horsePower: number;
  model: { id: number; code: string; name: string };
  year: number;
  totalItems: number;
}

export interface VehicleLookupItem {
  id: number;
  name: string;
}

export interface VehicleLookupModelItem extends VehicleLookupItem {
  brandId?: number;
}

export interface VehicleDefinitionLookups {
  brands: VehicleLookupItem[];
  models: VehicleLookupModelItem[];
  trimNames: VehicleLookupItem[];
  fuelTypes: VehicleLookupItem[];
  engines: VehicleLookupItem[];
  markets: VehicleLookupItem[];
  driveTypes: VehicleLookupItem[];
  years?: number[];
}

export interface VehicleDefinitionSearchItem {
  id: number;
  brand: VehicleLookupItem;
  model: VehicleLookupItem;
  trimName?: VehicleLookupItem | null;
  fuelType: VehicleLookupItem;
  engine: VehicleLookupItem;
  market: VehicleLookupItem;
  horsePower: number;
  driveType: VehicleLookupItem;
  year: number;
}

export interface VehicleDefinitionSearchParams {
  brandId?: number;
  brandIds?: number[];
  modelId?: number;
  modelIds?: number[];
  trimNameId?: number;
  trimNameIds?: number[];
  fuelTypeId?: number;
  fuelTypeIds?: number[];
  engineId?: number;
  engineIds?: number[];
  marketId?: number;
  marketIds?: number[];
  driveTypeId?: number;
  driveTypeIds?: number[];
  hpMin?: number;
  hpMax?: number;
  year?: number;
  years?: number[];
  search?: string;
  page?: number;
  pageSize?: number;
  lang?: string;
  onlyWithAttachedServices?: boolean;
}

export interface VehicleDefinitionSearchResponse {
  totalItems: number;
  page: number;
  pageSize: number;
  results: VehicleDefinitionSearchItem[];
}

export interface ProgrammingServiceItem {
  id: number;
  code?: string;
  name: string;
  description?: string;
  serviceCategoryId?: number;
  serviceCategoryName?: string;
  internalCost?: number;
  estimatedDurationMinutes?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface ProgrammingServiceWithPricingItem {
  id: number;
  code?: string;
  name: string;
  serviceCategoryId?: number;
  serviceCategoryName?: string;
  internalCost?: number;
  isActive?: boolean;
  hasProgrammerPricing: boolean;
  bestProgrammerUserId?: number | null;
  bestProgrammerUsername?: string | null;
  programmerServiceCost?: number | null;
  programmerSellingPrice?: number | null;
  programmerProfit?: number | null;
}

export interface ProgrammingServicesWithPricingParams {
  brandId: number;
  modelId: number;
  year: number;
  fuelTypeId: number;
  engineId: number;
}

export interface ProgrammingPricingEntry {
  id: number;
  vehicleDefinitionId: number;
  vehicleName: string;
  location?: string;
  serviceId: number;
  serviceName: string;
  programmerUserId: number;
  programmerUsername: string;
  serviceCost: number;
  sellingPrice: number;
  profit: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface AddProgrammingPricingPayload {
  brandId: number;
  modelId: number;
  years?: number[];
  fuelTypeIds?: number[];
  engineIds?: number[];
  marketIds?: number[];
  locations?: string[];
  notes?: string;
  services: Array<{
    serviceId: number;
    serviceCost: number;
    sellingPrice: number;
  }>;
}

export interface UpdateProgrammingMyCostPayload {
  id: number;
  serviceCost: number;
  sellingPrice: number;
}

export interface UpdateProgrammingAdminSellingPricePayload {
  id: number;
  sellingPrice: number;
}

export interface VehicleBestProgrammerPricingService {
  serviceId: number;
  serviceName: string;
  categoryName: string;
  internalCost: number;
  customerPrice: number | null;
  profit: number | null;
  isPriced: boolean;
  bestProgrammerUserId: number | null;
  bestProgrammerUsername: string | null;
  bestProgrammerServiceCost: number | null;
  bestProgrammerSellingPrice: number | null;
  bestProgrammerProfit: number | null;
}

export interface ProgrammerReportByServiceItem {
  serviceEstimateId: number;
  serviceId: number;
  serviceName: string;
  timesPerformed: number;
  totalProgrammerCost: number;
}

export interface ProgrammerReportResponse {
  programmerUserId: number | null;
  employeeId: number;
  from: string | null;
  to: string | null;
  totalServicesPerformed: number;
  totalProgrammerCost: number;
  totalPaidToProgrammer: number;
  remainingToPay: number;
  byService: ProgrammerReportByServiceItem[];
}

export interface VehicleBestProgrammerPricingResponse {
  vehicleDefinitionId: number;
  vehicleName: string;
  brandName: string;
  modelName: string;
  services: VehicleBestProgrammerPricingService[];
}

export interface CatalystBucket {
  id: number;
  code: string;
  weight: number;
  ptWeight: number;
  pdWeight: number;
  rhWeight: number;
  isActive: boolean;
  catalystTypeId: number;
}

export interface CatalystBucketByGroupItem {
  id: number;
  code: string;
  name: string | null;
  weight: number;
  ptWeight: number;
  pdWeight: number;
  rhWeight: number;
  prices: Record<string, number>;
}

export interface CatalystBucketByGroup {
  requestedCode: string;
  groupCode: string;
  currencyCode: string;
  items: CatalystBucketByGroupItem[];
  totals: Record<string, number>;
}

export interface CatalystBucketQuoteGroup {
  requestedCode: string;
  groupCode: string;
  currencyCode: string;
  items: Array<{
    id: number;
    code: string;
    name: string | null;
    weight: number;
    ptWeight: number;
    pdWeight: number;
    rhWeight: number;
    catalystTypeId: number;
    price: number;
  }>;
  totalPrice: number;
}

export interface CustomerType {
  id: number;
  code: string;
  isDefault: boolean;
  bonusPercent: number;
  isActive: boolean;
  preventInventoryMerge: boolean;
}

export interface OfferIncreaseOption {
  id: number;
  shopId: number;
  order: number;
  percent: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Sale Percentages
export interface SalePercentage {
  id: number;
  percentage: number;
  isActive: boolean;
}

export interface CatalystPricing {
  id: number;
  ptReducePercent: number;
  pdReducePercent: number;
  rhReducePercent: number;
  transportCost1UsdPerKg: number;
  transportCost2UsdPerKg: number;
  commissionPercent: number;
  customerMargins: CustomMargins[];
}

export interface CustomMargins {
  customerTypeId: number;
  customerTypeCode: string;
  profitMarginPercent: number;
}

// Car Catalyst
export interface CarCatalystComposition {
  id?: number;
  code?: string;
  type: number;
  weightKg?: number | null;
  pt_g?: number | null;
  pd_g?: number | null;
  rh_g?: number | null;
  pricePerKg?: number | null;
  totalPrice?: number | null;
}

export interface CarCatalystBucket {
  id?: number;
  side: number;
  positionIndex?: number;
  quantity?: number;
  code: string;
  compositions?: CarCatalystComposition[];
  weightKg?: number;
  pt_g?: number;
  pd_g?: number;
  rh_g?: number;
}

export interface CreateCarCatalyst {
  vehicleDefinitionId: number;
  birkaId?: number;
  country: number;
  engineVolume: number;
  buckets: CarCatalystBucket[];
}

export interface CarCatalyst {
  id: number;
  vehicleDefinitionId?: number | null;
  birkaId?: number;
  birkaName?: string;
  brandId: number;
  modelId: number;
  year: number;
  yearFrom?: number;
  yearTo?: number;
  country: number;
  engineVolume: number;
  engineId?: number;
  fuelTypeId?: number;
  driveTypeId?: number;
  trimName?: string | null;
  side: number;
  buckets: CarCatalystBucket[];
  totalWeightKg?: number;
  totalPt_g?: number;
  totalPd_g?: number;
  totalRh_g?: number;
  averagePt_g?: number;
  averagePd_g?: number;
  averageRh_g?: number;
  totalIronPrice?: number;
  hasCeramic?: boolean;
  hasFilter?: boolean;
  hasDiesel?: boolean;
}
export interface CarCatalystSearchParams {
  code?: string;
  vehicleDefinitionId?: number;
  brandId?: number;
  modelId?: number;
  fromYear?: number;
  toYear?: number;
  countryId?: number;
  birkaId?: number;
  engineId?: number;
  fuelTypeId?: number;
  driveTypeId?: number;
  trimName?: string;
}
