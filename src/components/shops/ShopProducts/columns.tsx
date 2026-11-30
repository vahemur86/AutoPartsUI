import {
  createColumnHelper,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import { ChevronDown, ChevronRight } from "lucide-react";
import i18next from "i18next";
import { ProductImage } from "@/components/products/ProductImage";
import { IconButton } from "@/ui-kit";

// types
import type { ShopProductItem } from "@/types/warehouses/warehouseProduct";
import styles from "./ShopProducts.module.css";

const columnHelper = createColumnHelper<ShopProductItem>();

const formatDate = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    return date.toLocaleString();
  } catch {
    return dateString;
  }
};

export const getShopProductColumns =
  ({
    onToggleDetails,
    getProductName,
    getProductCode,
  }: {
    onToggleDetails: (row: Row<ShopProductItem>) => void;
    getProductName: (row: ShopProductItem) => string;
    getProductCode: (row: ShopProductItem) => string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }): ColumnDef<ShopProductItem, any>[] =>
  [
    columnHelper.display({
      id: "image",
      header: i18next.t("productImages.image"),
      cell: ({ row }) => row.original.product ? (
        <ProductImage
          productId={row.original.product.id}
          imageUrl={row.original.product.imageUrl}
          alt={i18next.t("productImages.alt", { product: row.original.product.code })}
        />
      ) : null,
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
          onClick={() => onToggleDetails(row)}
        />
      ),
    }),
    columnHelper.accessor("id", {
      header: i18next.t("shops.products.columns.id"),
      cell: (info) => `#${info.getValue()}`,
    }),
    columnHelper.accessor("productId", {
      header: i18next.t("shops.products.columns.productId", {
        defaultValue: "Product ID",
      }),
      cell: ({ row }) => `#${row.original.product?.id ?? row.original.productId ?? "-"}`,
    }),
    columnHelper.display({
      id: "productKey",
      header: i18next.t("products.columns.name"),
      cell: ({ row }) => (
        <div className={styles.productIdentity}>
          <strong>{getProductName(row.original)}</strong>
          {getProductCode(row.original) !== getProductName(row.original) && (
            <span>{getProductCode(row.original)}</span>
          )}
        </div>
      ),
    }),
    columnHelper.accessor("salePrice", {
      header: i18next.t("shops.products.columns.salePrice"),
      cell: (info) => Number(info.getValue() || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    }),
    columnHelper.accessor("quantity", {
      header: i18next.t("shops.products.columns.quantity"),
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor("createdAt", {
      header: i18next.t("shops.products.columns.createdAt"),
      cell: (info) => formatDate(info.getValue()),
    }),
    columnHelper.accessor("updatedAt", {
      header: i18next.t("shops.products.columns.updatedAt"),
      cell: (info) => (info.getValue() ? formatDate(info.getValue()) : "-"),
    }),
  ];
