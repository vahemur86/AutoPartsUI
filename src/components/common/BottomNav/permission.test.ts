import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { EffectivePermissionsContext } from "@/permissions/effectivePermissionsContext";
import {
  canAccessPermission,
  createEffectivePermissionsSnapshot,
} from "@/permissions/effectivePermissionsState";

let BottomNav: typeof import("./index").BottomNav;
let store: typeof import("@/store/store").store;

beforeAll(async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
  });
  const [bottomNavModule, storeModule] = await Promise.all([
    import("./index"),
    import("@/store/store"),
  ]);
  BottomNav = bottomNavModule.BottomNav;
  store = storeModule.store;
});

const renderBottomNav = (permissionKeys: string[]) => {
  const snapshot = createEffectivePermissionsSnapshot(
    "ready",
    permissionKeys,
  );
  const value = {
    ...snapshot,
    hasPermission: (key: string) => canAccessPermission(snapshot, key),
  };

  return renderToStaticMarkup(
    createElement(Provider, {
      store,
      children: createElement(
        EffectivePermissionsContext.Provider,
        {
          value,
          children: createElement(
            MemoryRouter,
            { children: createElement(BottomNav) },
          ),
        },
      ),
    }),
  );
};

describe("BottomNav permission visibility", () => {
  it("shows Calculator only when the effective response grants it", () => {
    expect(renderBottomNav(["calculator.view"])).toContain(
      'aria-label="Calculator"',
    );
    expect(renderBottomNav(["products.view"])).not.toContain(
      'aria-label="Calculator"',
    );
  });

  it("shows Settings when the user has any Settings page permission", () => {
    expect(renderBottomNav(["settings.view"])).toContain(
      'aria-label="Settings"',
    );
    expect(renderBottomNav(["settings.customer-types.view"])).toContain(
      'aria-label="Settings"',
    );
    expect(renderBottomNav(["calculator.view"])).not.toContain(
      'aria-label="Settings"',
    );
  });
});
