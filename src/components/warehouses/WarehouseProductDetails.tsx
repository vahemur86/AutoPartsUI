import { useTranslation } from "react-i18next";

import styles from "./WarehouseProductDetails.module.css";

export interface WarehouseProductDetailsProduct {
  id: number;
  code?: string;
  name?: string;
  sku?: string | null;
  vehicleDependent?: boolean;
  brandName?: string | null;
  brand?: { code: string } | null;
  categoryId?: number | null;
  categoryName?: string | null;
  category?: { code: string } | null;
  unitTypeName?: string | null;
  unitType?: { code: string } | null;
  boxSizeName?: string | null;
  boxSize?: { code: string } | null;
}

interface WarehouseProductDetailsProps {
  product: WarehouseProductDetailsProduct | undefined;
  categoryPath?: string;
}

export const WarehouseProductDetails = ({
  product,
  categoryPath,
}: WarehouseProductDetailsProps) => {
  const { t } = useTranslation();

  if (!product) {
    return <div className={styles.empty}>{t("common.noData")}</div>;
  }

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.id}>#{product.id}</span>
          <div>
            <h3>{product.name || product.code || "-"}</h3>
            <span>{product.code || "-"}</span>
          </div>
        </div>
        <span className={styles.vehicleBadge}>
          {t("products.columns.vehicleDependent")}:{" "}
          {product.vehicleDependent ? t("common.yes") : t("common.no")}
        </span>
      </div>

      <dl className={styles.details}>
        <div className={styles.detail}>
          <dt>{t("products.columns.sku")}</dt>
          <dd>{product.sku || "-"}</dd>
        </div>
        <div className={styles.detail}>
          <dt>{t("products.columns.brand")}</dt>
          <dd>{product.brandName || product.brand?.code || "-"}</dd>
        </div>
        <div className={styles.detail}>
          <dt>{t("products.columns.category")}</dt>
          <dd>
            {categoryPath ||
              product.categoryName ||
              product.category?.code ||
              "-"}
          </dd>
        </div>
        <div className={styles.detail}>
          <dt>{t("products.columns.unitType")}</dt>
          <dd>{product.unitTypeName || product.unitType?.code || "-"}</dd>
        </div>
        <div className={styles.detail}>
          <dt>{t("products.columns.boxSize")}</dt>
          <dd>{product.boxSizeName || product.boxSize?.code || "-"}</dd>
        </div>
      </dl>
    </div>
  );
};
