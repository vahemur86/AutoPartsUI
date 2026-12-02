import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequirePermission } from "./RequirePermission";
import { EffectivePermissionsContext } from "./effectivePermissionsContext";
import {
  canAccessPermission,
  createEffectivePermissionsSnapshot,
} from "./effectivePermissionsState";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const renderProtectedRoute = (
  permissionKey: string,
  routeContent: string,
  status: "loading" | "ready" | "error",
  keys: string[] = [],
  parentPermissionKey?: string,
) => {
  const snapshot = createEffectivePermissionsSnapshot(status, keys);
  const providerValue = {
    ...snapshot,
    hasPermission: (key: string) => canAccessPermission(snapshot, key),
  };
  const routeGuard = createElement(RequirePermission, { permissionKey });
  const nestedRouteGuard = parentPermissionKey
    ? createElement(
        RequirePermission,
        { permissionKey: parentPermissionKey },
        routeGuard,
      )
    : routeGuard;
  const route = createElement(
    MemoryRouter,
    null,
    createElement(
      Routes,
      null,
      createElement(
        Route,
        {
          element: nestedRouteGuard,
        },
        createElement(Route, {
          path: "/",
          element: createElement("div", null, routeContent),
        }),
      ),
    ),
  );

  return renderToStaticMarkup(
    createElement(
      EffectivePermissionsContext.Provider,
      { value: providerValue },
      route,
    ),
  );
};

describe("RequirePermission routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the Calculator route when the effective response grants it", () => {
    expect(
      renderProtectedRoute(
        "calculator.view",
        "Calculator route content",
        "ready",
        ["calculator.view"],
      ),
    ).toContain("Calculator route content");
  });

  it("denies the route when the effective response omits the permission", () => {
    const markup = renderProtectedRoute(
      "calculator.view",
      "Calculator route content",
      "ready",
      ["products.view"],
    );

    expect(markup).toContain("permissionAccess.deniedTitle");
    expect(markup).not.toContain("Calculator route content");
  });

  it("does not render the route while permissions are loading", () => {
    const markup = renderProtectedRoute(
      "calculator.view",
      "Calculator route content",
      "loading",
      ["calculator.view"],
    );

    expect(markup).toContain("permissionAccess.loading");
    expect(markup).not.toContain("Calculator route content");
  });

  it("does not render the route when permission lookup fails", () => {
    const markup = renderProtectedRoute(
      "calculator.view",
      "Calculator route content",
      "error",
      ["calculator.view"],
    );

    expect(markup).toContain("permissionAccess.verificationFailed");
    expect(markup).not.toContain("Calculator route content");
  });

  it("gates the Settings route with settings.view", () => {
    const allowed = renderProtectedRoute(
      "settings.view",
      "Settings route content",
      "ready",
      ["settings.view"],
    );
    const denied = renderProtectedRoute(
      "settings.view",
      "Settings route content",
      "ready",
      [],
    );

    expect(allowed).toContain("Settings route content");
    expect(denied).toContain("permissionAccess.deniedTitle");
    expect(denied).not.toContain("Settings route content");
  });

  it("gates each Settings subsection independently", () => {
    const allowed = renderProtectedRoute(
      "settings.customer-types.view",
      "Customer types settings content",
      "ready",
      ["settings.customer-types.view"],
    );
    const denied = renderProtectedRoute(
      "settings.customer-types.view",
      "Customer types settings content",
      "ready",
      ["settings.shops.view"],
    );

    expect(allowed).toContain("Customer types settings content");
    expect(denied).toContain("permissionAccess.deniedTitle");
    expect(denied).not.toContain("Customer types settings content");
  });

  it.each([
    ["analytics.reports.view", "/reports"],
    ["analytics.finance-reports.view", "/finance-reports"],
    ["analytics.capital-sources.view", "/capital-sources"],
  ])("requires parent and %s for %s", (permissionKey, route) => {
    const allowed = renderProtectedRoute(
      permissionKey,
      `${route} route content`,
      "ready",
      ["analytics.view", permissionKey],
      "analytics.view",
    );
    const denied = renderProtectedRoute(
      permissionKey,
      `${route} route content`,
      "ready",
      [permissionKey],
      "analytics.view",
    );

    expect(allowed).toContain(`${route} route content`);
    expect(denied).toContain("permissionAccess.deniedTitle");
    expect(denied).not.toContain(`${route} route content`);
  });

  it("requires the Management parent permission in addition to a child permission", () => {
    const allowed = renderProtectedRoute(
      "settings.customer-types.view",
      "Customer types settings content",
      "ready",
      ["management.view", "settings.customer-types.view"],
      "management.view",
    );
    const denied = renderProtectedRoute(
      "settings.customer-types.view",
      "Customer types settings content",
      "ready",
      ["settings.customer-types.view"],
      "management.view",
    );

    expect(allowed).toContain("Customer types settings content");
    expect(denied).toContain("permissionAccess.deniedTitle");
    expect(denied).not.toContain("Customer types settings content");
  });
});
