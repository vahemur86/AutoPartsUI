import { describe, expect, it } from "vitest";
import {
  canAccessPermission,
  createEffectivePermissionsSnapshot,
} from "./effectivePermissionsState";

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
