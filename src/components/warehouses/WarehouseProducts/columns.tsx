import {
  createColumnHelper,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import { ChevronDown, ChevronRight, History, Pencil } from "lucide-react";
import type { TFunction } from "i18next";

import { IconButton } from "@/ui-kit";
// types
import type { WarehouseProductItem } from "@/types/warehouses/warehouseProduct";

// styles
import styles from "./WarehouseProducts.module.css";

const columnHelper = createColumnHelper<WarehouseProductItem>();

const formatDate = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    return date.toLocaleString();
  } catch {
    return dateString;
  }
};

export const getWarehouseProductColumns =
  ({
    onToggleDetails,
    getProductName,
    getProductCode,
    onChangeSalePrice,
    onShowPriceHistory,
    isPriceApprovalPending,
    isPriceApprovalStatusAvailable,
    showPriceApprovalStatus,
    t,
  }: {
    onToggleDetails: (row: Row<WarehouseProductItem>) => void;
    getProductName: (productId: number) => string;
    getProductCode: (productId: number) => string;
    onChangeSalePrice?: (item: WarehouseProductItem) => void;
    onShowPriceHistory?: (item: WarehouseProductItem) => void;
    isPriceApprovalPending?: (item: WarehouseProductItem) => boolean;
    isPriceApprovalStatusAvailable?: boolean;
    showPriceApprovalStatus?: boolean;
    t: TFunction;
  // TanStack columns have heterogeneous accessor value types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }): ColumnDef<WarehouseProductItem, any>[] =>
  [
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
          ariaLabel={t("common.details")}
          title={t("common.details")}
          className={styles.detailsButton}
          onClick={() => onToggleDetails(row)}
        />
      ),
    }),
    columnHelper.accessor("id", {
      header: "ID",
      cell: (info) => `#${info.getValue()}`,
    }),
    columnHelper.accessor("productId", {
      header: t("warehouses.products.columns.productId"),
      cell: (info) => `#${info.getValue()}`,
    }),
    columnHelper.display({
      id: "productKey",
      header: t("products.columns.name"),
      cell: ({ row }) => {
        const productName = getProductName(row.original.productId);
        const productCode = getProductCode(row.original.productId);
        return (
          <div className={styles.productIdentity}>
            <strong>{productName}</strong>
            {productCode !== productName && <span>{productCode}</span>}
          </div>
        );
      },
    }),
    columnHelper.accessor("originalPrice", {
      header: t("warehouses.products.columns.originalPrice"),
      cell: (info) => info.getValue().toFixed(2),
    }),
    columnHelper.accessor("salePrice", {
      header: t("warehouses.products.columns.salePrice"),
      cell: (info) => (
        <strong className={styles.salePriceValue}>
          {info.getValue().toFixed(2)} AMD
        </strong>
      ),
    }),
    ...(showPriceApprovalStatus
      ? [
          columnHelper.display({
            id: "priceApprovalStatus",
            header: t("warehouses.products.columns.priceApproval"),
            cell: ({ row }) => {
              if (!isPriceApprovalStatusAvailable) {
                return (
                  <span className={styles.priceStatusUnknown}>
                    {t("warehouses.products.priceApproval.statusUnavailable")}
                  </span>
                );
              }
              const isPending = isPriceApprovalPending?.(row.original) ?? false;
              return (
                <span
                  className={
                    isPending ? styles.priceApprovalBadge : styles.priceReadyBadge
                  }
                >
                  {t(isPending
                    ? "warehouses.products.priceApproval.pending"
                    : "warehouses.products.priceApproval.ready")}
                </span>
              );
            },
          }),
        ]
      : []),
    columnHelper.accessor("quantity", {
      header: t("warehouses.products.columns.quantity"),
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor("createdAt", {
      header: t("warehouses.products.columns.createdAt"),
      cell: (info) => formatDate(info.getValue()),
    }),
    columnHelper.accessor("updatedAt", {
      header: t("warehouses.products.columns.updatedAt"),
      cell: (info) => formatDate(info.getValue()),
    }),
    ...(onChangeSalePrice && onShowPriceHistory
      ? [
          columnHelper.display({
            id: "salePriceActions",
            header: t("warehouses.products.columns.priceActions"),
            cell: ({ row }) => {
              const product = getProductCode(row.original.productId);
              const isPending = isPriceApprovalPending?.(row.original) ?? false;
              const isStatusUnavailable =
                showPriceApprovalStatus && !isPriceApprovalStatusAvailable;
              const isDisabled = isPending || isStatusUnavailable;
              return (
                <div className={styles.salePriceActions}>
                  <IconButton
                    type="button"
                    size="small"
                    variant="secondary"
                    title={t(
                      isPending
                        ? "warehouses.products.priceApproval.changeBlocked"
                        : isStatusUnavailable
                          ? "warehouses.products.priceApproval.statusUnavailable"
                          : "warehouses.products.price.changeActionFor",
                      { product },
                    )}
                    ariaLabel={t(
                      isPending
                        ? "warehouses.products.priceApproval.changeBlocked"
                        : isStatusUnavailable
                          ? "warehouses.products.priceApproval.statusUnavailable"
                          : "warehouses.products.price.changeActionFor",
                      { product },
                    )}
                    icon={<Pencil size={15} aria-hidden="true" />}
                    onClick={() => onChangeSalePrice(row.original)}
                    disabled={isDisabled}
                  />
                  <IconButton
                    type="button"
                    size="small"
                    variant="secondary"
                    title={t("warehouses.products.price.historyActionFor", {
                      product,
                    })}
                    ariaLabel={t("warehouses.products.price.historyActionFor", {
                      product,
                    })}
                    icon={<History size={15} aria-hidden="true" />}
                    onClick={() => onShowPriceHistory(row.original)}
                  />
                </div>
              );
            },
          }),
        ]
      : []),
  ];
