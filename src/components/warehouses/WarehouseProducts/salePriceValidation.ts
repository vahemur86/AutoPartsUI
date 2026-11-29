export type SalePriceValidationError =
  | "required"
  | "negative"
  | "precision"
  | "invalid";

export type SalePriceParseResult =
  | { cents: number; error: null }
  | { cents: null; error: SalePriceValidationError };

export const parseSalePriceCents = (input: string): SalePriceParseResult => {
  const value = input.trim();
  if (!value) return { cents: null, error: "required" };
  if (value.startsWith("-")) return { cents: null, error: "negative" };

  const decimalPart = value.match(/^\d+[.,](\d+)$/)?.[1];
  if (decimalPart && decimalPart.length > 2) {
    return { cents: null, error: "precision" };
  }
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) {
    return { cents: null, error: "invalid" };
  }

  const [whole, fraction = ""] = value.replace(",", ".").split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { cents: null, error: "invalid" };
  }
  return { cents: Number(cents), error: null };
};
