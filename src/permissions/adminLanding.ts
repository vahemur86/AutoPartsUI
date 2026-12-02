const ADMIN_LANDING_CANDIDATES = [
  {
    path: "/finance-reports/dashboard",
    permissionKeys: [
      "analytics.view",
      "analytics.finance-reports.dashboard.view",
    ],
  },
  {
    path: "/finance-reports",
    permissionKeys: ["analytics.view", "analytics.finance-reports.view"],
  },
  {
    path: "/reports",
    permissionKeys: ["analytics.view", "analytics.reports.view"],
  },
  {
    path: "/capital-sources",
    permissionKeys: ["analytics.view", "analytics.capital-sources.view"],
  },
  { path: "/calculator", permissionKeys: ["calculator.view"] },
  {
    path: "/products",
    permissionKeys: ["management.view", "products.catalog.view"],
  },
  {
    path: "/customers",
    permissionKeys: ["management.view", "customers.view"],
  },
  {
    path: "/settings",
    permissionKeys: ["management.view", "settings.view"],
  },
  {
    path: "/warehouses",
    permissionKeys: ["locations.view", "warehouses.view"],
  },
  { path: "/shops", permissionKeys: ["locations.view", "shops.view"] },
] as const;

export const getAdminLandingPath = (
  permissionKeys: ReadonlySet<string>,
  preferCalculator = false,
): string | null => {
  const candidates = preferCalculator
    ? [
        ADMIN_LANDING_CANDIDATES[4],
        ...ADMIN_LANDING_CANDIDATES.slice(0, 4),
        ...ADMIN_LANDING_CANDIDATES.slice(5),
      ]
    : ADMIN_LANDING_CANDIDATES;

  return (
    candidates.find((candidate) =>
      candidate.permissionKeys.every((key) => permissionKeys.has(key)),
    )?.path ?? null
  );
};
