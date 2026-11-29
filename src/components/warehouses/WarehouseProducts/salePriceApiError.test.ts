import { describe, expect, it } from "vitest";
import { getSalePriceErrorMessage } from "./salePriceApiError";

const translate = (key: string) => key;
const axiosError = (status: number, data: unknown) => ({
  isAxiosError: true,
  response: { status, data },
});

describe("warehouse sale price API errors", () => {
  it("uses the backend error for 400 and ignores stack metadata", () => {
    expect(
      getSalePriceErrorMessage(
        axiosError(400, {
          error: "Sale price is invalid.",
          exceptionType: "ValidationException",
          stackTrace: "private stack",
        }),
        translate,
      ),
    ).toBe("Sale price is invalid.");

    expect(
      getSalePriceErrorMessage(
        axiosError(400, { exceptionType: "ValidationException", stackTrace: "private stack" }),
        translate,
      ),
    ).toBe("warehouses.products.price.errors.invalidRequest");
  });

  it("maps 403, 404, and 500 to safe localized messages", () => {
    expect(getSalePriceErrorMessage(axiosError(403, {}), translate)).toBe(
      "warehouses.products.price.errors.forbidden",
    );
    expect(getSalePriceErrorMessage(axiosError(404, {}), translate)).toBe(
      "warehouses.products.price.errors.notFound",
    );
    expect(getSalePriceErrorMessage(axiosError(500, {}), translate)).toBe(
      "warehouses.products.price.errors.server",
    );
  });

  it("defers 401 handling to the shared authentication interceptor", () => {
    expect(getSalePriceErrorMessage(axiosError(401, {}), translate)).toBeNull();
  });
});
