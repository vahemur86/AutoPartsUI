import type { PageOtpConfigurationItem } from "@/types/adminPermissions";
import { isPermissionManagedAdminRole } from "@/constants/locationPermissions";

const explicitRoutePermissions: Record<string, string> = {
  "/finance-reports/dashboard": "analytics.finance-reports.dashboard.view",
  "/calculator": "calculator.view",
};

export const normalizePageRoute = (route: string): string => {
  const path = route.split(/[?#]/, 1)[0].replace(/\\/g, "/");
  const normalized = "/" + path.split("/").filter(Boolean).join("/");
  return normalized === "/" ? normalized : normalized.replace(/\/$/, "");
};

const matchesRoutePattern = (pattern: string, pathname: string): boolean => {
  const normalizedPattern = normalizePageRoute(pattern);
  const normalizedPath = normalizePageRoute(pathname);
  const segments = normalizedPattern.split("/").filter(Boolean);
  const pathSegments = normalizedPath.split("/").filter(Boolean);
  let segmentIndex = 0;

  for (const segment of segments) {
    if (segment === "*") return true;
    const pathSegment = pathSegments[segmentIndex];
    if (pathSegment === undefined) return false;
    if (!segment.startsWith(":") && segment.toLocaleLowerCase() !== pathSegment.toLocaleLowerCase()) {
      return false;
    }
    segmentIndex += 1;
  }

  return segmentIndex === pathSegments.length;
};

export const resolvePageOtpPermissionKey = (
  pathname: string,
  items: PageOtpConfigurationItem[],
): string | null => {
  const normalizedPath = normalizePageRoute(pathname);
  const explicitKey = explicitRoutePermissions[normalizedPath.toLocaleLowerCase()];
  if (explicitKey) return explicitKey;

  const matches = items
    .filter((item): item is PageOtpConfigurationItem & { frontendRoute: string } =>
      typeof item.frontendRoute === "string" &&
      item.frontendRoute.trim().length > 0 &&
      matchesRoutePattern(item.frontendRoute, normalizedPath),
    )
    .sort((left, right) => {
      const leftSpecificity = left.frontendRoute.replace(/:[^/]+|\*/g, "").length;
      const rightSpecificity = right.frontendRoute.replace(/:[^/]+|\*/g, "").length;
      return rightSpecificity - leftSpecificity;
    });
  return matches[0]?.permissionKey ?? null;
};

export type PageOtpErrorCode =
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_LOCKED"
  | "OTP_RATE_LIMITED"
  | "OTP_NOT_CONFIGURED"
  | "PAGE_PERMISSION_REQUIRED"
  | string;

export const getPageOtpErrorCode = (error: unknown): PageOtpErrorCode | null => {
  if (!error || typeof error !== "object") return null;
  const responseData = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof responseData === "string") return responseData;
  if (!responseData || typeof responseData !== "object") return null;
  const data = responseData as Record<string, unknown>;
  for (const value of [data.errorCode, data.code, data.error, data.message]) {
    if (typeof value === "string" && value.startsWith("OTP_")) return value;
    if (value === "PAGE_PERMISSION_REQUIRED") return value;
  }
  return null;
};

export const updatePageOtpConfiguration = (
  items: PageOtpConfigurationItem[],
  permissionKey: string,
  enabled: boolean,
): PageOtpConfigurationItem[] => items.map((item) =>
  item.permissionKey === permissionKey
    ? { ...item, enabled, version: item.version + 1 }
    : item,
);

export const getPageOtpGatePhase = (status: { enabled: boolean; verified: boolean }) =>
  !status.enabled || status.verified ? "open" as const : "required" as const;

export const getPageOtpErrorPhase = (code: string | null) =>
  code === "OTP_LOCKED"
    ? "locked" as const
    : code === "OTP_NOT_CONFIGURED" || code === "PAGE_PERMISSION_REQUIRED"
      ? "denied" as const
      : "required" as const;

export const shouldApplyPageOtpGate = (role: string | null | undefined): boolean =>
  role?.toLowerCase() === "admin" && isPermissionManagedAdminRole(role);

export const isPageOtpPermissionDenied = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const response = (error as { response?: { status?: number } }).response;
  return response?.status === 403 || getPageOtpErrorCode(error) === "PAGE_PERMISSION_REQUIRED";
};

export const isOtpCodeExpired = (
  requested: boolean,
  expiresAt: number | null,
  now: number,
): boolean => requested && expiresAt !== null && Number.isFinite(expiresAt) && expiresAt <= now;
