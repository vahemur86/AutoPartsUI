import { describe, expect, it } from "vitest";
import { getPageOtpErrorCode, getPageOtpErrorPhase, getPageOtpGatePhase, isOtpCodeExpired, isPageOtpPermissionDenied, normalizePageRoute, resolvePageOtpPermissionKey, shouldApplyPageOtpGate, updatePageOtpConfiguration } from "./pageOtp";
import type { PageOtpConfigurationItem } from "@/types/adminPermissions";

const page = (permissionKey: string, frontendRoute: string): PageOtpConfigurationItem => ({
  permissionKey,
  displayName: permissionKey,
  frontendRoute,
  enabled: true,
  version: 1,
});

describe("page OTP route resolution", () => {
  it("normalizes trailing slashes and query strings", () => {
    expect(normalizePageRoute("/reports/dashboard/?tab=year")).toBe("/reports/dashboard");
  });

  it("maps the dashboard and calculator even if the catalog omits them", () => {
    expect(resolvePageOtpPermissionKey("/finance-reports/dashboard", [])).toBe(
      "analytics.finance-reports.dashboard.view",
    );
    expect(resolvePageOtpPermissionKey("/calculator/", [])).toBe("calculator.view");
  });

  it("resolves catalog routes including parameterized routes", () => {
    expect(resolvePageOtpPermissionKey("/finance/reports/42", [
      page("analytics.reports.view", "/finance/reports/:reportId"),
      page("analytics.view", "/finance/*"),
    ])).toBe("analytics.reports.view");
  });


  it("ignores catalog entries without a usable frontend route", () => {
    expect(resolvePageOtpPermissionKey("/shops", [
      { ...page("shops.view", "/shops"), frontendRoute: null },
      { ...page("products.view", "/products"), frontendRoute: "   " },
    ])).toBeNull();
  });

  it("returns no permission for unmatched routes", () => {
    expect(resolvePageOtpPermissionKey("/products", [page("shops.view", "/shops")])).toBeNull();
  });
});

describe("page OTP error code parsing", () => {
  it.each(["OTP_INVALID", "OTP_EXPIRED", "OTP_LOCKED", "OTP_RATE_LIMITED", "OTP_NOT_CONFIGURED", "PAGE_PERMISSION_REQUIRED"])(
    "reads stable error code %s",
    (code) => expect(getPageOtpErrorCode({ response: { data: { code } } })).toBe(code),
  );


  it("reads backend errorCode responses", () => {
    expect(getPageOtpErrorCode({ response: { data: { errorCode: "OTP_EXPIRED" } } })).toBe("OTP_EXPIRED");
  });

  it("returns null for unrelated failures", () => {
    expect(getPageOtpErrorCode(new Error("offline"))).toBeNull();
  });
});

describe("page OTP configuration updates", () => {
  it("updates only the selected page and increments its concurrency version", () => {
    const first = page("shops.view", "/shops");
    const second = page("calculator.view", "/calculator");
    const result = updatePageOtpConfiguration([first, second], "shops.view", false);

    expect(result).toEqual([
      { ...first, enabled: false, version: 2 },
      second,
    ]);
    expect(first.enabled).toBe(true);
  });
});

describe("OTP modal state", () => {
  it.each([
    [{ enabled: false, verified: false }, "open"],
    [{ enabled: true, verified: true }, "open"],
    [{ enabled: true, verified: false }, "required"],
  ] as const)("uses backend status to determine route access", (status, expected) => {
    expect(getPageOtpGatePhase(status)).toBe(expected);
  });

  it.each([
    ["OTP_LOCKED", "locked"],
    ["OTP_NOT_CONFIGURED", "denied"],
    ["PAGE_PERMISSION_REQUIRED", "denied"],
    ["OTP_INVALID", "required"],
  ] as const)("maps %s into the appropriate modal state", (code, expected) => {
    expect(getPageOtpErrorPhase(code)).toBe(expected);
  });
});

describe("Admin-only page OTP routing", () => {
  it.each([
    ["Admin", true],
    ["SuperAdmin", false],
    ["Operator", false],
    ["Cashier", false],
    ["Programmer", false],
    [null, false],
  ] as const)("gates %s routes only for managed Admin roles", (role, expected) => {
    expect(shouldApplyPageOtpGate(role)).toBe(expected);
  });

  it("treats a forbidden status response as permission denied even without a code", () => {
    expect(isPageOtpPermissionDenied({ response: { status: 403, data: "" } })).toBe(true);
  });
});

describe("OTP code expiry feedback", () => {
  it("flags an expired requested code at the countdown deadline", () => {
    expect(isOtpCodeExpired(true, 1000, 1000)).toBe(true);
    expect(isOtpCodeExpired(true, 1500, 1000)).toBe(false);
    expect(isOtpCodeExpired(false, 500, 1000)).toBe(false);
    expect(isOtpCodeExpired(true, Number.NaN, 1000)).toBe(false);
  });
});
