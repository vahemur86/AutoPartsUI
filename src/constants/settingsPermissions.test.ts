import { describe, expect, it } from "vitest";
import {
  hasAnySettingsPermission,
  SETTINGS_PAGE_PERMISSION_KEYS,
  SETTINGS_PERMISSION_KEYS,
} from "./settingsPermissions";

describe("Settings page permission keys", () => {
  it("defines a unique permission for the landing page and every Settings subsection", () => {
    expect(SETTINGS_PAGE_PERMISSION_KEYS).toHaveLength(25);
    expect(new Set(SETTINGS_PAGE_PERMISSION_KEYS).size).toBe(25);
    expect(SETTINGS_PERMISSION_KEYS.customerTypes).toBe(
      "settings.customer-types.view",
    );
    expect(SETTINGS_PERMISSION_KEYS.ironCatalystPowderFlow).toBe(
      "settings.iron-catalyst-powder-flow.view",
    );
  });

  it("allows the Settings entry point when any Settings page is granted", () => {
    expect(
      hasAnySettingsPermission((key) => key === SETTINGS_PERMISSION_KEYS.shops),
    ).toBe(true);
    expect(hasAnySettingsPermission((key) => key === "calculator.view")).toBe(
      false,
    );
  });
});
