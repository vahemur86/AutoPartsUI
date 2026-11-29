import {
  createColumnHelper,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import { History, Pencil } from "lucide-react";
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
    onProductClick,
    getProductCode,
    onChangeSalePrice,
    onShowPriceHistory,
    t,
  }: {
    onProductClick: (row: Row<WarehouseProductItem>) => void;
    getProductCode: (productId: number) => string;
    onChangeSalePrice?: (item: WarehouseProductItem) => void;
    onShowPriceHistory?: (item: WarehouseProductItem) => void;
    t: TFunction;
  // TanStack columns have heterogeneous accessor value types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }): ColumnDef<WarehouseProductItem, any>[] =>
  [
    columnHelper.accessor("id", {
      header: "ID",
      cell: (info) => `#${info.getValue()}`,
    }),
    columnHelper.accessor("productId", {
      header: t("warehouses.products.columns.productId"),
      cell: (info) => (
        <button
          type="button"
          className={styles.productIdButton}
          onClick={() => onProductClick(info.row)}
        >
          #{info.getValue()}
        </button>
      ),
    }),
    columnHelper.display({
      id: "productKey",
      header: t("products.columns.productKey"),
      cell: ({ row }) => getProductCode(row.original.productId),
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
              return (
                <div className={styles.salePriceActions}>
                  <IconButton
                    type="button"
                    size="small"
                    variant="secondary"
                    title={t("warehouses.products.price.changeActionFor", {
                      product,
                    })}
                    ariaLabel={t("warehouses.products.price.changeActionFor", {
                      product,
                    })}
                    icon={<Pencil size={15} aria-hidden="true" />}
                    onClick={() => onChangeSalePrice(row.original)}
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
