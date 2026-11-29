import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services", () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock("@/utils", () => ({
  getApiErrorMessage: (_error: unknown, fallback: string) => fallback,
  getHeaders: vi.fn(),
}));

import api from "@/services";
import { searchProducts } from "./products";

describe("product search API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the paginated products search endpoint and its query parameters", async () => {
    const page = {
      totalItems: 1,
      page: 2,
      pageSize: 20,
      totalPages: 1,
      results: [],
    };
    vi.mocked(api.get).mockResolvedValue({ data: page });

    await expect(searchProducts({
      search: "filter",
      page: 2,
      pageSize: 20,
      languageCode: "en",
    })).resolves.toEqual(page);

    expect(api.get).toHaveBeenCalledWith("/Products/search", {
      params: {
        search: "filter",
        page: 2,
        pageSize: 20,
        languageCode: "en",
      },
    });
  });

  it("includes the selected category filter when provided", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { totalItems: 0, page: 1, pageSize: 20, totalPages: 0, results: [] },
    });

    await searchProducts({
      search: "",
      page: 1,
      pageSize: 20,
      categoryId: 12,
      languageCode: "hy",
    });

    expect(api.get).toHaveBeenCalledWith("/Products/search", {
      params: {
        search: "",
        page: 1,
        pageSize: 20,
        categoryId: 12,
        languageCode: "hy",
      },
    });
  });
});
