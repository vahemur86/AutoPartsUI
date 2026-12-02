import { describe, expect, it } from "vitest";
import type { PermissionModule } from "@/types/adminPermissions";
import {
  getPermissionDisplayGroups,
  getStandalonePermissionModules,
} from "./catalogDisplayGroups";

const permission = (key: string) => ({
  key,
  name: key,
  description: null,
  isAdminAssignable: true,
  isReadOnlySafe: true,
  includeInAllExceptSelected: true,
  permissionType: "API",
  frontendRoute: null,
  displayName: key,
});

const catalog: PermissionModule[] = [
  { moduleKey: "analytics", name: "Analytics", permissions: [permission("analytics.view")] },
  { moduleKey: "locations", name: "Locations", permissions: [permission("locations.view")] },
  { moduleKey: "warehouses", name: "Warehouses", permissions: [permission("warehouses.view")] },
  { moduleKey: "shops", name: "Shops", permissions: [permission("shops.view")] },
  { moduleKey: "workshop", name: "Workshop", permissions: [permission("workshop.view")] },
  { moduleKey: "management", name: "Management", permissions: [permission("management.view")] },
  { moduleKey: "products", name: "Products", permissions: [permission("products.view")] },
  { moduleKey: "customers", name: "Customers", permissions: [permission("customers.view")] },
  { moduleKey: "settings", name: "Settings", permissions: [permission("settings.view")] },
  { moduleKey: "operations", name: "Operations", permissions: [permission("operations.view")] },
  { moduleKey: "operations-referrals", name: "Referrals", permissions: [permission("operations.referrals.view")] },
  { moduleKey: "operations-catalytic-suppliers", name: "Catalytic suppliers", permissions: [permission("operations.catalytic-suppliers.view")] },
  { moduleKey: "operations-agents", name: "Agents", permissions: [permission("operations.agents.view")] },
  { moduleKey: "operations-service-tasks", name: "Service tasks", permissions: [permission("operations.service-tasks.view")] },
  { moduleKey: "operations-vehicle-admin", name: "Vehicle administration", permissions: [permission("operations.vehicle-admin.view")] },
  { moduleKey: "operations-car-catalyst", name: "Car catalysts", permissions: [permission("operations.car-catalyst.view")] },
  { moduleKey: "operations-catalytic-converters", name: "Catalytic converters", permissions: [permission("operations.catalytic-converters.view")] },
  { moduleKey: "calculator", name: "Calculator", permissions: [permission("calculator.view")] },
];

describe("permission catalog display groups", () => {
  it("groups Operations, Locations, and Management child modules below their parent permissions", () => {
    const groups = getPermissionDisplayGroups(catalog, catalog);

    expect(groups.map((group) => group.parentPermission.key)).toEqual([
      "locations.view",
      "management.view",
      "operations.view",
    ]);
    expect(groups[0].childModules.map((module) => module.moduleKey)).toEqual([
      "warehouses",
      "shops",
      "workshop",
    ]);
    expect(groups[1].childModules.map((module) => module.moduleKey)).toEqual([
      "products",
      "customers",
      "settings",
    ]);
    expect(groups[2].childModules.map((module) => module.moduleKey)).toEqual([
      "operations-referrals",
      "operations-catalytic-suppliers",
      "operations-agents",
      "operations-service-tasks",
      "operations-vehicle-admin",
      "operations-car-catalyst",
      "operations-catalytic-converters",
    ]);
    expect(
      getStandalonePermissionModules(catalog, groups).map((module) => module.moduleKey),
    ).toEqual(["analytics", "calculator"]);
  });

  it("retains a parent when search matches only one of its child modules", () => {
    const group = getPermissionDisplayGroups([catalog[3]], catalog)[0];

    expect(group.parentPermission.key).toBe("locations.view");
    expect(group.childModules.map((module) => module.moduleKey)).toEqual(["shops"]);
  });

  it("does not invent a group when the catalog has no parent permission", () => {
    const withoutLocations = catalog.filter((module) => module.moduleKey !== "locations");
    const groups = getPermissionDisplayGroups(withoutLocations, withoutLocations);

    expect(groups.map((group) => group.parentPermission.key)).toEqual([
      "management.view",
      "operations.view",
    ]);
    expect(
      getStandalonePermissionModules(withoutLocations, groups).map((module) => module.moduleKey),
    ).toEqual(["analytics", "warehouses", "shops", "workshop", "calculator"]);
  });
});
