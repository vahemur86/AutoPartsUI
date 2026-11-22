import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/utils", () => ({
  getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
  getHeaders: (id?: number, pageKey?: string) => ({
    ...(id ? { "X-CashRegister-Id": String(id) } : {}),
    ...(pageKey ? { "X-Page-Key": pageKey } : {}),
  }),
}));

vi.mock("@/constants/pageKeys", () => ({
  ROUTE_PAGE_KEYS: { reports: "Reports" },
}));

vi.mock("@/services", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

import api from "@/services";
import {
  createPOSSale,
  getPOSSaleDetails,
  getPOSSalesReport,
} from "./posSale";

describe("createPOSSale", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends Agent Credit Sale fields when the cashier identifies an agent", async () => {
    const mockPost = vi.mocked(api.post);
    mockPost.mockResolvedValue({ data: { id: 7, totalAmount: 25000 } });

    await createPOSSale(
      {
        shopId: 2,
        customerId: 13,
        isAgentCredit: true,
        agentId: "agent-42",
        agentContractId: "contract-9",
        cashPaid: 0,
        nonCashPaid: 0,
        items: [{ productId: 1, shopStockId: 10, quantity: 2, unitPrice: 12500 }],
      },
      88,
    );

    expect(api.post).toHaveBeenCalledWith(
      "/POSSale",
      {
        shopId: 2,
        customerId: 13,
        isAgentCredit: true,
        agentId: "agent-42",
        agentContractId: "contract-9",
        cashPaid: 0,
        nonCashPaid: 0,
        items: [{ productId: 1, shopStockId: 10, quantity: 2, unitPrice: 12500 }],
      },
      expect.objectContaining({
        headers: expect.objectContaining({}),
      }),
    );
  });
});

describe("POS sales report and details", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the OpenAPI report route and omits unselected register and session filters", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        sales: [],
        totalCash: 0,
        totalNonCash: 0,
        grandTotal: 0,
        totalCount: 0,
        pageNumber: 1,
        pageSize: 20,
      },
    });

    await getPOSSalesReport({
      shopId: 5,
      fromDate: "2026-11-20T20:00:00.000Z",
      toDate: "2026-11-21T20:00:00.000Z",
      pageNumber: 1,
      pageSize: 20,
    });

    expect(api.get).toHaveBeenCalledWith("/POSSale/report", {
      params: {
        shopId: 5,
        fromDate: "2026-11-20T20:00:00.000Z",
        toDate: "2026-11-21T20:00:00.000Z",
        pageNumber: 1,
        pageSize: 20,
      },
      headers: { "X-Page-Key": "Reports" },
    });
  });

  it("passes selected register and session filters to the report", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {} });

    await getPOSSalesReport({
      shopId: 5,
      cashRegisterId: 12,
      cashSessionId: 345,
      fromDate: "2026-11-20T20:00:00.000Z",
      toDate: "2026-11-21T20:00:00.000Z",
      pageNumber: 3,
      pageSize: 20,
    });

    expect(api.get).toHaveBeenCalledWith(
      "/POSSale/report",
      expect.objectContaining({
        params: expect.objectContaining({
          cashRegisterId: 12,
          cashSessionId: 345,
          pageNumber: 3,
        }),
        headers: {
          "X-CashRegister-Id": "12",
          "X-Page-Key": "Reports",
        },
      }),
    );
  });

  it("loads details from the OpenAPI sale route", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { id: 19 } });

    await getPOSSaleDetails(19, 12);

    expect(api.get).toHaveBeenCalledWith(
      "/POSSale/19",
      expect.objectContaining({
        headers: {
          "X-CashRegister-Id": "12",
          "X-Page-Key": "Reports",
        },
      }),
    );
  });
});
