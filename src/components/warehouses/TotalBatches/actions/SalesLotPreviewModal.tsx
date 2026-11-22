import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Layers3,
  LoaderCircle,
  Package,
  Scale,
  TrendingUp,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";

import { Button, ConfirmationModal, Modal, TextField } from "@/ui-kit";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchSalesLotPreview } from "@/store/slices/warehouses/salesLotsSlice";
import type { InventoryLot } from "@/types/warehouses/reports";
import type {
  CreateSalesLotPackageResponse,
  CreateSalesLotPackageItem,
} from "@/types/warehouses/salesLots";

import styles from "../TotalBatches.module.css";

interface SalesLotPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: number;
  warehouseName: string;
  inventoryLots: InventoryLot[];
  items: Array<{ inventoryLotId: number; powderKg: number }>;
  cashRegisterId: number;
  onRemoveItem: (id: number) => void;
  onConfirm: (
    packages: CreateSalesLotPackageItem[],
    items: Array<{ inventoryLotId: number; powderKg: number }>,
  ) => Promise<CreateSalesLotPackageResponse[]>;
  isCreating: boolean;
}

interface PackageDraft {
  clientId: string;
  sealNumber: string;
  powderKg: string;
}

const milliKg = (value: number) => Math.round(value * 1000);
const validKg = (value: string) => /^\d+(?:[.,]\d{1,3})?$/.test(value.trim());
const valueAsMilliKg = (value: string) => {
  if (!validKg(value)) return 0;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? milliKg(parsed) : 0;
};
const formatKg = (value: number) =>
  (milliKg(value) / 1000).toLocaleString(undefined, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
const formatCompactKg = (value: number) =>
  (milliKg(value) / 1000).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

export const SalesLotPreviewModal = ({
  open,
  onOpenChange,
  warehouseId,
  items,
  cashRegisterId,
  onRemoveItem,
  onConfirm,
  isCreating,
}: SalesLotPreviewModalProps) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { previewData, isLoading: isPreviewLoading, error: previewError } =
    useAppSelector((state) => state.salesLots);
  const [packageCount, setPackageCount] = useState("1");
  const [packageDrafts, setPackageDrafts] = useState<PackageDraft[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successPackages, setSuccessPackages] = useState<CreateSalesLotPackageResponse[] | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [localWeights, setLocalWeights] = useState<Record<number, string>>({});
  const [packageExpanded, setPackageExpanded] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPackageExpanded(false);
    setLocalWeights((current) => {
      const next: Record<number, string> = {};
      items.forEach((item) => {
        next[item.inventoryLotId] =
          current[item.inventoryLotId] ?? item.powderKg.toString();
      });
      return next;
    });
    dispatch(
      fetchSalesLotPreview({
        warehouseId,
        items,
        cashRegisterId,
      }),
    );
  }, [open, items, warehouseId, cashRegisterId, dispatch]);

  useEffect(() => {
    if (!open || Object.keys(localWeights).length === 0) return;
    const timer = window.setTimeout(() => {
      dispatch(
        fetchSalesLotPreview({
          warehouseId,
          items: items.map((item) => ({
            inventoryLotId: item.inventoryLotId,
            powderKg: Number(localWeights[item.inventoryLotId]) || 0,
          })),
          cashRegisterId,
        }),
      );
    }, 500);
    return () => window.clearTimeout(timer);
  }, [open, localWeights, items, warehouseId, cashRegisterId, dispatch]);

  const selectedTotalMilliKg = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum +
          milliKg(
            Number(localWeights[item.inventoryLotId] || item.powderKg) ||
              item.powderKg,
          ),
        0,
      ),
    [items, localWeights],
  );

  const packageTotalMilliKg = useMemo(
    () => packageDrafts.reduce((sum, draft) => sum + valueAsMilliKg(draft.powderKg), 0),
    [packageDrafts],
  );

  const remainingMilliKg = selectedTotalMilliKg - packageTotalMilliKg;

  const distributePackages = (count: number) => {
    if (!Number.isSafeInteger(count) || count < 1 || count > 100) {
      setPackageDrafts([]);
      return;
    }
    const base = Math.floor(selectedTotalMilliKg / count);
    let remainder = selectedTotalMilliKg - base * count;
    setPackageDrafts((current) =>
      Array.from({ length: count }, (_, index) => {
        const currentDraft = current[index];
        const weight = base + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;
        return {
          clientId: currentDraft?.clientId ?? `${Date.now()}-${index}-${Math.random()}`,
          sealNumber: currentDraft?.sealNumber ?? "",
          powderKg: (weight / 1000).toFixed(3),
        };
      }),
    );
  };

  useEffect(() => {
    if (!open) return;
    setSuccessPackages(null);
    setConfirmOpen(false);
    setSubmitError("");
    setPackageCount("1");
    distributePackages(1);
  }, [open, selectedTotalMilliKg]);

  const handlePackageCountChange = (value: string) => {
    setPackageCount(value);
    setSubmitError("");
    const count = Number(value);
    if (Number.isSafeInteger(count) && count >= 1 && count <= 100) {
      distributePackages(count);
    } else {
      setPackageDrafts([]);
    }
  };

  const changeDraft = (clientId: string, update: Partial<PackageDraft>) => {
    setPackageDrafts((current) =>
      current.map((draft) =>
        draft.clientId === clientId ? { ...draft, ...update } : draft,
      ),
    );
  };

  const removeDraft = (clientId: string) => {
    setPackageDrafts((current) => {
      const next = current.filter((draft) => draft.clientId !== clientId);
      setPackageCount(String(next.length));
      return next;
    });
  };

  const payloadValid =
    packageDrafts.length > 0 &&
    packageDrafts.length <= 100 &&
    packageDrafts.length === Number(packageCount) &&
    packageTotalMilliKg === selectedTotalMilliKg &&
    packageDrafts.every((draft) => {
      const seal = draft.sealNumber.trim();
      return (
        seal.length > 0 &&
        seal.length <= 50 &&
        validKg(draft.powderKg) &&
        valueAsMilliKg(draft.powderKg) > 0
      );
    }) &&
    new Set(
      packageDrafts.map((draft) => draft.sealNumber.trim().toLocaleLowerCase()),
    ).size === packageDrafts.length;

  const submitPackages = async () => {
    if (!payloadValid) return;
    setConfirmOpen(false);
    setSubmitError("");
    try {
      const packages = packageDrafts.map((draft) => ({
        sealNumber: draft.sealNumber.trim(),
        powderKg: valueAsMilliKg(draft.powderKg) / 1000,
      }));
      const updatedItems = items.map((item) => ({
        inventoryLotId: item.inventoryLotId,
        powderKg: Number(localWeights[item.inventoryLotId]) || 0,
      }));
      const created = await onConfirm(packages, updatedItems);
      setSuccessPackages(created);
    } catch (error: unknown) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : t("warehouses.totalBatches.packaging.errors.createFailed"),
      );
    }
  };

  if (successPackages) {
    return (
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={t("warehouses.totalBatches.packaging.successTitle")}
        width="min(680px, calc(100vw - 32px))"
        className={styles.packageModal}
        footer={
          <Button
            variant="primary"
            onClick={() => onOpenChange(false)}
          >
            <Check size={16} aria-hidden="true" />
            {t("warehouses.totalBatches.packaging.back")}
          </Button>
        }
      >
        <div className={styles.packageSuccess}>
          <span className={styles.packageSuccessIcon}>
            <CheckCircle2 size={32} aria-hidden="true" />
          </span>
          <strong>{t("warehouses.totalBatches.packaging.successDescription")}</strong>
          <div className={styles.createdPackagesGrid}>
            {successPackages.map((item) => (
              <article key={item.salesLotId} className={styles.createdPackage}>
                <Package size={16} aria-hidden="true" />
                <strong>{item.sealNumber}</strong>
                <span>#{item.salesLotId}</span>
                <b>{formatKg(item.totalPowderKg)} kg</b>
              </article>
            ))}
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={t("warehouses.totalBatches.previewTitle")}
        width="min(920px, calc(100vw - 32px))"
        className={styles.previewModal}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={isCreating}
            >
              <X size={15} aria-hidden="true" />
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              onClick={() => setConfirmOpen(true)}
              disabled={!payloadValid || isCreating}
            >
              {isCreating ? (
                <LoaderCircle size={15} className={styles.spinIcon} aria-hidden="true" />
              ) : (
                <Check size={15} aria-hidden="true" />
              )}
              {t("warehouses.totalBatches.packaging.create")}
            </Button>
          </>
        }
      >
        <div className={styles.packageModalBody}>
          <div id="salesLotPreviewSection" className={styles.previewContainer}>
            {isPreviewLoading && (
              <div className={styles.loadingOverlay}>
                <div className={styles.spinner} />
              </div>
            )}
            {previewError && (
              <p className={styles.packageError} role="alert">{previewError}</p>
            )}
            <div className={styles.previewItemsHeader}>
              <div className={styles.previewSectionTitle}>
                <Package size={16} aria-hidden="true" />
                <h4>{t("warehouses.totalBatches.previewTitle")}</h4>
              </div>
            </div>
            <div className={styles.editableItemsList}>
              {items.map((item) => (
                <article className={styles.editableItemCard} key={item.inventoryLotId}>
                  <div className={styles.itemCardHeader}>
                    <div className={styles.itemIdentity}>
                      <strong className={styles.itemId}># {item.inventoryLotId}</strong>
                    </div>
                    <button
                      type="button"
                      className={styles.deleteIconButton}
                      onClick={() => {
                        onRemoveItem(item.inventoryLotId);
                        if (items.length === 1) onOpenChange(false);
                      }}
                      disabled={isCreating}
                      aria-label={t("common.delete")}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className={styles.itemCardDetails}>
                    <div className={styles.itemCost}>
                      <span>{t("warehouses.totalBatches.details.itemCost")}</span>
                      <strong>
                        {previewData?.items
                          .find((previewItem) => previewItem.inventoryLotId === item.inventoryLotId)
                          ?.costPartAmd.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? "-"} AMD
                      </strong>
                    </div>
                    <TextField
                      type="text"
                      inputMode="decimal"
                      label={t("warehouses.totalBatches.selectedWeight")}
                      value={localWeights[item.inventoryLotId] ?? item.powderKg.toString()}
                      suffix="kg"
                      onChange={(event) => {
                        const value = event.target.value;
                        if (value !== "" && !/^\d*\.?\d{0,4}$/.test(value)) return;
                        setLocalWeights((current) => ({
                          ...current,
                          [item.inventoryLotId]: value,
                        }));
                      }}
                      disabled={isCreating}
                    />
                  </div>
                  {(() => {
                    const previewItem = previewData?.items.find(
                      (candidate) => candidate.inventoryLotId === item.inventoryLotId,
                    );
                    return (
                      <div className={styles.itemMetals}>
                        <div className={styles.itemMetal}><span>Pt</span><strong>{previewItem ? `${previewItem.ptPerKg_g} g` : "-"}</strong></div>
                        <div className={styles.itemMetal}><span>Pd</span><strong>{previewItem ? `${previewItem.pdPerKg_g} g` : "-"}</strong></div>
                        <div className={styles.itemMetal}><span>Rh</span><strong>{previewItem ? `${previewItem.rhPerKg_g} g` : "-"}</strong></div>
                      </div>
                    );
                  })()}
                </article>
              ))}
            </div>
            <div className={styles.summaryDivider} />
            <div className={styles.stableSummaryWrapper}>
              {previewData && (
                <div className={styles.summaryDropdownInner}>
                  <div className={styles.summaryCardsGrid}>
                    <div className={styles.summaryCard}>
                      <div className={styles.summaryCardHeader}><Scale size={16} /><span className={styles.summaryCardLabel}>{t("warehouses.totalBatches.preview.totalPowderKg")}</span></div>
                      <strong className={styles.summaryCardValue}>{formatCompactKg(previewData.totalPowderKg)} kg</strong>
                    </div>
                    <div className={styles.summaryCard}>
                      <div className={styles.summaryCardHeader}><CircleDollarSign size={16} /><span className={styles.summaryCardLabel}>{t("warehouses.totalBatches.preview.totalCostAmd")}</span></div>
                      <strong className={styles.summaryCardValue}>{previewData.totalCostAmd.toLocaleString()} AMD</strong>
                    </div>
                    <div className={styles.summaryCard}>
                      <div className={styles.summaryCardHeader}><WalletCards size={16} /><span className={styles.summaryCardLabel}>{t("warehouses.totalBatches.preview.totalCost")}</span></div>
                      <strong className={styles.summaryCardValue}>{previewData.totalCost.toLocaleString()} AMD</strong>
                    </div>
                    <div className={styles.summaryCard}>
                      <div className={styles.summaryCardHeader}><TrendingUp size={16} /><span className={styles.summaryCardLabel}>{t("warehouses.totalBatches.profit")}</span></div>
                      <strong className={styles.summaryCardValue}>{previewData.totalRevenueAmd.toLocaleString()} AMD</strong>
                    </div>
                  </div>
                  <div className={styles.summaryMetalsSection}>
                    <h4 className={styles.summaryMetalsTitle}>{t("warehouses.totalBatches.details.individualIntakes")}</h4>
                    <div className={styles.summaryMetalsList}>
                      {[
                        { symbol: "Pt", value: previewData.ptTotal_g },
                        { symbol: "Pd", value: previewData.pdTotal_g },
                        { symbol: "Rh", value: previewData.rhTotal_g },
                      ].map((metal) => (
                        <div className={styles.summaryMetalRow} key={metal.symbol}>
                          <div className={styles.summaryMetalInfo}>
                            <span className={styles.summaryMetalSymbol}>{metal.symbol}</span>
                          </div>
                          <strong className={styles.summaryMetalValue}>{metal.value.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} g</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <section className={styles.packageCreationSection}>
            <button
              type="button"
              className={styles.packageSectionToggle}
              onClick={() => setPackageExpanded((expanded) => !expanded)}
              aria-expanded={packageExpanded}
            >
              <span className={styles.previewSectionTitle}>
                <Layers3 size={16} aria-hidden="true" />
                <h4>{t("warehouses.totalBatches.packaging.title")}</h4>
              </span>
              <ChevronDown
                size={18}
                className={packageExpanded ? styles.packageChevronOpen : styles.packageChevron}
                aria-hidden="true"
              />
            </button>
          {packageExpanded && (
            <div className={styles.packageSectionContent}>
          <div className={styles.packageSummary}>
            <div>
              <span>{t("warehouses.totalBatches.packaging.selectedTotal")}</span>
              <strong>{formatCompactKg(selectedTotalMilliKg / 1000)} kg</strong>
            </div>
            <div>
              <span>{t("warehouses.totalBatches.packaging.packagesTotal")}</span>
              <strong>{formatCompactKg(packageTotalMilliKg / 1000)} kg</strong>
            </div>
            <div>
              <span>{t("warehouses.totalBatches.packaging.remaining")}</span>
              <strong>{formatCompactKg(remainingMilliKg / 1000)} kg</strong>
            </div>
          </div>

          {remainingMilliKg !== 0 && (
            <div className={styles.packageRemainingWarning} role="alert">
              <span>{t("warehouses.totalBatches.packaging.remainingRequired")}</span>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("salesLotPreviewSection")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              >
                {t("warehouses.totalBatches.packaging.adjustLots")}
              </button>
            </div>
          )}

          {submitError && (
            <p className={styles.packageError} role="alert">{submitError}</p>
          )}

          <TextField
            type="number"
            min={1}
            max={100}
            step={1}
            label={t("warehouses.totalBatches.packaging.packageCount")}
            value={packageCount}
            onChange={(event) => handlePackageCountChange(event.target.value)}
            disabled={isCreating}
          />

          <div className={styles.packageDraftGrid}>
            {packageDrafts.map((draft, index) => (
              <article className={styles.packageDraftCard} key={draft.clientId}>
                <div className={styles.packageDraftHeader}>
                  <h4>
                    <Package size={16} aria-hidden="true" />
                    {t("warehouses.totalBatches.packaging.packageNumber", { number: index + 1 })}
                  </h4>
                  {packageDrafts.length > 1 && (
                    <button
                      type="button"
                      className={styles.packageDraftRemove}
                      onClick={() => removeDraft(draft.clientId)}
                      disabled={isCreating}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <TextField
                  label={t("warehouses.totalBatches.packaging.sealNumber")}
                  value={draft.sealNumber}
                  maxLength={50}
                  onChange={(event) =>
                    changeDraft(draft.clientId, { sealNumber: event.target.value })
                  }
                  disabled={isCreating}
                />
                <TextField
                  type="text"
                  inputMode="decimal"
                  label={t("warehouses.totalBatches.packaging.packageWeight")}
                  value={draft.powderKg}
                  suffix="kg"
                  onChange={(event) =>
                    changeDraft(draft.clientId, { powderKg: event.target.value })
                  }
                  disabled={isCreating}
                />
              </article>
            ))}
          </div>
            </div>
          )}
          </section>
        </div>
      </Modal>

      <ConfirmationModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("warehouses.totalBatches.packaging.confirmTitle")}
        description={t("warehouses.totalBatches.packaging.confirmDescription")}
        confirmText={t("warehouses.totalBatches.packaging.confirmCreate")}
        cancelText={t("common.cancel")}
        confirmVariant="primary"
        confirmLoading={isCreating}
        confirmIcon={<Check size={16} aria-hidden="true" />}
        onConfirm={() => void submitPackages()}
      >
        <div className={styles.packageConfirmSummary}>
          <div>
            <span>{t("warehouses.totalBatches.packaging.selectedTotal")}</span>
            <strong>{formatCompactKg(selectedTotalMilliKg / 1000)} kg</strong>
          </div>
          <div>
            <span>{t("warehouses.totalBatches.packaging.packageCount")}</span>
            <strong>{packageDrafts.length}</strong>
          </div>
          <div className={styles.packageConfirmList}>
            {packageDrafts.map((draft) => (
              <span key={draft.clientId}>
                {draft.sealNumber.trim()} · {draft.powderKg} kg
              </span>
            ))}
          </div>
        </div>
      </ConfirmationModal>
    </>
  );
};
