export type EffectivePermissionsStatus =
  | "unauthenticated"
  | "loading"
  | "ready"
  | "error";

export interface EffectivePermissionsSnapshot {
  status: EffectivePermissionsStatus;
  permissionKeys: ReadonlySet<string>;
}

export const createEffectivePermissionsSnapshot = (
  status: EffectivePermissionsStatus,
  permissionKeys: readonly string[] = [],
): EffectivePermissionsSnapshot => ({
  status,
  permissionKeys: new Set(status === "ready" ? permissionKeys : []),
});

export const canAccessPermission = (
  snapshot: EffectivePermissionsSnapshot,
  permissionKey: string,
) =>
  snapshot.status === "ready" &&
  snapshot.permissionKeys.has(permissionKey);
