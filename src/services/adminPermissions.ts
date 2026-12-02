import { api } from "@/services/index";
import type {
  AdminPermissionListResponse,
  PermissionModule,
  PermissionProfile,
  PermissionProfileUpdateResponse,
  UpdatePermissionProfileRequest,
  UserPageOtpAccess,
} from "@/types/adminPermissions";

export const adminPermissionsService = {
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

  getOtpAccess: async (userId: number) => {
    const response = await api.get<UserPageOtpAccess[]>(
      `/admin-permissions/admins/${userId}/otp-access`,
    );
    return response.data;
  },

  setOtpRequirement: async (userId: number, pageId: number, requiresOtp: boolean) => {
    await api.put(
      `/admin-permissions/admins/${userId}/otp-access/${pageId}`,
      { requiresOtp },
    );
  },

  revokeOtpApproval: async (userId: number, pageId: number) => {
    await api.post(
      `/admin-permissions/admins/${userId}/otp-access/${pageId}/revoke`,
    );
  },
};
