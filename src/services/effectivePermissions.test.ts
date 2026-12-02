import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/index", () => ({
  api: {
    get: vi.fn(),
  },
}));

import { api } from "@/services/index";
import { effectivePermissionsService } from "./effectivePermissions";

describe("effectivePermissionsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the current user's permission keys without sending a user ID", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: ["calculator.view"],
    });

    await expect(
      effectivePermissionsService.getCurrentUserPermissions(),
    ).resolves.toEqual(["calculator.view"]);
    expect(api.get).toHaveBeenCalledWith(
      "/admin-permissions/me/effective",
    );
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed responses rather than granting permissions", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { permissions: ["calculator.view"] } });

    await expect(
      effectivePermissionsService.getCurrentUserPermissions(),
    ).rejects.toThrow("Invalid effective permissions response.");
  });
});
