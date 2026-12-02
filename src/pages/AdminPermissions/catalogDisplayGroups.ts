import type { PermissionCatalogItem, PermissionModule } from "@/types/adminPermissions";

export const PERMISSION_DISPLAY_GROUPS = [
  {
    id: "locations-group",
    titleKey: "locationsGroup",
    parentModuleKey: "locations",
    parentPermissionKey: "locations.view",
    childModuleKeys: ["warehouses", "shops", "workshop"],
  },
  {
    id: "management-group",
    titleKey: "managementGroup",
    parentModuleKey: "management",
    parentPermissionKey: "management.view",
    childModuleKeys: ["products", "customers", "settings"],
  },
  {
    id: "operations-group",
    titleKey: "operationsGroup",
    parentModuleKey: "operations",
    parentPermissionKey: "operations.view",
    childModuleKeys: [
      "operations-referrals",
      "operations-catalytic-suppliers",
      "operations-agents",
      "operations-service-tasks",
      "operations-vehicle-admin",
      "operations-car-catalyst",
      "operations-catalytic-converters",
    ],
  },
] as const;

export interface PermissionDisplayGroup {
  id: string;
  titleKey: string;
  parentModuleKey: string;
  parentPermission: PermissionCatalogItem;
  childModules: PermissionModule[];
}

export const getPermissionDisplayGroups = (
  filteredModules: PermissionModule[],
  catalog: PermissionModule[],
): PermissionDisplayGroup[] =>
  PERMISSION_DISPLAY_GROUPS.flatMap((definition) => {
    const parentPermission = catalog
      .find((module) => module.moduleKey === definition.parentModuleKey)
      ?.permissions.find(
        (permission) => permission.key === definition.parentPermissionKey,
      );
    if (!parentPermission) return [];

    const parentIsVisible = filteredModules.some(
      (module) => module.moduleKey === definition.parentModuleKey,
    );
    const childModules = filteredModules.filter((module) =>
      (definition.childModuleKeys as readonly string[]).includes(module.moduleKey),
    );
    if (!parentIsVisible && childModules.length === 0) return [];

    return [{
      id: definition.id,
      titleKey: definition.titleKey,
      parentModuleKey: definition.parentModuleKey,
      parentPermission,
      childModules,
    }];
  });

export const getStandalonePermissionModules = (
  filteredModules: PermissionModule[],
  groups: PermissionDisplayGroup[],
): PermissionModule[] => {
  const groupedModuleKeys = new Set(
    groups.flatMap((group) => [
      group.parentModuleKey,
      ...PERMISSION_DISPLAY_GROUPS.find((definition) => definition.id === group.id)!
        .childModuleKeys,
    ]),
  );
  return filteredModules.filter((module) => !groupedModuleKeys.has(module.moduleKey));
};
