import { describe, expect, it } from "vitest";
import {
  canAccessPermission,
  createEffectivePermissionsSnapshot,
  shouldFetchEffectivePermissions,
} from "./effectivePermissionsState";

describe("effective permission request decisions", () => {
  it.each(["/login", "/set-password", "/agent-portal"])(
    "does not request permissions on public route %s",
    (pathname) => {
      expect(shouldFetchEffectivePermissions(true, "token", "admin", pathname)).toBe(false);
    },
  );

  it("requests permissions for an authenticated Admin on a protected route", () => {
    expect(shouldFetchEffectivePermissions(true, "token", "admin", "/calculator")).toBe(true);
  });

  it("does not request permissions for unauthenticated or non-admin users", () => {
    expect(shouldFetchEffectivePermissions(false, null, null, "/calculator")).toBe(false);
    expect(shouldFetchEffectivePermissions(true, "token", "operator", "/calculator")).toBe(false);
  });
});

describe("effective permission access decisions", () => {
  it("allows an Admin only when the authenticated response includes the key", () => {
    const snapshot = createEffectivePermissionsSnapshot("ready", [
      "calculator.view",
    ]);

    expect(canAccessPermission(snapshot, "calculator.view")).toBe(true);
  });

  it("denies access when a ready response omits the permission", () => {
    const snapshot = createEffectivePermissionsSnapshot("ready", [
      "products.view",
    ]);

    expect(canAccessPermission(snapshot, "calculator.view")).toBe(false);
  });

  it("fails closed while the effective permission request is loading", () => {
    const snapshot = createEffectivePermissionsSnapshot("loading", [
      "calculator.view",
    ]);

    expect(snapshot.permissionKeys.size).toBe(0);
    expect(canAccessPermission(snapshot, "calculator.view")).toBe(false);
  });

  it("fails closed after an API error without retaining prior permissions", () => {
    const snapshot = createEffectivePermissionsSnapshot("error", [
      "calculator.view",
    ]);

    expect(snapshot.permissionKeys.size).toBe(0);
    expect(canAccessPermission(snapshot, "calculator.view")).toBe(false);
  });

  it("does not grant SuperAdmin an implicit bypass", () => {
    const snapshot = createEffectivePermissionsSnapshot("ready", []);

    expect(canAccessPermission(snapshot, "calculator.view")).toBe(false);
  });
});
