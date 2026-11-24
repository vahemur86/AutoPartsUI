import type { InventoryLot } from "@/types/warehouses/reports";

export const getInventoryLotSealNumbers = (
  lot: Pick<InventoryLot, "sealNumbers" | "sealNumber">,
): string[] =>
  lot.sealNumbers?.length
    ? lot.sealNumbers
    : lot.sealNumber
      ? [lot.sealNumber]
      : [];
