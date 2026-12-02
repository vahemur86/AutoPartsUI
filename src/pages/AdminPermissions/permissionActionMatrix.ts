import type { PermissionModule } from "@/types/adminPermissions";

export const PERMISSION_MATRIX_ACTIONS = [
  "view",
  "create",
  "edit",
  "update",
  "delete",
  "approve",
] as const;

export type PermissionMatrixAction = (typeof PERMISSION_MATRIX_ACTIONS)[number];

export interface PermissionMatrixResource {
  key: string;
  name: string;
  route: string | null;
  permissions: Partial<
    Record<PermissionMatrixAction, PermissionModule["permissions"][number]>
  >;
}

export interface PermissionActionMatrix {
  actions: PermissionMatrixAction[];
  resources: PermissionMatrixResource[];
  remainingPermissions: PermissionModule["permissions"];
}

const getResourceName = (
  permission: PermissionModule["permissions"][number],
  action: PermissionMatrixAction,
) => {
  if (permission.permissionType === "Page") return permission.displayName;

  const actionPrefix = new RegExp(`^${action}\\s+`, "i");
  const resourceName = permission.displayName.replace(actionPrefix, "") || permission.displayName;
  return `${resourceName.charAt(0).toLocaleUpperCase()}${resourceName.slice(1)}`;
};

export const getPermissionActionMatrix = (
  module: PermissionModule,
): PermissionActionMatrix | null => {
  const resources = new Map<string, PermissionMatrixResource>();
  const matrixPermissions = new Set<PermissionModule["permissions"][number]>();

  for (const permission of module.permissions) {
    if (permission.permissionType !== "API" && permission.permissionType !== "Page") {
      continue;
    }

    const segments = permission.key.split(".");
    const resourceKey = segments.slice(0, -1).join(".");
    const action = PERMISSION_MATRIX_ACTIONS.find(
      (candidate) => candidate === segments.at(-1),
    );
    if (!resourceKey || !action) continue;

    let resource = resources.get(resourceKey);
    if (!resource) {
      resource = {
        key: resourceKey,
        name: getResourceName(permission, action),
        route: permission.permissionType === "Page" ? permission.frontendRoute : null,
        permissions: {},
      };
      resources.set(resourceKey, resource);
    }

    resource.permissions[action] = permission;
    if (permission.permissionType === "Page" && permission.frontendRoute) {
      resource.route = permission.frontendRoute;
      resource.name = permission.displayName;
    }
    matrixPermissions.add(permission);
  }

  if (resources.size === 0) return null;

  const availableActions = PERMISSION_MATRIX_ACTIONS.filter((action) =>
    [...resources.values()].some((resource) => resource.permissions[action]),
  );

  return {
    actions: availableActions,
    resources: [...resources.values()],
    remainingPermissions: module.permissions.filter(
      (permission) => !matrixPermissions.has(permission),
    ),
  };
};
