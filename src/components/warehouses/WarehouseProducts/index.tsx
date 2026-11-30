import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Row } from "@tanstack/react-table";
import { useMinimumLoadingDuration } from "@/hooks/useMinimumLoadingDuration";

// ui-kit
import { Button, DataTable, Select, Tab, TabGroup } from "@/ui-kit";

// store
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchWarehouses } from "@/store/slices/warehousesSlice";
import {
  fetchWarehouseProducts,
  updateWarehouseProductSalePrice,
} from "@/store/slices/warehouses/productsSlice";
import { fetchProducts } from "@/store/slices/productsSlice";

// types
import type { Product } from "@/types/products";
import type { WarehouseProductItem } from "@/types/warehouses/warehouseProduct";
import type { WarehousePriceProposal } from "@/types/warehouseReceiving";

// utils
import { getApiErrorMessage, getCashRegisterId } from "@/utils";
import { warehouseReceivingService } from "@/services/warehouseReceiving";

// columns
import { getWarehouseProductColumns } from "./columns";
import { WarehousePageSelect } from "../WarehousePageSelect";
import {
  SalePriceDialog,
  SalePriceHistoryDialog,
} from "./PriceDialogs";
import { PendingPriceApprovals } from "./PendingPriceApprovals";
import tabsStyles from "../WarehouseTabs.module.css";

// styles
import styles from "./WarehouseProducts.module.css";

type SalePriceActionContext = {
  item: WarehouseProductItem;
  product: { id: number; name: string; code: string };
  warehouseId: number;
  warehouseName: string;
};

export const WarehouseProducts = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const { warehouses, isLoading: isLoadingWarehouses } = useAppSelector(
    (state) => state.warehouses,
  );
  const {
    items: warehouseProducts,
    isLoading: isLoadingProducts,
  } = useAppSelector((state) => state.warehouseProducts);
  const showTableSkeleton = useMinimumLoadingDuration(isLoadingProducts);
  const { products } = useAppSelector((state) => state.products);
  const user = useAppSelector((state) => state.auth.user);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(
    null,
  );
  const [salePriceContext, setSalePriceContext] =
    useState<SalePriceActionContext | null>(null);
  const [historyContext, setHistoryContext] =
    useState<SalePriceActionContext | null>(null);
  const [activeView, setActiveView] = useState<"inventory" | "approvals">("inventory");
  const [approvalFilter, setApprovalFilter] =
    useState<"all" | "pending" | "ready">("all");
  const [pendingApprovals, setPendingApprovals] =
    useState<WarehousePriceProposal[]>([]);
  const [pendingApprovalsLoaded, setPendingApprovalsLoaded] = useState(false);
  const [pendingApprovalsLoading, setPendingApprovalsLoading] = useState(false);
  const [pendingApprovalsError, setPendingApprovalsError] = useState<string | null>(null);
  const [pendingApprovalsRefreshKey, setPendingApprovalsRefreshKey] = useState(0);

  const cashRegisterId = useMemo(() => getCashRegisterId(), []);
  const userRole = user?.role?.toLowerCase() ?? "";
  const userType = user?.userType?.toLowerCase() ?? "";
  const isAdministrator =
    userRole === "admin" ||
    userRole === "superadmin" ||
    userType === "admin" ||
    userType === "superadmin";
  const isWarehouseUser =
    !isAdministrator && (userRole === "warehouse" || userType === "warehouse");
  const canManageSalePrices = isAdministrator || isWarehouseUser;

  const availableWarehouses = useMemo(() => {
    if (isAdministrator) return warehouses;
    if (!isWarehouseUser || user?.warehouseId == null) return [];
    const assignedWarehouse = warehouses.find(
      (warehouse) => warehouse.id === user.warehouseId,
    );
    return [{
      id: user.warehouseId,
      code: assignedWarehouse?.code ?? `#${user.warehouseId}`,
    }];
  }, [isAdministrator, isWarehouseUser, user?.warehouseId, warehouses]);

  useEffect(() => {
    if (canManageSalePrices) dispatch(fetchWarehouses());
    dispatch(fetchProducts());
  }, [canManageSalePrices, dispatch]);

  useEffect(() => {
    if (isWarehouseUser) {
      setSelectedWarehouseId(user?.warehouseId ?? null);
      return;
    }
    if (!isAdministrator) {
      setSelectedWarehouseId(null);
      return;
    }
    setSelectedWarehouseId((current) =>
      current != null && availableWarehouses.some((warehouse) => warehouse.id === current)
        ? current
        : availableWarehouses[0]?.id ?? null,
    );
  }, [availableWarehouses, isAdministrator, isWarehouseUser, user?.warehouseId]);

  useEffect(() => {
    if (canManageSalePrices && selectedWarehouseId) {
      dispatch(
        fetchWarehouseProducts({
          warehouseId: selectedWarehouseId,
          cashRegisterId,
        }),
      );
    }
  }, [canManageSalePrices, dispatch, selectedWarehouseId, cashRegisterId]);

  useEffect(() => {
    if (!isAdministrator) {
      setPendingApprovals([]);
      setPendingApprovalsLoaded(false);
      setPendingApprovalsLoading(false);
      setPendingApprovalsError(null);
      return;
    }

    let active = true;
    setPendingApprovalsLoaded(false);
    setPendingApprovalsLoading(true);
    setPendingApprovalsError(null);
    warehouseReceivingService
      .getPendingPriceApprovals()
      .then((response) => {
        if (active) {
          setPendingApprovals(response);
          setPendingApprovalsLoaded(true);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPendingApprovals([]);
          setPendingApprovalsLoaded(false);
          setPendingApprovalsError(
            getApiErrorMessage(
              error,
              t("warehouses.products.priceApproval.loadError"),
            ),
          );
        }
      })
      .finally(() => {
        if (active) setPendingApprovalsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdministrator, pendingApprovalsRefreshKey, t]);

  const handleWarehouseChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      if (!isAdministrator) return;
      const warehouseId = Number(e.target.value);
      setSelectedWarehouseId(warehouseId || null);
    },
    [isAdministrator],
  );

  const handleProductClick = useCallback(
    (row: Row<WarehouseProductItem>) => {
      row.toggleExpanded(!row.getIsExpanded());
    },
    [],
  );

  const getProductCodeById = useCallback(
    (productId: number): string => {
      const product = products.find((item) => item.id === productId);
      return product?.code || "-";
    },
    [products],
  );

  const pendingApprovalKeys = useMemo(
    () =>
      new Set(
        pendingApprovals.map(
          (approval) => `${approval.warehouseId}:${approval.productId}`,
        ),
      ),
    [pendingApprovals],
  );
  const isPendingPriceApproval = useCallback(
    (item: WarehouseProductItem) =>
      pendingApprovalKeys.has(`${item.warehouseId}:${item.productId}`),
    [pendingApprovalKeys],
  );
  const isPriceApprovalStatusAvailable =
    !isAdministrator ||
    (pendingApprovalsLoaded &&
      !pendingApprovalsLoading &&
      pendingApprovalsError === null);

  const filteredWarehouseProducts = useMemo(
    () =>
      warehouseProducts.filter((item) => {
        if (!isAdministrator || approvalFilter === "all") return true;
        if (!isPriceApprovalStatusAvailable) return false;
        const isPending = isPendingPriceApproval(item);
        return approvalFilter === "pending" ? isPending : !isPending;
      }),
    [
      approvalFilter,
      isAdministrator,
      isPriceApprovalStatusAvailable,
      isPendingPriceApproval,
      warehouseProducts,
    ],
  );

  const refreshPendingApprovals = useCallback(() => {
    setPendingApprovalsLoaded(false);
    setPendingApprovalsLoading(true);
    setPendingApprovalsRefreshKey((current) => current + 1);
    if (selectedWarehouseId) {
      dispatch(
        fetchWarehouseProducts({
          warehouseId: selectedWarehouseId,
          cashRegisterId,
        }),
      );
    }
  }, [cashRegisterId, dispatch, selectedWarehouseId]);

  const getPriceActionContext = useCallback(
    (item: WarehouseProductItem) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      return {
        item,
        product: {
          id: item.productId,
          name: product?.name || product?.code || `#${item.productId}`,
          code: product?.code || "",
        },
        warehouseId: item.warehouseId,
        warehouseName:
          availableWarehouses.find((warehouse) => warehouse.id === item.warehouseId)?.code ??
          `#${item.warehouseId}`,
      };
    },
    [availableWarehouses, products],
  );

  const handleOpenSalePrice = useCallback((item: WarehouseProductItem) => {
    if (!canManageSalePrices) return;
    const context = getPriceActionContext(item);
    if (context) setSalePriceContext(context);
  }, [canManageSalePrices, getPriceActionContext]);

  const handleOpenPriceHistory = useCallback((item: WarehouseProductItem) => {
    if (!canManageSalePrices) return;
    const context = getPriceActionContext(item);
    if (context) setHistoryContext(context);
  }, [canManageSalePrices, getPriceActionContext]);

  const columns = useMemo(
    () =>
      getWarehouseProductColumns({
        onProductClick: handleProductClick,
        getProductCode: getProductCodeById,
        t,
        onChangeSalePrice:
          canManageSalePrices && !isLoadingProducts ? handleOpenSalePrice : undefined,
        onShowPriceHistory:
          canManageSalePrices && !isLoadingProducts ? handleOpenPriceHistory : undefined,
        isPriceApprovalPending: isPendingPriceApproval,
        isPriceApprovalStatusAvailable,
        showPriceApprovalStatus: isAdministrator,
      }),
    [
      canManageSalePrices,
      isAdministrator,
      isLoadingProducts,
      handleOpenPriceHistory,
      handleOpenSalePrice,
      handleProductClick,
      getProductCodeById,
      isPendingPriceApproval,
      isPriceApprovalStatusAvailable,
      t,
    ],
  );

  const getSkuValue = (product: Product | undefined): string => {
    if (!product) return "-";
    return product.sku || "-";
  };

  const getBrandValue = (product: Product | undefined): string => {
    if (!product) return "-";
    return product.brandName || product.brand?.code || "-";
  };

  const getCategoryValue = (product: Product | undefined): string => {
    if (!product) return "-";
    return product.categoryName || product.category?.code || "-";
  };

  const getUnitTypeValue = (product: Product | undefined): string => {
    if (!product) return "-";
    return product.unitTypeName || product.unitType?.code || "-";
  };

  const getBoxSizeValue = (product: Product | undefined): string => {
    if (!product) return "-";
    return product.boxSizeName || product.boxSize?.code || "-";
  };

  const renderProductDetails = useCallback(
    ({ row }: { row: Row<WarehouseProductItem> }) => {
      const product = products.find((item) => item.id === row.original.productId);

      if (!product) {
        return <div className={styles.detailsEmpty}>{t("common.noData")}</div>;
      }

      return (
        <div className={styles.detailsGrid}>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>ID</span>
            <span className={styles.detailsValue}>#{product.id}</span>
          </div>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>{t("products.columns.sku")}</span>
            <span className={styles.detailsValue}>{getSkuValue(product)}</span>
          </div>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>{t("products.columns.brand")}</span>
            <span className={styles.detailsValue}>{getBrandValue(product)}</span>
          </div>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>
              {t("products.columns.category")}
            </span>
            <span className={styles.detailsValue}>{getCategoryValue(product)}</span>
          </div>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>
              {t("products.columns.unitType")}
            </span>
            <span className={styles.detailsValue}>{getUnitTypeValue(product)}</span>
          </div>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>{t("products.columns.boxSize")}</span>
            <span className={styles.detailsValue}>{getBoxSizeValue(product)}</span>
          </div>
          <div className={styles.detailsRow}>
            <span className={styles.detailsLabel}>
              {t("products.columns.vehicleDependent")}
            </span>
            <span className={styles.detailsValue}>
              {product.vehicleDependent ? t("common.yes") : t("common.no")}
            </span>
          </div>
        </div>
      );
    },
    [products, t],
  );

  const renderContent = () => {
    if (!canManageSalePrices) {
      return (
        <div className={styles.emptyState} role="alert">
          {t("warehouses.products.permissionDenied")}
        </div>
      );
    }

    if (!selectedWarehouseId) {
      if (isWarehouseUser && user?.warehouseId == null) {
        return (
          <div className={styles.emptyState} role="alert">
            {t("warehouses.products.warehouseNotAssigned")}
          </div>
        );
      }
      return (
        <div className={styles.emptyState}>
          {t("warehouses.form.selectWarehouse")}
        </div>
      );
    }

    if (showTableSkeleton || (isAdministrator && pendingApprovalsLoading)) {
      return (
        <div className={styles.tableSkeleton} aria-busy="true" aria-live="polite">
          <div className={styles.tableSkeletonHeader}>
            <div className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
            <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
          </div>
          <div className={styles.tableSkeletonRows}>
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className={styles.tableSkeletonRow}>
                <div className={`${styles.skeletonLine} ${styles.skeletonLineMedium}`} />
                <div className={`${styles.skeletonLine} ${styles.skeletonLineMedium}`} />
                <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (warehouseProducts.length === 0) {
      return (
        <div className={styles.emptyState}>
          {t("warehouses.products.emptyState")}
        </div>
      );
    }

    if (filteredWarehouseProducts.length === 0) {
      return (
        <div className={styles.emptyState}>
          {t("warehouses.products.priceApproval.filterEmpty")}
        </div>
      );
    }

    return (
      <DataTable
        data={filteredWarehouseProducts}
        columns={columns}
        pageSize={10}
        freezeHeader
        renderSubComponent={renderProductDetails}
        getRowClassName={(item) =>
          isAdministrator &&
          isPriceApprovalStatusAvailable &&
          isPendingPriceApproval(item)
            ? styles.pendingApprovalRow
            : ""
        }
      />
    );
  };

  return (
    <div className={styles.wrapper}>
      {isAdministrator && (
        <div className={tabsStyles.tabNavigation}>
          <TabGroup
            role="tablist"
            aria-label={t("warehouses.products.tabs.label")}
          >
            <Tab
              variant="segmented"
              text={t("warehouses.products.tabs.inventory")}
              active={activeView === "inventory"}
              id="warehouse-inventory-tab"
              aria-controls="warehouse-inventory-panel"
              onClick={() => setActiveView("inventory")}
            />
            <Tab
              variant="segmented"
              text={`${t("warehouses.products.tabs.priceApprovals")} ${
                pendingApprovalsError ? "!" : pendingApprovals.length
              }`}
              active={activeView === "approvals"}
              id="warehouse-price-approvals-tab"
              aria-controls="warehouse-price-approvals-panel"
              onClick={() => setActiveView("approvals")}
            />
          </TabGroup>
        </div>
      )}

      {(!isAdministrator || activeView === "inventory") && (
        <section
          id="warehouse-inventory-panel"
          role={isAdministrator ? "tabpanel" : undefined}
          aria-labelledby={isAdministrator ? "warehouse-inventory-tab" : undefined}
        >
          <div className={styles.header}>
            <WarehousePageSelect
              label={t("warehouses.form.warehouse")}
              placeholder={t("warehouses.form.selectWarehouse")}
              value={selectedWarehouseId?.toString() || ""}
              onChange={handleWarehouseChange}
              disabled={
                isLoadingWarehouses ||
                isWarehouseUser ||
                !isAdministrator ||
                salePriceContext !== null ||
                historyContext !== null
              }
              options={availableWarehouses.map((warehouse) => ({
                value: String(warehouse.id),
                label: warehouse.code,
              }))}
            />
          </div>

          {isAdministrator && (
            <>
              {pendingApprovalsError && (
                <div className={styles.pendingStatusNotice} role="alert">
                  <span>
                    {t("warehouses.products.priceApproval.loadErrorNotice", {
                      error: pendingApprovalsError,
                    })}
                  </span>
                  <Button
                    type="button"
                    size="small"
                    variant="secondary"
                    onClick={refreshPendingApprovals}
                  >
                    {t("warehouses.products.priceApproval.retry")}
                  </Button>
                </div>
              )}
              <div className={styles.approvalFilterBar}>
                <label className={styles.approvalFilterLabel}>
                  <span>{t("warehouses.products.priceApproval.filterLabel")}</span>
                  <Select
                    value={approvalFilter}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === "all" || value === "pending" || value === "ready") {
                        setApprovalFilter(value);
                      }
                    }}
                    disabled={pendingApprovalsLoading || pendingApprovalsError !== null}
                  >
                    <option value="all">{t("warehouses.products.priceApproval.filterAll")}</option>
                    <option value="pending">{t("warehouses.products.priceApproval.filterPending")}</option>
                    <option value="ready">{t("warehouses.products.priceApproval.filterReady")}</option>
                  </Select>
                </label>
              </div>
            </>
          )}

          <div className={styles.tableSection}>{renderContent()}</div>
        </section>
      )}

      {isAdministrator && activeView === "approvals" && (
        <section
          id="warehouse-price-approvals-panel"
          role="tabpanel"
          aria-labelledby="warehouse-price-approvals-tab"
        >
          <PendingPriceApprovals
            approvals={pendingApprovals}
            warehouses={availableWarehouses}
            products={products}
            isLoading={pendingApprovalsLoading}
            error={pendingApprovalsError}
            onRefresh={refreshPendingApprovals}
          />
        </section>
      )}
      {salePriceContext && (
        <SalePriceDialog
          {...salePriceContext}
          onClose={() => setSalePriceContext(null)}
          onSaved={(salePrice) => {
            dispatch(updateWarehouseProductSalePrice({
              warehouseId: salePriceContext.warehouseId,
              productId: salePriceContext.item.productId,
              salePrice,
            }));
          }}
        />
      )}
      {historyContext && (
        <SalePriceHistoryDialog
          {...historyContext}
          onClose={() => setHistoryContext(null)}
        />
      )}
    </div>
  );
};


