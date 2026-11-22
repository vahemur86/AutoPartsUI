import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, PackageMinus, ReceiptText, RotateCcw, Search } from "lucide-react";
import { toast } from "react-toastify";

import { Button, ConfirmationModal, TextField } from "@/ui-kit";
import { getPOSSaleDetails } from "@/services/shops/posSale";
import {
  createProductReturn,
  createProductReturnIdempotencyKey,
  getProductReturns,
} from "@/services/productReturns";
import type { POSSaleDetails, POSSaleItemResponse } from "@/types/posSale";
import type { CreateProductReturnRequest, ProductReturn } from "@/types/productReturns";
import { getApiErrorMessage } from "@/utils";

import styles from "./SkuProductReturnDialog.module.css";

interface SkuProductReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cashRegisterId: number;
}

const getLocalizedSaleLoadError = (error: unknown, t: (key: string) => string) => {
  const status = error && typeof error === "object"
    && "response" in error
    ? (error as { response?: { status?: number; data?: unknown } }).response
    : undefined;
  const rawMessage =
    status?.data && typeof status.data === "object"
      ? ((status.data as { message?: string; error?: string }).message
        ?? (status.data as { message?: string; error?: string }).error
        ?? "")
      : typeof status?.data === "string"
        ? status.data
        : error instanceof Error
          ? error.message
          : "";

  if (status?.status === 404 || /sale.*not\s*found/i.test(rawMessage)) {
    return t("productReturns.errors.saleNotFound");
  }

  return getApiErrorMessage(error, t("productReturns.errors.loadFailed"));
};

export const SkuProductReturnDialog = ({
  open,
  onOpenChange,
  cashRegisterId,
}: SkuProductReturnDialogProps) => {
  const { t } = useTranslation();
  const [saleId, setSaleId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [sale, setSale] = useState<POSSaleDetails | null>(null);
  const [returns, setReturns] = useState<ProductReturn[]>([]);
  const [loadingSale, setLoadingSale] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [pendingRequest, setPendingRequest] = useState<CreateProductReturnRequest | null>(null);
  const [success, setSuccess] = useState<ProductReturn | null>(null);

  useEffect(() => {
    if (!open) return;
    setSaleId("");
    setSelectedItemId(null);
    setQuantity("1");
    setReason("");
    setSale(null);
    setReturns([]);
    setError("");
    setPendingRequest(null);
    setSuccess(null);
  }, [open]);

  const returnedQuantities = useMemo(() => {
    const quantities = new Map<number, number>();
    for (const productReturn of returns) {
      for (const item of productReturn.items) {
        quantities.set(
          item.posSaleItemId,
          (quantities.get(item.posSaleItemId) ?? 0) + item.quantity,
        );
      }
    }
    return quantities;
  }, [returns]);

  const selectedItem = useMemo<POSSaleItemResponse | null>(
    () => (sale?.items ?? []).find((item) => item.id === selectedItemId) ?? null,
    [sale, selectedItemId],
  );

  const remainingQuantity = selectedItem
    ? Math.max(0, selectedItem.quantity - (returnedQuantities.get(selectedItem.id) ?? 0))
    : 0;
  const parsedQuantity = Number(quantity);
  const quantityValid =
    Number.isInteger(parsedQuantity)
    && parsedQuantity > 0
    && parsedQuantity <= remainingQuantity;

  const loadSale = async () => {
    const parsedSaleId = Number(saleId);
    if (!Number.isInteger(parsedSaleId) || parsedSaleId <= 0) {
      setError(t("productReturns.validation.saleIdRequired"));
      return;
    }

    setLoadingSale(true);
    setError("");
    setSuccess(null);
    setSelectedItemId(null);
    setQuantity("1");
    try {
      const [saleData, returnHistory] = await Promise.all([
        getPOSSaleDetails(parsedSaleId, cashRegisterId),
        getProductReturns(parsedSaleId, cashRegisterId),
      ]);
      setSale(saleData);
      setReturns(returnHistory);
    } catch (loadError: unknown) {
      setError(getLocalizedSaleLoadError(loadError, t));
    } finally {
      setLoadingSale(false);
    }
  };

  const submit = async () => {
    if (!sale || !selectedItem || submitting) return;
    if (!reason.trim()) {
      setError(t("productReturns.validation.reasonRequired"));
      return;
    }
    if (!quantityValid) {
      setError(t("productReturns.validation.quantityExceeds", { remaining: remainingQuantity }));
      return;
    }

    const body: CreateProductReturnRequest = {
      idempotencyKey: pendingRequest?.idempotencyKey ?? createProductReturnIdempotencyKey(),
      reason: reason.trim(),
      items: [{
        posSaleItemId: selectedItem.id,
        quantity: parsedQuantity,
        condition: 3,
      }],
    };
    setPendingRequest(body);
    setSubmitting(true);
    setError("");
    try {
      const created = await createProductReturn(sale.id, body, cashRegisterId);
      setSuccess(created);
      setPendingRequest(null);
      toast.success(t("productReturns.messages.created", { id: created.id }));
    } catch (submitError: unknown) {
      setError(getLocalizedSaleLoadError(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ConfirmationModal
      open={open}
      onOpenChange={onOpenChange}
      title={t("productReturns.saleLookupTitle")}
      description={t("productReturns.saleLookupDescription")}
      confirmText={success
        ? t("productReturns.backToWork")
        : pendingRequest
          ? t("productReturns.retrySameRequest")
          : t("productReturns.create")}
      cancelText={success ? t("common.close") : t("common.close")}
      confirmVariant="primary"
      confirmLoading={submitting}
      confirmDisabled={success ? false : !sale || !selectedItem || !reason.trim() || !quantityValid}
      preventClose
      confirmIcon={success
        ? <CheckCircle2 size={16} aria-hidden="true" />
        : <PackageMinus size={16} aria-hidden="true" />}
      onConfirm={() => {
        if (success) onOpenChange(false);
        else void submit();
      }}
      onCancel={() => onOpenChange(false)}
      className={styles.modal}
    >
      {success ? (
        <div className={styles.success} role="status">
          <span className={styles.icon}><CheckCircle2 size={30} /></span>
          <strong>{t("productReturns.messages.created", { id: success.id })}</strong>
          <div>
            <span>{t("productReturns.totalRefund")}: <b>{(success.totalRefundAmountAmd ?? 0).toLocaleString()} AMD</b></span>
            <span>{t("productReturns.cashRefund")}: <b>{(success.cashRefundAmountAmd ?? 0).toLocaleString()} AMD</b></span>
            <span>{t("productReturns.nonCashRefund")}: <b>{(success.nonCashRefundAmountAmd ?? 0).toLocaleString()} AMD</b></span>
          </div>
        </div>
      ) : (
        <div className={styles.form}>
          {error && (
            <div className={styles.error} role="alert">
              <span>{error}</span>
              {pendingRequest && (
                <Button type="button" size="small" variant="secondary" onClick={() => void submit()}>
                  <RotateCcw size={14} />{t("productReturns.retrySameRequest")}
                </Button>
              )}
            </div>
          )}

          <div className={styles.lookupGrid}>
            <TextField
              label={t("productReturns.saleId")}
              value={saleId}
              onChange={(event) => setSaleId(event.target.value)}
              placeholder={t("productReturns.saleIdPlaceholder")}
              icon={<ReceiptText size={15} />}
              disabled={loadingSale || submitting}
              inputMode="numeric"
            />
            <Button
              type="button"
              variant="primary"
              className={styles.loadSaleButton}
              onClick={() => void loadSale()}
              disabled={loadingSale || submitting}
            >
              <Search size={15} aria-hidden="true" />
              {loadingSale ? t("common.loading") : t("productReturns.loadSale")}
            </Button>
          </div>

          {sale && (
            <section className={styles.saleLines} aria-label={t("productReturns.soldItems")}>
              {(sale.items ?? []).map((item) => {
                const returned = returnedQuantities.get(item.id) ?? 0;
                const remaining = Math.max(0, item.quantity - returned);
                return (
                  <button
                    type="button"
                    className={`${styles.saleLine} ${selectedItemId === item.id ? styles.saleLineSelected : ""}`}
                    key={item.id}
                    onClick={() => {
                      setSelectedItemId(item.id);
                      setQuantity("1");
                      setError("");
                    }}
                    disabled={remaining <= 0 || submitting}
                  >
                    <PackageMinus size={18} aria-hidden="true" />
                    <div>
                      <strong>{item.productSku || item.productCode || `#${item.productId}`}</strong>
                      <small>
                        {t("productReturns.originalQuantity")}: {item.quantity} ·
                        {t("productReturns.remainingQuantity")}: {remaining}
                      </small>
                    </div>
                  </button>
                );
              })}
              {(sale.items ?? []).length === 0 && (
                <p className={styles.pendingNotice}>{t("productReturns.errors.saleItemsUnavailable")}</p>
              )}
            </section>
          )}

          {selectedItem && (
            <div className={styles.returnFields}>
              <TextField
                label={t("productReturns.reason")}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t("productReturns.reasonPlaceholder")}
                disabled={submitting}
                required
              />
              <TextField
                label={t("productReturns.returnQuantity")}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                inputMode="numeric"
                disabled={submitting}
                required
              />
              <p className={styles.pendingNotice}>
                {t("productReturns.pendingInspectionNotice")}
              </p>
            </div>
          )}
        </div>
      )}
    </ConfirmationModal>
  );
};
