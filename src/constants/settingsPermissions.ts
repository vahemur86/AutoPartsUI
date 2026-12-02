export const SETTINGS_PERMISSION_KEYS = {
  home: "settings.view",
  projectLanguages: "settings.project-languages.view",
  pageControl: "settings.page-control.view",
  translation: "settings.translation.view",
  shops: "settings.shops.view",
  warehouse: "settings.warehouse.view",
  cashRegisters: "settings.cash-registers.view",
  productSettings: "settings.product-settings.view",
  tags: "settings.tags.view",
  catalystPricing: "settings.catalyst-pricing.view",
  ironManagement: "settings.iron-management.view",
  customerTypes: "settings.customer-types.view",
  salePercentages: "settings.sale-percentages.view",
  offerIncreaseOptions: "settings.offer-increase-options.view",
  exchangeRates: "settings.exchange-rates.view",
  metalRates: "settings.metal-rates.view",
  hikvision: "settings.hikvision.view",
  kitco: "settings.kitco.view",
  rateAm: "settings.rate-am.view",
  azureEmail: "settings.azure-email.view",
  vehicleManagement: "settings.vehicle-management.view",
  catalystBuckets: "settings.catalyst-buckets.view",
  carCatalyst: "settings.car-catalyst.view",
  programmingPricing: "settings.programming-pricing.view",
  ironCatalystPowderFlow: "settings.iron-catalyst-powder-flow.view",
} as const;

export const SETTINGS_PAGE_PERMISSION_KEYS = Object.values(SETTINGS_PERMISSION_KEYS);

export const hasAnySettingsPermission = (
  hasPermission: (permissionKey: string) => boolean,
): boolean => SETTINGS_PAGE_PERMISSION_KEYS.some(hasPermission);
