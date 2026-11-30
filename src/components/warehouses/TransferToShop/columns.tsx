import {
  createColumnHelper,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import type { RefObject } from "react";
import i18next from "i18next";
import { ChevronDown, ChevronRight } from "lucide-react";

// types
import type { WarehouseProductItem } from "@/types/warehouses/warehouseProduct";

// components
import { Checkbox, IconButton } from "@/ui-kit";
import { QuantityInputCell } from "./QuantityInputCell";

// styles
import styles from "./TransferToShop.module.css";

const columnHelper = createColumnHelper<WarehouseProductItem>();

const formatDate = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    return date.toLocaleString();
  } catch {
    return dateString;
  }
};

interface TransferColumnsMeta {
  selectedProducts: Set<number>;
  quantities: Record<number, string>;
  onToggleSelect: (productId: number) => void;
  onQuantityChange: (productId: number, quantity: string) => void;
  maxQuantity: (productId: number) => number;
  onToggleDetails: (row: Row<WarehouseProductItem>) => void;
  getProductName: (productId: number) => string;
  getProductCode: (productId: number) => string;
  pendingProductIds: ReadonlySet<number>;
  showPriceApprovalStatus: boolean;
  focusedInputRef: RefObject<{
    productId: number;
  } | null>;
}

export const getTransferToShopColumns = (
  meta: TransferColumnsMeta,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): ColumnDef<WarehouseProductItem, any>[] => [
  columnHelper.display({
    id: "select",
    header: () => {
      const allSelected = Boolean(
        meta.selectedProducts.size > 0 &&
        Array.from(meta.selectedProducts).every((productId) => {
          const quantity = meta.quantities[productId] || "1";
          const numQuantity = Number(quantity);
          const maxQty = meta.maxQuantity(productId);
          return numQuantity > 0 && numQuantity <= maxQty;
        }),
      );

      return <Checkbox checked={allSelected} disabled />;
    },
    cell: ({ row }) => {
      const productId = row.original.id;
      const isSelected = meta.selectedProducts.has(productId);
      const isPending = meta.pendingProductIds.has(row.original.productId);

      return (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={isSelected}
            disabled={isPending}
            onCheckedChange={() => {
              meta.onToggleSelect(productId);
            }}
          />
        </div>
      );
    },
    size: 48,
  }),
  columnHelper.display({
    id: "details",
    header: () => null,
    size: 42,
    cell: ({ row }) => (
      <IconButton
        type="button"
        variant="secondary"
        size="small"
        icon={
          row.getIsExpanded() ? (
            <ChevronDown size={16} />
          ) : (
            <ChevronRight size={16} />
          )
        }
        ariaLabel={i18next.t("common.details")}
        title={i18next.t("common.details")}
        className={styles.detailsButton}
        onClick={() => meta.onToggleDetails(row)}
      />
    ),
  }),
  columnHelper.accessor("id", {
    header: i18next.t("warehouses.products.columns.id"),
    cell: (info) => `#${info.getValue()}`,
  }),
  columnHelper.accessor("productId", {
    header: i18next.t("warehouses.products.columns.productId"),
    cell: (info) => `#${info.getValue()}`,
  }),
  columnHelper.display({
    id: "productKey",
    header: i18next.t("products.columns.name"),
    cell: ({ row }) => {
      const productName = meta.getProductName(row.original.productId);
      const productCode = meta.getProductCode(row.original.productId);
      return (
        <div className={styles.productIdentity}>
          <strong>{productName}</strong>
          {productCode !== productName && <span>{productCode}</span>}
        </div>
      );
    },
  }),
  columnHelper.accessor("originalPrice", {
    header: i18next.t("warehouses.products.columns.originalPrice"),
    cell: (info) => info.getValue().toFixed(2),
  }),
  columnHelper.accessor("salePrice", {
    header: i18next.t("warehouses.products.columns.salePrice"),
    cell: (info) => info.getValue().toFixed(2),
  }),
  ...(meta.showPriceApprovalStatus
    ? [
        columnHelper.display({
          id: "priceApprovalStatus",
          header: i18next.t("warehouses.products.columns.priceApproval"),
          cell: ({ row }) => {
            const isPending = meta.pendingProductIds.has(row.original.productId);
            return (
              <span className={isPending ? styles.pendingPriceBadge : styles.readyPriceBadge}>
                {i18next.t(
                  isPending
                    ? "warehouses.products.priceApproval.pending"
                    : "warehouses.products.priceApproval.ready",
                )}
              </span>
            );
          },
        }),
      ]
    : []),
  columnHelper.accessor("quantity", {
    header: i18next.t("warehouses.products.columns.quantity"),
    cell: (info) => info.getValue(),
  }),
  columnHelper.display({
    id: "transferQuantity",
    header: i18next.t("warehouses.transfer.quantity"),
    cell: ({ row }) => {
      const product = row.original;
      const value = meta.quantities[product.id] || "";
      return (
        <QuantityInputCell
          productId={product.id}
          maxQuantity={product.quantity}
          value={value}
          onChange={(value) => meta.onQuantityChange(product.id, value)}
          disabled={meta.pendingProductIds.has(product.productId)}
          focusedInputRef={meta.focusedInputRef}
        />
      );
    },
  }),
  columnHelper.accessor("createdAt", {
    header: i18next.t("warehouses.products.columns.createdAt"),
    cell: (info) => formatDate(info.getValue()),
  }),
  columnHelper.accessor("updatedAt", {
    header: i18next.t("warehouses.products.columns.updatedAt"),
    cell: (info) => formatDate(info.getValue()),
  }),
];
