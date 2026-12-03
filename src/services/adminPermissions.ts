import { api } from "@/services/index";
import type {
  AdminPermissionListResponse,
  PermissionModule,
  PermissionProfile,
  PermissionProfileUpdateResponse,
  PageOtpConfigurationItem,
  UpdatePermissionProfileRequest,
} from "@/types/adminPermissions";

const pageOtpCatalogCacheDurationMs = 15_000;
let pageOtpCatalogCache: { items: PageOtpConfigurationItem[]; loadedAt: number } | null = null;
let pageOtpCatalogRequest: Promise<PageOtpConfigurationItem[]> | null = null;

export const adminPermissionsService = {
  getPageOtpConfiguration: async () => {
    const response = await api.get<{ items: PageOtpConfigurationItem[] }>(
      "/admin-permissions/page-otp",
    );
    return response.data.items;
  },

  getPageOtpCatalog: async () => {
    const cached = getCachedPageOtpCatalog();
    if (cached) return cached;
    if (pageOtpCatalogRequest) return pageOtpCatalogRequest;

    pageOtpCatalogRequest = api
      .get<{ items: PageOtpConfigurationItem[] }>("/page-otp/catalog")
      .then(({ data }) => {
        pageOtpCatalogCache = { items: data.items, loadedAt: Date.now() };
        return data.items;
      })
      .finally(() => {
        pageOtpCatalogRequest = null;
      });
    return pageOtpCatalogRequest;
  },

  setPageOtpEnabled: async (
    permissionKey: string,
    enabled: boolean,
    expectedVersion: number,
  ) => {
    await api.put(
      `/admin-permissions/page-otp/${encodeURIComponent(permissionKey)}`,
      { enabled, expectedVersion },
    );
    invalidatePageOtpCatalogCache();
  },

  getAdmins: async (params: {
    search?: string;
    page: number;
    pageSize: number;
  }) => {
    const response = await api.get<AdminPermissionListResponse>(
      "/admin-permissions/admins",
      { params },
    );
    return response.data;
  },

  getCatalog: async () => {
    const response = await api.get<PermissionModule[]>(
      "/admin-permissions/catalog",
    );
    return response.data;
  },

  getProfile: async (userId: number) => {
    const response = await api.get<PermissionProfile>(
      `/admin-permissions/admins/${userId}/profile`,
    );
    return response.data;
  },

  updateProfile: async (
    userId: number,
    request: UpdatePermissionProfileRequest,
  ) => {
    const response = await api.put<PermissionProfileUpdateResponse>(
      `/admin-permissions/admins/${userId}/profile`,
      request,
    );
    return response.data;
  },
};

export const getCachedPageOtpCatalog = (): PageOtpConfigurationItem[] | null => {
  if (!pageOtpCatalogCache || Date.now() - pageOtpCatalogCache.loadedAt > pageOtpCatalogCacheDurationMs) {
    return null;
  }
  return pageOtpCatalogCache.items;
};

export const invalidatePageOtpCatalogCache = () => {
  pageOtpCatalogCache = null;
};
