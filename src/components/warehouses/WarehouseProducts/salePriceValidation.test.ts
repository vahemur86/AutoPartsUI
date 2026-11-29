import { describe, expect, it } from "vitest";
import { parseSalePriceCents } from "./salePriceValidation";

describe("warehouse sale price input", () => {
  it("parses positive amounts with exact cents", () => {
    expect(parseSalePriceCents("12700.35")).toEqual({
      cents: 1_270_035,
      error: null,
    });
  });

  it("allows zero and comma decimal separators", () => {
    expect(parseSalePriceCents("0")).toEqual({ cents: 0, error: null });
    expect(parseSalePriceCents("12,5")).toEqual({ cents: 1_250, error: null });
  });

  it("rejects empty, negative, malformed, and over-precision values", () => {
    expect(parseSalePriceCents("")).toEqual({ cents: null, error: "required" });
    expect(parseSalePriceCents("-0.01")).toEqual({ cents: null, error: "negative" });
    expect(parseSalePriceCents("1.234")).toEqual({ cents: null, error: "precision" });
    expect(parseSalePriceCents("1.2.3")).toEqual({ cents: null, error: "invalid" });
  });
});
