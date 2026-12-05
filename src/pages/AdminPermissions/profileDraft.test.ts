import { describe, expect, it } from "vitest";
import type {
  PermissionCatalogItem,
  PermissionModule,
} from "@/types/adminPermissions";
import {
  arePermissionDraftsEqual,
  changePermissionMode,
  getEnabledPermissionKeys,
  hasUnsupportedPermissionType,
  restorePermissionDraft,
  togglePermission,
} from "./profileDraft";

const permission = (
  key: string,
  flags: Partial<PermissionCatalogItem> = {},
): PermissionCatalogItem => ({
  key,
  name: key,
  description: null,
  displayName: key,
  isAdminAssignable: true,
  isReadOnlySafe: true,
  includeInAllExceptSelected: true,
  permissionType: "Page",
  frontendRoute: `/${key}`,
  ...flags,
});

const catalog: PermissionModule[] = [
  {
    moduleKey: "calculator",
    name: "Calculator",
    permissions: [
      permission("calculator.view"),
      permission("calculator.api", {
        permissionType: "API",
        frontendRoute: null,
      }),
    ],
  },
  {
    moduleKey: "products",
    name: "Products",
    permissions: [
      permission("products.view", {
        includeInAllExceptSelected: false,
      }),
    ],
  },
];

describe("admin permission profile drafts", () => {
  it("preserves FullAccess and all other permissions when one is disabled", () => {
    const fullAccess = { mode: "FullAccess" as const, rules: [] };
    const updated = togglePermission(
      fullAccess,
      catalog[0].permissions[0],
      false,
    );

    expect(updated).toEqual({
      mode: "FullAccess",
      rules: [
        {
          ruleType: "ExcludePermission",
          permissionKey: "calculator.view",
          moduleKey: null,
        },
      ],
    });
    expect(getEnabledPermissionKeys(catalog, updated)).toEqual(
      new Set(["calculator.api", "products.view"]),
    );
  });

  it("removes a FullAccess exclusion when the permission is enabled again", () => {
    const updated = togglePermission(
      {
        mode: "FullAccess",
        rules: [
          {
            ruleType: "ExcludePermission",
            permissionKey: "calculator.view",
            moduleKey: null,
          },
        ],
      },
      catalog[0].permissions[0],
      true,
    );

    expect(updated).toEqual({ mode: "FullAccess", rules: [] });
  });

  it("sends only selected Custom grants and no exclusion rules", () => {
    const custom = { mode: "Custom" as const, rules: [] };
    const firstGrant = togglePermission(
      custom,
      catalog[0].permissions[0],
      true,
    );
    const selected = togglePermission(
      firstGrant,
      catalog[0].permissions[1],
      true,
    );
    const deselected = togglePermission(
      selected,
      catalog[0].permissions[0],
      false,
    );

    expect(deselected.rules).toEqual([
      {
        ruleType: "GrantPermission",
        permissionKey: "calculator.api",
        moduleKey: null,
      },
    ]);
  });

  it("respects ReadOnlyAll and AllExceptSelected catalog flags", () => {
    expect(
      getEnabledPermissionKeys(catalog, { mode: "ReadOnlyAll", rules: [] }),
    ).toEqual(new Set(["calculator.view", "calculator.api", "products.view"]));
    expect(
      getEnabledPermissionKeys(
        catalog,
        { mode: "AllExceptSelected", rules: [] },
      ),
    ).toEqual(new Set(["calculator.view", "calculator.api"]));
  });

  it("carries current FullAccess exclusions when changing into FullAccess", () => {
    const changed = changePermissionMode(
      catalog,
      {
        mode: "Custom",
        rules: [
          {
            ruleType: "GrantPermission",
            permissionKey: "calculator.view",
            moduleKey: null,
          },
        ],
      },
      "FullAccess",
    );

    expect(changed.mode).toBe("FullAccess");
    expect(changed.rules).toEqual([
      {
        ruleType: "ExcludePermission",
        permissionKey: "calculator.api",
        moduleKey: null,
      },
      {
        ruleType: "ExcludePermission",
        permissionKey: "products.view",
        moduleKey: null,
      },
    ]);
    expect(getEnabledPermissionKeys(catalog, changed)).toEqual(
      new Set(["calculator.view"]),
    );
  });

  it("rejects edits for unsupported permission types", () => {
    const unsupported = permission("other.unknown", {
      permissionType: "FutureType",
    });
    const modules: PermissionModule[] = [
      { moduleKey: "other", name: "Other", permissions: [unsupported] },
    ];
    const draft = { mode: "Custom" as const, rules: [] };

    expect(hasUnsupportedPermissionType(modules)).toBe(true);
    expect(togglePermission(draft, unsupported, true)).toBe(draft);
  });

  it("compares saved and working drafts without losing unsaved changes", () => {
    const saved = { mode: "Custom" as const, rules: [] };
    const changed = togglePermission(saved, catalog[0].permissions[0], true);

    expect(arePermissionDraftsEqual(changed, saved)).toBe(false);
    expect(arePermissionDraftsEqual(saved, { ...saved, rules: [] })).toBe(true);
  });

  it("does not mark rule-order-only differences as unsaved", () => {
    const first = {
      mode: "Custom" as const,
      rules: [
        {
          ruleType: "GrantPermission" as const,
          permissionKey: "calculator.view",
          moduleKey: null,
        },
        {
          ruleType: "GrantPermission" as const,
          permissionKey: "calculator.api",
          moduleKey: null,
        },
      ],
    };

    expect(
      arePermissionDraftsEqual(first, {
        mode: "Custom",
        rules: [...first.rules].reverse(),
      }),
    ).toBe(true);
  });

  it("stores an exclusion for an AllExceptSelected permission toggle", () => {
    const changed = togglePermission(
      { mode: "AllExceptSelected", rules: [] },
      catalog[0].permissions[0],
      false,
    );

    expect(changed.rules).toEqual([
      {
        ruleType: "ExcludePermission",
        permissionKey: "calculator.view",
        moduleKey: null,
      },
    ]);
  });

  it("restores an independent copy of the saved profile draft when canceling", () => {
    const savedProfile = {
      mode: "Custom" as const,
      rules: [
        {
          ruleType: "GrantPermission" as const,
          permissionKey: "calculator.view",
          moduleKey: null,
        },
      ],
    };
    const restored = restorePermissionDraft(savedProfile);

    expect(restored).toEqual(savedProfile);
    expect(restored.rules).not.toBe(savedProfile.rules);
    expect(restored.rules[0]).not.toBe(savedProfile.rules[0]);
  });
});
