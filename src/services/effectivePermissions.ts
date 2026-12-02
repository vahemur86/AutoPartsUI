import { api } from "@/services/index";

export const effectivePermissionsService = {
  getCurrentUserPermissions: async (): Promise<string[]> => {
    const response = await api.get<unknown>(
      "/admin-permissions/me/effective",
    );
    if (
      !Array.isArray(response.data) ||
      !response.data.every((key): key is string => typeof key === "string")
    ) {
      throw new Error("Invalid effective permissions response.");
    }

    return response.data;
  },
};
