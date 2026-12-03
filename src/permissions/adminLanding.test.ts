import { describe, expect, it } from "vitest";
import { getAdminLandingPath } from "./adminLanding";

describe("getAdminLandingPath", () => {
  it("uses the Dashboard when it is available", () => {
    expect(
      getAdminLandingPath(
        new Set([
          "analytics.view",
          "analytics.finance-reports.dashboard.view",
          "calculator.view",
        ]),
      ),
    ).toBe("/finance-reports/dashboard");
  });

  it("falls back to an accessible page when Dashboard is disabled", () => {
    expect(
      getAdminLandingPath(
        new Set([
          "analytics.view",
          "analytics.finance-reports.view",
          "calculator.view",
        ]),
      ),
    ).toBe("/finance-reports");
  });

  it("prefers Calculator on mobile when it is available", () => {
    expect(
      getAdminLandingPath(
        new Set([
          "analytics.view",
          "analytics.finance-reports.dashboard.view",
          "calculator.view",
        ]),
        true,
      ),
    ).toBe("/calculator");
  });

  it("prefers another accessible page over an OTP-protected mobile Calculator landing", () => {
    expect(
      getAdminLandingPath(
        new Set([
          "analytics.view",
          "analytics.finance-reports.dashboard.view",
          "calculator.view",
        ]),
        true,
        new Set(["calculator.view"]),
      ),
    ).toBe("/finance-reports/dashboard");
  });

  it("uses an OTP-protected page when it is the only accessible landing", () => {
    expect(
      getAdminLandingPath(
        new Set(["calculator.view"]),
        true,
        new Set(["calculator.view"]),
      ),
    ).toBe("/calculator");
  });

  it("requires the Analytics parent permission for the Dashboard", () => {
    expect(
      getAdminLandingPath(
        new Set(["analytics.finance-reports.dashboard.view"]),
      ),
    ).toBeNull();
  });

  it("returns null if the user has no supported landing page", () => {
    expect(getAdminLandingPath(new Set(["analytics.view"]))).toBeNull();
  });
});
