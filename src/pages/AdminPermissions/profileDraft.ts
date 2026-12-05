import type {
  PermissionCatalogItem,
  PermissionMode,
  PermissionModule,
  PermissionProfile,
  PermissionRule,
} from "@/types/adminPermissions";

export interface PermissionDraft {
  mode: PermissionMode | null;
  rules: PermissionRule[];
}

export const restorePermissionDraft = (
  profile: Pick<PermissionProfile, "mode" | "rules">,
): PermissionDraft => ({
  mode: profile.mode,
  rules: profile.rules.map((rule) => ({ ...rule })),
});

export const isSupportedPermissionType = (type: string) =>
  type === "Page" || type === "API";

export const isPermissionMode = (mode: string): mode is PermissionMode =>
  mode === "ReadOnlyAll" ||
  mode === "FullAccess" ||
  mode === "AllExceptSelected" ||
  mode === "Custom";

export const getEnabledPermissionKeys = (
  modules: PermissionModule[],
  draft: PermissionDraft,
): Set<string> => {
  const permissions = modules.flatMap((module) =>
    module.permissions.map((permission) => ({
      ...permission,
      moduleKey: module.moduleKey,
    })),
  );
  const withPermissionKey = (
    rule: PermissionRule,
  ): rule is PermissionRule & { permissionKey: string } =>
    rule.permissionKey !== null;
  const permissionRules = draft.rules.filter(
    withPermissionKey,
  );

  switch (draft.mode) {
    case "ReadOnlyAll":
      return new Set(
        permissions
          .filter(
            (permission) =>
              permission.isAdminAssignable && permission.isReadOnlySafe,
          )
          .map((permission) => permission.key),
      );
    case "FullAccess": {
      const excluded = new Set(
        permissionRules
          .filter((rule) => rule.ruleType === "ExcludePermission")
          .map((rule) => rule.permissionKey),
      );
      return new Set(
        permissions
          .filter(
            (permission) =>
              permission.isAdminAssignable && !excluded.has(permission.key),
          )
          .map((permission) => permission.key),
      );
    }
    case "AllExceptSelected": {
      const excludedPermissions = new Set(
        permissionRules
          .filter((rule) => rule.ruleType === "ExcludePermission")
          .map((rule) => rule.permissionKey),
      );
      const excludedModules = new Set(
        draft.rules
          .filter(
            (rule): rule is PermissionRule & { moduleKey: string } =>
              rule.ruleType === "ExcludeModule" && rule.moduleKey !== null,
          )
          .map((rule) => rule.moduleKey),
      );
      return new Set(
        permissions
          .filter(
            (permission) =>
              permission.isAdminAssignable &&
              permission.includeInAllExceptSelected &&
              !excludedPermissions.has(permission.key) &&
              !excludedModules.has(permission.moduleKey),
          )
          .map((permission) => permission.key),
      );
    }
    case "Custom":
      return new Set(
        permissionRules
          .filter((rule) => rule.ruleType === "GrantPermission")
          .map((rule) => rule.permissionKey),
      );
    default:
      return new Set();
  }
};

const makePermissionRule = (
  ruleType: PermissionRule["ruleType"],
  permissionKey: string,
): PermissionRule => ({ ruleType, permissionKey, moduleKey: null });

export const changePermissionMode = (
  modules: PermissionModule[],
  draft: PermissionDraft,
  mode: PermissionMode,
): PermissionDraft => {
  if (draft.mode === mode) return draft;

  const currentlyEnabled = getEnabledPermissionKeys(modules, draft);
  const permissions = modules.flatMap((module) =>
    module.permissions.map((permission) => ({
      ...permission,
      moduleKey: module.moduleKey,
    })),
  );

  switch (mode) {
    case "ReadOnlyAll":
      return { mode, rules: [] };
    case "FullAccess":
      return {
        mode,
        rules: permissions
          .filter(
            (permission) =>
              permission.isAdminAssignable &&
              !currentlyEnabled.has(permission.key),
          )
          .map((permission) =>
            makePermissionRule("ExcludePermission", permission.key),
          ),
      };
    case "AllExceptSelected":
      return {
        mode,
        rules: permissions
          .filter(
            (permission) =>
              permission.isAdminAssignable &&
              permission.includeInAllExceptSelected &&
              !currentlyEnabled.has(permission.key),
          )
          .map((permission) =>
            makePermissionRule("ExcludePermission", permission.key),
          ),
      };
    case "Custom":
      return {
        mode,
        rules: permissions
          .filter(
            (permission) =>
              permission.isAdminAssignable &&
              currentlyEnabled.has(permission.key),
          )
          .map((permission) =>
            makePermissionRule("GrantPermission", permission.key),
          ),
      };
  }
};

export const togglePermission = (
  draft: PermissionDraft,
  permission: PermissionCatalogItem,
  enabled: boolean,
): PermissionDraft => {
  if (!draft.mode || draft.mode === "ReadOnlyAll") return draft;
  if (!isSupportedPermissionType(permission.permissionType)) return draft;
  if (!permission.isAdminAssignable) return draft;
  if (
    draft.mode === "AllExceptSelected" &&
    !permission.includeInAllExceptSelected
  ) {
    return draft;
  }

  const ruleType =
    draft.mode === "Custom" ? "GrantPermission" : "ExcludePermission";
  const shouldStoreRule =
    draft.mode === "FullAccess" || draft.mode === "AllExceptSelected"
      ? !enabled
      : enabled;
  const remaining = draft.rules.filter(
    (rule) =>
      !(
        rule.ruleType === ruleType &&
        rule.permissionKey === permission.key
      ),
  );

  return {
    ...draft,
    rules: shouldStoreRule
      ? [...remaining, makePermissionRule(ruleType, permission.key)]
      : remaining,
  };
};

export const arePermissionDraftsEqual = (
  left: PermissionDraft | null,
  right: PermissionDraft | null,
) => {
  if (!left || !right) return left === right;
  const normalizeRules = (rules: PermissionRule[]) =>
    [...rules]
      .sort((first, second) =>
        `${first.ruleType}:${first.permissionKey ?? ""}:${first.moduleKey ?? ""}`.localeCompare(
          `${second.ruleType}:${second.permissionKey ?? ""}:${second.moduleKey ?? ""}`,
        ),
      )
      .map((rule) => ({
        ruleType: rule.ruleType,
        permissionKey: rule.permissionKey,
        moduleKey: rule.moduleKey,
      }));
  return (
    left.mode === right.mode &&
    JSON.stringify(normalizeRules(left.rules)) ===
      JSON.stringify(normalizeRules(right.rules))
  );
};

export const hasUnsupportedPermissionType = (modules: PermissionModule[]) =>
  modules.some((module) =>
    module.permissions.some(
      (permission) => !isSupportedPermissionType(permission.permissionType),
    ),
  );
