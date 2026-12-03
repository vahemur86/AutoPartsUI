import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/index", () => ({
  api: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

import { api } from "@/services/index";
import { adminPermissionsService, invalidatePageOtpCatalogCache } from "./adminPermissions";

describe("adminPermissionsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidatePageOtpCatalogCache();
  });

  it("uses the backend search and pagination contract for Admins", async () => {
    const response = {
      page: 2,
      pageSize: 25,
      totalCount: 28,
      items: [],
    };
    vi.mocked(api.get).mockResolvedValue({ data: response });

    await expect(
      adminPermissionsService.getAdmins({
        search: "operator",
        page: 2,
        pageSize: 25,
      }),
    ).resolves.toEqual(response);
    expect(api.get).toHaveBeenCalledWith("/admin-permissions/admins", {
      params: { search: "operator", page: 2, pageSize: 25 },
    });
  });

  it("loads the catalog and selected Admin profile from their contract endpoints", async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: { userId: 7, rules: [] } });

    await adminPermissionsService.getCatalog();
    await adminPermissionsService.getProfile(7);

    expect(api.get).toHaveBeenNthCalledWith(1, "/admin-permissions/catalog");
    expect(api.get).toHaveBeenNthCalledWith(
      2,
      "/admin-permissions/admins/7/profile",
    );
  });

  it("sends complete mode, rule, and concurrency data on profile replacement", async () => {
    const request = {
      mode: "FullAccess" as const,
      expectedVersion: 4,
      expectedRowVersion: "AAAAAAAAB9E=",
      rules: [
        {
          ruleType: "ExcludePermission" as const,
          permissionKey: "calculator.view",
          moduleKey: null,
        },
      ],
    };
    vi.mocked(api.put).mockResolvedValue({
      data: { userId: 7, ...request, version: 5, rowVersion: "AAAAAAAACAA=" },
    });

    await adminPermissionsService.updateProfile(7, request);

    expect(api.put).toHaveBeenCalledWith(
      "/admin-permissions/admins/7/profile",
      request,
    );
  });

  it("propagates backend errors to the page for explicit feedback", async () => {
    const conflict = { response: { status: 409 } };
    vi.mocked(api.put).mockRejectedValue(conflict);

    await expect(
      adminPermissionsService.updateProfile(7, {
        mode: "Custom",
        rules: [],
      }),
    ).rejects.toBe(conflict);
  });
  it("loads catalog-backed page OTP configuration", async () => {
    const items = [{
      permissionKey: "calculator.view",
      displayName: "Calculator",
      frontendRoute: "/calculator",
      enabled: true,
      version: 3,
    }];
    vi.mocked(api.get).mockResolvedValue({ data: { items } });

    await expect(adminPermissionsService.getPageOtpConfiguration()).resolves.toEqual(items);
    expect(api.get).toHaveBeenCalledWith("/admin-permissions/page-otp");
  });

  it("loads Admin-readable OTP route metadata from the page OTP catalog", async () => {
    const items = [{
      permissionKey: "shops.view",
      displayName: "Shops",
      frontendRoute: "/shops",
      enabled: false,
      version: 2,
    }];
    vi.mocked(api.get).mockResolvedValue({ data: { items } });

    await expect(adminPermissionsService.getPageOtpCatalog()).resolves.toEqual(items);
    expect(api.get).toHaveBeenCalledWith("/page-otp/catalog");
  });

  it("reuses the OTP catalog briefly between landing and route checks", async () => {
    const items = [{
      permissionKey: "calculator.view",
      displayName: "Calculator",
      frontendRoute: "/calculator",
      enabled: true,
      version: 3,
    }];
    vi.mocked(api.get).mockResolvedValue({ data: { items } });

    await expect(adminPermissionsService.getPageOtpCatalog()).resolves.toEqual(items);
    await expect(adminPermissionsService.getPageOtpCatalog()).resolves.toEqual(items);

    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("sends enabled state and expected version when updating page OTP", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: undefined });

    await adminPermissionsService.setPageOtpEnabled("analytics.finance-reports.dashboard.view", true, 6);

    expect(api.put).toHaveBeenCalledWith(
      "/admin-permissions/page-otp/analytics.finance-reports.dashboard.view",
      { enabled: true, expectedVersion: 6 },
    );
  });

});
