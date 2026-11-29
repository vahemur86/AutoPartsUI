import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import { Button, Modal, Textarea, TextField } from "@/ui-kit";
import {
  getWarehouseProductSalePriceHistory,
  updateWarehouseProductSalePrice,
} from "@/services/warehouses/warehouseProduct";
import type {
  WarehouseSalePriceHistoryItem,
  WarehouseProductItem,
} from "@/types/warehouses/warehouseProduct";
import { getSalePriceErrorMessage } from "./salePriceApiError";
import { parseSalePriceCents, type SalePriceValidationError } from "./salePriceValidation";
import styles from "./WarehouseProducts.module.css";

interface ProductIdentity {
  id: number;
  name: string;
  code: string;
}

interface SalePriceDialogProps {
  item: WarehouseProductItem;
  product: ProductIdentity;
  warehouseId: number;
  warehouseName: string;
  onClose: () => void;
  onSaved: (salePrice: number) => void;
}

const formatAmd = (value: number | null): string =>
  value == null ? "—" : `${value.toFixed(2)} AMD`;

const validationMessageKey: Record<SalePriceValidationError, string> = {
  required: "required",
  negative: "negative",
  precision: "precision",
  invalid: "invalidPrice",
};

export const SalePriceDialog = ({
  item,
  product,
  warehouseId,
  warehouseName,
  onClose,
  onSaved,
}: SalePriceDialogProps) => {
  const { t } = useTranslation();
  const [salePrice, setSalePrice] = useState(item.salePrice.toFixed(2));
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState<SalePriceValidationError | null>(null);
  const [reasonError, setReasonError] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current) return;

    const parsedPrice = parseSalePriceCents(salePrice);
    if (parsedPrice.error) {
      setValidationError(parsedPrice.error);
      return;
    }
    if (reason.length > 500) {
      setReasonError(true);
      return;
    }

    setValidationError(null);
    setReasonError(false);
    setApiError(null);
    savingRef.current = true;
    setSaving(true);
    try {
      const response = await updateWarehouseProductSalePrice({
        warehouseId,
        productId: product.id,
        salePrice: parsedPrice.cents / 100,
        reason: reason.trim() || null,
      });
      if (!Number.isFinite(response.salePrice) || response.salePrice < 0) {
        throw new Error("Invalid sale-price response.");
      }
      onSaved(response.salePrice);
      toast.success(t("warehouses.products.price.success"));
      onClose();
    } catch (error: unknown) {
      const message = getSalePriceErrorMessage(error, t);
      if (message) setApiError(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={t("warehouses.products.price.changeTitle")}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      preventClose={saving}
      width="560px"
    >
      <form className={styles.priceDialog} onSubmit={(event) => void save(event)}>
        <dl className={styles.priceProductDetails}>
          <div>
            <dt>{t("warehouses.products.price.product")}</dt>
            <dd>{product.name}</dd>
          </div>
          <div>
            <dt>{t("warehouses.products.price.productCode")}</dt>
            <dd>{product.code || "—"}</dd>
          </div>
          <div>
            <dt>{t("warehouses.products.price.warehouse")}</dt>
            <dd>{warehouseName}</dd>
          </div>
          <div>
            <dt>{t("warehouses.products.price.currentPrice")}</dt>
            <dd>{formatAmd(item.salePrice)}</dd>
          </div>
        </dl>

        <TextField
          label={t("warehouses.products.price.newPrice")}
          type="text"
          inputMode="decimal"
          value={salePrice}
          onChange={(event) => {
            setSalePrice(event.target.value);
            setValidationError(null);
          }}
          disabled={saving}
          error={validationError !== null}
          helperText={
            validationError
              ? t(`warehouses.products.price.validation.${validationMessageKey[validationError]}`)
              : undefined
          }
          autoComplete="off"
        />
        <Textarea
          label={t("warehouses.products.price.reason")}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setReasonError(false);
          }}
          maxLength={500}
          rows={3}
          disabled={saving}
          error={reasonError}
          helperText={t("warehouses.products.price.reasonLimit", { count: reason.length })}
        />
        {reasonError && (
          <p className={styles.priceFieldError} role="alert">
            {t("warehouses.products.price.validation.reasonTooLong")}
          </p>
        )}
        <p className={styles.priceWarning}>
          {t("warehouses.products.price.warning")}
        </p>
        {apiError && (
          <p className={styles.priceFieldError} role="alert">{apiError}</p>
        )}
        <div className={styles.priceDialogActions}>
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? t("common.loading") : t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface SalePriceHistoryDialogProps {
  product: ProductIdentity;
  warehouseId: number;
  warehouseName: string;
  onClose: () => void;
}

const formatChangedAt = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

export const SalePriceHistoryDialog = ({
  product,
  warehouseId,
  warehouseName,
  onClose,
}: SalePriceHistoryDialogProps) => {
  const { t } = useTranslation();
  const [history, setHistory] = useState<WarehouseSalePriceHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getWarehouseProductSalePriceHistory(warehouseId, product.id)
      .then((response) => {
        if (active) setHistory(response);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        const message = getSalePriceErrorMessage(requestError, t);
        if (message) setError(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [product.id, retry, t, warehouseId]);

  return (
    <Modal
      open
      title={t("warehouses.products.price.historyTitle")}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width="900px"
    >
      <div className={styles.historyDialog}>
        <p className={styles.historyProduct}>
          <strong>{product.name}</strong> · {product.code} · {warehouseName}
        </p>
        {loading ? (
          <p role="status">{t("warehouses.products.price.historyLoading")}</p>
        ) : error ? (
          <div className={styles.priceHistoryError} role="alert">
            <span>{error}</span>
            <Button
              type="button"
              size="small"
              variant="secondary"
              onClick={() => setRetry((current) => current + 1)}
            >
              {t("warehouses.products.price.retry")}
            </Button>
          </div>
        ) : history.length === 0 ? (
          <p className={styles.priceHistoryEmpty}>
            {t("warehouses.products.price.historyEmpty")}
          </p>
        ) : (
          <div className={styles.priceHistoryTableWrap}>
            <table className={styles.priceHistoryTable}>
              <thead>
                <tr>
                  <th>{t("warehouses.products.price.columns.date")}</th>
                  <th>{t("warehouses.products.price.columns.previousPrice")}</th>
                  <th>{t("warehouses.products.price.columns.newPrice")}</th>
                  <th>{t("warehouses.products.price.columns.source")}</th>
                  <th>{t("warehouses.products.price.columns.reason")}</th>
                  <th>{t("warehouses.products.price.columns.user")}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry, index) => (
                  <tr key={`${entry.changedAt}-${index}`}>
                    <td>{formatChangedAt(entry.changedAt)}</td>
                    <td>{formatAmd(entry.previousSalePrice)}</td>
                    <td>{formatAmd(entry.newSalePrice)}</td>
                    <td>
                      <span className={`${styles.priceSourceBadge} ${
                        entry.source === "Manual"
                          ? styles.manualSource
                          : entry.source === "ReceiptApproval"
                            ? styles.receiptSource
                            : ""
                      }`}>
                        {entry.source === "Manual"
                          ? t("warehouses.products.price.sources.manual")
                          : entry.source === "ReceiptApproval"
                            ? t("warehouses.products.price.sources.receiptApproval")
                            : entry.source}
                      </span>
                    </td>
                    <td>{entry.reason ?? "—"}</td>
                    <td>
                      {entry.changedByUserName ??
                        (entry.changedByUserId != null
                          ? `#${entry.changedByUserId}`
                          : t("warehouses.products.price.unknownUser"))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className={styles.priceDialogActions}>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
