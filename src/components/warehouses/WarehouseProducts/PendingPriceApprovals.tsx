import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import { Button, Checkbox, TextField } from "@/ui-kit";
import { WarehousePageSelect } from "../WarehousePageSelect";
import { warehouseReceivingService } from "@/services/warehouseReceiving";
import { getApiErrorMessage } from "@/utils";
import type { Product } from "@/types/products";
import type { WarehousePriceProposal } from "@/types/warehouseReceiving";
import styles from "./PendingPriceApprovals.module.css";

interface WarehouseOption {
  id: number;
  code: string;
}

interface PendingPriceApprovalsProps {
  approvals: WarehousePriceProposal[];
  warehouses: WarehouseOption[];
  products: Product[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

const getApprovalKey = (approval: WarehousePriceProposal) =>
  `${approval.receiptId}:${approval.productId}`;

const parseManualPrice = (input: string): { value: number | null; valid: boolean } => {
  const normalized = input.trim().replace(",", ".");
  if (!normalized) return { value: null, valid: true };
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) {
    return { value: null, valid: false };
  }
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0
    ? { value, valid: true }
    : { value: null, valid: false };
};

const formatAmd = (value: number) =>
  `${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} AMD`;

export const PendingPriceApprovals = ({
  approvals,
  warehouses,
  products,
  isLoading,
  error,
  onRefresh,
}: PendingPriceApprovalsProps) => {
  const { t } = useTranslation();
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [isApproving, setIsApproving] = useState(false);

  const filteredApprovals = useMemo(
    () =>
      approvals
        .filter((approval) =>
          warehouseFilter === "all" ||
          approval.warehouseId === Number(warehouseFilter),
        )
        .sort((left, right) =>
          left.warehouseId - right.warehouseId ||
          left.receiptId - right.receiptId ||
          left.productId - right.productId,
        ),
    [approvals, warehouseFilter],
  );
  const selectedApprovals = filteredApprovals.filter((approval) =>
    selectedKeys.has(getApprovalKey(approval)),
  );
  const allVisibleSelected =
    filteredApprovals.length > 0 &&
    filteredApprovals.every((approval) => selectedKeys.has(getApprovalKey(approval)));

  const updateManualPrice = (approval: WarehousePriceProposal, value: string) => {
    const key = getApprovalKey(approval);
    setManualPrices((current) => ({ ...current, [key]: value }));
  };

  const approveSelected = async () => {
    if (isApproving || selectedApprovals.length === 0) return;

    const groups = new Map<
      number,
      { approvals: WarehousePriceProposal[]; manualSalePrices: Record<string, number> }
    >();

    for (const approval of selectedApprovals) {
      const key = getApprovalKey(approval);
      const input = manualPrices[key] ?? "";
      const parsed = parseManualPrice(input);
      if (!parsed.valid) {
        toast.error(t("warehouses.products.priceApproval.invalidManualPrice"));
        return;
      }
      if (approval.proposedSalePrice == null && parsed.value == null) {
        toast.error(t("warehouses.products.priceApproval.manualPriceRequired"));
        return;
      }

      const group = groups.get(approval.receiptId) ?? {
        approvals: [],
        manualSalePrices: {},
      };
      group.approvals.push(approval);
      if (parsed.value != null) {
        group.manualSalePrices[String(approval.productId)] = parsed.value;
      }
      groups.set(approval.receiptId, group);
    }

    setIsApproving(true);
    try {
      const groupedRequests = Array.from(groups.entries());
      const results = await Promise.allSettled(
        groupedRequests.map(([receiptId, group]) =>
          warehouseReceivingService.approvePriceProposals(
            receiptId,
            group.approvals.map((approval) => approval.productId),
            Object.keys(group.manualSalePrices).length > 0
              ? group.manualSalePrices
              : undefined,
          ),
        ),
      );
      const successfulKeys = new Set<string>();
      const failedRequests: Array<{ receiptId: number; reason: unknown }> = [];
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          groupedRequests[index][1].approvals.forEach((approval) =>
            successfulKeys.add(getApprovalKey(approval)),
          );
        } else {
          failedRequests.push({
            receiptId: groupedRequests[index][0],
            reason: result.reason,
          });
        }
      });

      setSelectedKeys((current) =>
        new Set([...current].filter((key) => !successfulKeys.has(key))),
      );
      setManualPrices((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([key]) => !successfulKeys.has(key)),
        ),
      );
      onRefresh();

      if (failedRequests.length > 0) {
        failedRequests.forEach(({ receiptId, reason }) =>
          toast.error(
            getApiErrorMessage(
              reason,
              t("warehouses.products.priceApproval.receiptFailed", { receiptId }),
            ),
          ),
        );
        if (successfulKeys.size > 0) {
          toast.info(t("warehouses.products.priceApproval.partialSuccess"));
        }
        return;
      }

      toast.success(t("warehouses.products.priceApproval.approved"));
    } finally {
      setIsApproving(false);
    }
  };

  const getProductLabel = (productId: number) => {
    const product = products.find((candidate) => candidate.id === productId);
    return product
      ? `${product.name || product.code} · ${product.code}`
      : `#${productId}`;
  };

  const getWarehouseLabel = (warehouseId: number) =>
    warehouses.find((warehouse) => warehouse.id === warehouseId)?.code ??
    `#${warehouseId}`;

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h2>{t("warehouses.products.priceApproval.title")}</h2>
          <p>
            {t("warehouses.products.priceApproval.description", {
              count: filteredApprovals.length,
            })}
          </p>
        </div>
        <WarehousePageSelect
          label={t("warehouses.products.priceApproval.warehouseFilter")}
          placeholder={t("warehouses.form.selectWarehouse")}
          value={warehouseFilter}
          onChange={(event) => {
            setWarehouseFilter(event.target.value);
            setSelectedKeys(new Set());
          }}
          options={[
            {
              value: "all",
              label: t("warehouses.products.priceApproval.allWarehouses"),
            },
            ...warehouses.map((warehouse) => ({
              value: String(warehouse.id),
              label: warehouse.code,
            })),
          ]}
        />
      </div>

      <div className={styles.actions}>
        <Button
          type="button"
          onClick={() => void approveSelected()}
          disabled={isApproving || selectedApprovals.length === 0}
        >
          {isApproving
            ? t("common.loading")
            : t("warehouses.products.priceApproval.approveSelected", {
                count: selectedApprovals.length,
              })}
        </Button>
      </div>

      {error ? (
        <div className={styles.error} role="alert">
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={onRefresh}>
            {t("warehouses.products.priceApproval.retry")}
          </Button>
        </div>
      ) : isLoading ? (
        <p className={styles.state} role="status">{t("common.loading")}</p>
      ) : filteredApprovals.length === 0 ? (
        <p className={styles.state}>
          {t("warehouses.products.priceApproval.empty")}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={(checked) => {
                      setSelectedKeys((current) => {
                        const next = new Set(current);
                        filteredApprovals.forEach((approval) => {
                          const key = getApprovalKey(approval);
                          if (checked) next.add(key);
                          else next.delete(key);
                        });
                        return next;
                      });
                    }}
                    aria-label={t("warehouses.products.priceApproval.selectAll")}
                  />
                </th>
                <th>{t("warehouses.products.priceApproval.receipt")}</th>
                <th>{t("warehouses.products.priceApproval.warehouse")}</th>
                <th>{t("warehouses.receiving.columns.product")}</th>
                <th>{t("warehouses.receiving.columns.currentPrice")}</th>
                <th>{t("warehouses.receiving.columns.landedUnitCost")}</th>
                <th>{t("warehouses.receiving.columns.markup")}</th>
                <th>{t("warehouses.receiving.columns.proposedPrice")}</th>
                <th>{t("warehouses.products.priceApproval.manualPrice")}</th>
              </tr>
            </thead>
            <tbody>
              {filteredApprovals.map((approval) => {
                const key = getApprovalKey(approval);
                const manualPrice = manualPrices[key] ?? "";
                const manualPriceRequired = approval.proposedSalePrice == null;
                return (
                  <tr key={key} className={styles.pendingRow}>
                    <td>
                      <Checkbox
                        checked={selectedKeys.has(key)}
                        onCheckedChange={(checked) =>
                          setSelectedKeys((current) => {
                            const next = new Set(current);
                            if (checked) next.add(key);
                            else next.delete(key);
                            return next;
                          })
                        }
                        aria-label={t("warehouses.products.priceApproval.selectItem", {
                          product: getProductLabel(approval.productId),
                          receiptId: approval.receiptId,
                        })}
                      />
                    </td>
                    <td>#{approval.receiptId}</td>
                    <td>{getWarehouseLabel(approval.warehouseId)}</td>
                    <td>{getProductLabel(approval.productId)}</td>
                    <td>{formatAmd(approval.currentSellingPrice)}</td>
                    <td>{formatAmd(approval.landedUnitCost)}</td>
                    <td>
                      {approval.markupPercentage == null
                        ? "—"
                        : `${approval.markupPercentage}%`}
                    </td>
                    <td>
                      {approval.proposedSalePrice == null
                        ? t("warehouses.products.priceApproval.noProposal")
                        : formatAmd(approval.proposedSalePrice)}
                    </td>
                    <td>
                      <TextField
                        type="number"
                        min="0"
                        step="0.01"
                        value={manualPrice}
                        onChange={(event) =>
                          updateManualPrice(approval, event.target.value)
                        }
                        aria-label={t("warehouses.products.priceApproval.manualPriceFor", {
                          product: getProductLabel(approval.productId),
                        })}
                        placeholder={manualPriceRequired
                          ? t("warehouses.products.priceApproval.required")
                          : t("warehouses.products.priceApproval.optional")}
                        disabled={isApproving}
                        containerClassName={styles.manualPriceInput}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
