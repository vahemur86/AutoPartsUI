import { describe, expect, it } from "vitest";
import type { PermissionCatalogItem, PermissionModule } from "@/types/adminPermissions";
import { getPermissionActionMatrix } from "./permissionActionMatrix";

const permission = (
  key: string,
  permissionType: string,
): PermissionCatalogItem => ({
  key,
  name: key,
  description: null,
  isAdminAssignable: true,
  isReadOnlySafe: false,
  includeInAllExceptSelected: true,
  permissionType,
  frontendRoute: null,
  displayName: key,
});

const module = (
  moduleKey: string,
  permissions: PermissionCatalogItem[],
): PermissionModule => ({ moduleKey, name: moduleKey, permissions });

describe("getPermissionActionMatrix", () => {
  it("renders real page and resource rows with only their existing actions", () => {
    const catalogModule = module("products", [
      { ...permission("products.catalog.view", "Page"), displayName: "Product catalog", frontendRoute: "/products/products-list" },
      { ...permission("products.create", "API"), displayName: "Create products" },
      { ...permission("products.update", "API"), displayName: "Update products" },
      { ...permission("products.delete", "API"), displayName: "Delete products" },
      { ...permission("products.image.manage", "API"), displayName: "Manage product images" },
    ]);

    const matrix = getPermissionActionMatrix(catalogModule);

    expect(matrix?.actions).toEqual(["view", "create", "update", "delete"]);
    expect(matrix?.resources).toEqual([
      {
        key: "products.catalog",
        name: "Product catalog",
        route: "/products/products-list",
        permissions: { view: catalogModule.permissions[0] },
      },
      {
        key: "products",
        name: "Products",
        route: null,
        permissions: {
          create: catalogModule.permissions[1],
          update: catalogModule.permissions[2],
          delete: catalogModule.permissions[3],
        },
      },
    ]);
    expect(matrix?.remainingPermissions.map((item) => item.key)).toEqual([
      "products.image.manage",
    ]);
    expect(
      matrix!.resources.flatMap((resource) => Object.values(resource.permissions)).length +
        matrix!.remainingPermissions.length,
    ).toBe(catalogModule.permissions.length);
  });

  it("groups page view and CRUD actions for the same resource in one row", () => {
    const catalogModule = module("customers", [
      { ...permission("customers.view", "Page"), displayName: "Customers", frontendRoute: "/customers" },
      { ...permission("customers.create", "API"), displayName: "Create customers" },
      { ...permission("customers.update", "API"), displayName: "Update customers" },
      { ...permission("customers.delete", "API"), displayName: "Delete customers" },
      { ...permission("customers.type.update", "API"), displayName: "Change customer type" },
    ]);

    const matrix = getPermissionActionMatrix(catalogModule);

    expect(matrix?.actions).toEqual(["view", "create", "update", "delete"]);
    expect(matrix?.resources).toHaveLength(2);
    expect(matrix?.resources[0]).toMatchObject({
      key: "customers",
      name: "Customers",
      route: "/customers",
      permissions: {
        view: catalogModule.permissions[0],
        create: catalogModule.permissions[1],
        update: catalogModule.permissions[2],
        delete: catalogModule.permissions[3],
      },
    });
    expect(matrix?.resources[1]).toMatchObject({
      key: "customers.type",
      name: "Change customer type",
      permissions: { update: catalogModule.permissions[4] },
    });
    expect(matrix?.remainingPermissions).toEqual([]);
  });

  it("keeps unknown action keys and unsupported permission types in the existing tree", () => {
    const catalogModule = module("operations.agents", [
      permission("operations.agents.view", "Page"),
      permission("operations.agents.approve", "API"),
      permission("operations.agents.archive", "API"),
      permission("operations.agents.custom", "Unknown"),
    ]);

    const matrix = getPermissionActionMatrix(catalogModule);

    expect(matrix?.actions).toEqual(["view", "approve"]);
    expect(matrix?.resources).toHaveLength(1);
    expect(matrix?.remainingPermissions.map((item) => item.key)).toEqual([
      "operations.agents.archive",
      "operations.agents.custom",
    ]);
  });
});
