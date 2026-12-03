import { api } from "@/services/index";
import type {
  AdminPermissionListResponse,
  PermissionModule,
  PermissionProfile,
  PermissionProfileUpdateResponse,
  PageOtpConfigurationItem,
  UpdatePermissionProfileRequest,
} from "@/types/adminPermissions";

export const adminPermissionsService = {
  getPageOtpConfiguration: async () => {
    const response = await api.get<{ items: PageOtpConfigurationItem[] }>(
      "/admin-permissions/page-otp",
    );
    return response.data.items;
  },

  getPageOtpCatalog: async () => {
    const response = await api.get<{ items: PageOtpConfigurationItem[] }>(
      "/page-otp/catalog",
    );
    return response.data.items;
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
