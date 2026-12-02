export const LOCATION_PERMISSION_KEYS = {
  parent: "locations.view",
  warehouses: "warehouses.view",
  shops: "shops.view",
  workshop: "workshop.view",
} as const;

export const WAREHOUSE_PAGE_PERMISSION_KEYS = {
  totalBatches: "warehouses.total-batches.view",
  powderPackages: "warehouses.powder-packages.view",
  batchesToSale: "warehouses.batches-to-sale.view",
  soldBatches: "warehouses.sold-batches.view",
  adjustedSales: "warehouses.adjusted-sales.view",
  receiving: "warehouses.receiving.view",
  products: "warehouses.products.view",
  transferToShop: "warehouses.transfer-to-shop.view",
  profit: "warehouses.profit.view",
} as const;

export const SHOP_PAGE_PERMISSION_KEYS = {
  originReturn: "shops.origin-return.view",
  inspection: "shops.inspection.view",
} as const;

export const WORKSHOP_TAB_PERMISSION_KEYS = {
  pricing: "workshop.pricing.view",
  categories: "workshop.categories.view",
  employees: "workshop.employees.view",
  services: "workshop.services.view",
  programmers: "workshop.programmers.view",
} as const;

export const LOCATION_DATA_PERMISSION_KEYS = {
  warehouseCreate: "settings.warehouse.create",
  warehouseUpdate: "settings.warehouse.update",
  warehouseDelete: "settings.warehouse.delete",
  shopCreate: "settings.shops.create",
  shopUpdate: "settings.shops.update",
  shopDelete: "settings.shops.delete",
  shopPricingUpdate: "settings.shops.pricing.update",
  workshopCategoryCreate: "workshop.categories.create",
  workshopCategoryUpdate: "workshop.categories.update",
  workshopServiceCreate: "workshop.services.create",
  workshopServiceUpdate: "workshop.services.update",
  workshopEmployeeCreate: "workshop.employees.create",
  workshopEmployeeUpdate: "workshop.employees.update",
  workshopTemplateCreate: "workshop.templates.create",
  workshopTemplateUpdate: "workshop.templates.update",
  workshopPricingUpdate: "workshop.pricing.update",
  workshopProgrammerUpdate: "workshop.programmers.update",
} as const;

export const isPermissionManagedAdminRole = (
  role: string | null | undefined,
): boolean => {
  const normalizedRole = role?.toLocaleLowerCase();
  return normalizedRole === "admin" || normalizedRole === "superadmin";
};
