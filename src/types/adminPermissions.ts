export type PermissionMode =
  | "ReadOnlyAll"
  | "FullAccess"
  | "AllExceptSelected"
  | "Custom";

export type PermissionRuleType =
  | "GrantPermission"
  | "ExcludePermission"
  | "ExcludeModule";

export interface PermissionRule {
  ruleType: PermissionRuleType;
  permissionKey: string | null;
  moduleKey: string | null;
}

export interface AdminPermissionUser {
  userId: number;
  username: string;
  hasProfile: boolean;
  mode: PermissionMode | null;
  version: number | null;
}

export interface AdminPermissionListResponse {
  page: number;
  pageSize: number;
  totalCount: number;
  items: AdminPermissionUser[];
}

export interface PermissionCatalogItem {
  key: string;
  name: string;
  description: string | null;
  isAdminAssignable: boolean;
  isReadOnlySafe: boolean;
  includeInAllExceptSelected: boolean;
  permissionType: string;
  frontendRoute: string | null;
  displayName: string;
}

export interface PermissionModule {
  moduleKey: string;
  name: string;
  permissions: PermissionCatalogItem[];
}

export interface PermissionProfile {
  userId: number;
  profileConfigured: boolean;
  profileStatus: string | null;
  mode: PermissionMode | null;
  version: number | null;
  rowVersion: string | null;
  rules: PermissionRule[];
  effectivePermissions: string[];
}

export interface UpdatePermissionProfileRequest {
  mode: PermissionMode;
  expectedVersion?: number;
  expectedRowVersion?: string;
  rules: PermissionRule[];
}

export interface PermissionProfileUpdateResponse {
  userId: number;
  mode: PermissionMode;
  version: number;
  rowVersion: string;
  rules: PermissionRule[];
  effectivePermissions: string[];
}


export interface PageOtpConfigurationItem {
  permissionKey: string;
  displayName: string;
  frontendRoute: string | null;
  enabled: boolean;
  version: number;
}

export interface PageOtpStatus {
  enabled: boolean;
  verified: boolean;
  expiresAt?: string;
}

export interface PageOtpRequestResponse {
  expiresAt: string;
  retryAfterSeconds: number;
}
