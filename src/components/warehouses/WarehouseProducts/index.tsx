import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Row } from "@tanstack/react-table";
import { useMinimumLoadingDuration } from "@/hooks/useMinimumLoadingDuration";

// ui-kit
import {
  Button,
  DataTable,
  Select,
  Tab,
  TabGroup,
  TextField,
} from "@/ui-kit";

// store
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchWarehouses } from "@/store/slices/warehousesSlice";
import {
  fetchWarehouseProducts,
  updateWarehouseProductSalePrice,
} from "@/store/slices/warehouses/productsSlice";
import { fetchProducts } from "@/store/slices/productsSlice";

// types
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
import { buildCategoryFilterData } from "./categoryFilter";
import { CategoryTreeFilter } from "../CategoryTreeFilter";
import { WarehouseProductDetails } from "../WarehouseProductDetails";
import { useWarehouseCategoryTree } from "../useWarehouseCategoryTree";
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
  const [productNameFilter, setProductNameFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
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
  const {
    categories: categoryTree,
    isLoading: categoryTreeLoading,
    error: categoryTreeError,
    retry: retryCategoryTree,
  } = useWarehouseCategoryTree(canManageSalePrices, cashRegisterId);
  const productsById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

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

  const handleProductDetailsToggle = useCallback(
    (row: Row<WarehouseProductItem>) => {
      row.toggleExpanded(!row.getIsExpanded());
    },
    [],
  );

  const getProductCodeById = useCallback(
    (productId: number): string => {
      const product = productsById.get(productId);
      return product?.code || "-";
    },
    [productsById],
  );
  const getProductNameById = useCallback(
    (productId: number): string => {
      const product = productsById.get(productId);
      return product?.name || product?.code || "-";
    },
    [productsById],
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

  const {
    categories: categoryFilterTree,
    options: categoryFilterOptions,
    descendantIdsByCategoryId: categoryDescendantIdsByCategoryId,
  } = useMemo(
    () =>
      buildCategoryFilterData(
        categoryTree,
        warehouseProducts,
        productsById,
      ),
    [categoryTree, productsById, warehouseProducts],
  );

  const filteredWarehouseProducts = useMemo(
    () => {
      const nameQuery = productNameFilter.trim().toLocaleLowerCase();
      return warehouseProducts.filter((item) => {
        const product = productsById.get(item.productId);
        const searchableProductName = `${product?.name ?? ""} ${product?.code ?? ""}`
          .toLocaleLowerCase();
        const matchesName =
          !nameQuery || searchableProductName.includes(nameQuery);
        const matchesCategory =
          categoryFilter === null ||
          (product != null &&
            categoryDescendantIdsByCategoryId
              .get(categoryFilter)
              ?.has(product.categoryId) === true);
        const matchesApproval =
          !isAdministrator ||
          approvalFilter === "all" ||
          (isPriceApprovalStatusAvailable &&
            (approvalFilter === "pending"
              ? isPendingPriceApproval(item)
              : !isPendingPriceApproval(item)));
        return matchesName && matchesCategory && matchesApproval;
      });
    },
    [
      approvalFilter,
      categoryFilter,
      categoryDescendantIdsByCategoryId,
      isAdministrator,
      isPriceApprovalStatusAvailable,
      isPendingPriceApproval,
      productNameFilter,
      productsById,
      warehouseProducts,
    ],
  );
  const hasActiveInventoryFilters =
    productNameFilter.trim() !== "" ||
    categoryFilter !== null ||
    (isAdministrator && approvalFilter !== "all");

  const clearInventoryFilters = () => {
    setProductNameFilter("");
    setCategoryFilter(null);
    setApprovalFilter("all");
  };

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
        onToggleDetails: handleProductDetailsToggle,
        getProductName: getProductNameById,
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
      handleProductDetailsToggle,
      getProductNameById,
      getProductCodeById,
      isPendingPriceApproval,
      isPriceApprovalStatusAvailable,
      t,
    ],
  );

  const renderProductDetails = useCallback(
    ({ row }: { row: Row<WarehouseProductItem> }) => {
      const product = productsById.get(row.original.productId);
      const categoryPath = categoryFilterOptions.find(
        (category) => category.id === product?.categoryId,
      )?.label;
      return (
        <WarehouseProductDetails
          product={product}
          categoryPath={categoryPath}
        />
      );
    },
    [categoryFilterOptions, productsById],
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
        <div className={styles.filterEmptyState}>
          <p>{t("warehouses.products.filters.noResults")}</p>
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

          {isAdministrator && pendingApprovalsError && (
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
          <div className={styles.inventoryFilters}>
            <TextField
              label={t("warehouses.products.filters.nameLabel")}
              placeholder={t("warehouses.products.filters.namePlaceholder")}
              value={productNameFilter}
              onChange={(event) => setProductNameFilter(event.target.value)}
              disabled={isLoadingProducts}
            />
            <CategoryTreeFilter
              categories={categoryFilterTree}
              selectedCategoryId={categoryFilter}
              onChange={setCategoryFilter}
              label={t("warehouses.products.filters.categoryLabel")}
              disabled={
                isLoadingProducts || categoryTreeLoading || categoryTreeError !== null
              }
            />
            {isAdministrator && (
              <Select
                label={t("warehouses.products.priceApproval.filterLabel")}
                value={approvalFilter}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "all" || value === "pending" || value === "ready") {
                    setApprovalFilter(value);
                  }
                }}
                disabled={pendingApprovalsLoading || pendingApprovalsError !== null}
              >
                <option value="all">
                  {t("warehouses.products.priceApproval.filterAll")}
                </option>
                <option value="pending">
                  {t("warehouses.products.priceApproval.filterPending")}
                </option>
                <option value="ready">
                  {t("warehouses.products.priceApproval.filterReady")}
                </option>
              </Select>
            )}
            {hasActiveInventoryFilters && (
              <Button
                type="button"
                variant="secondary"
                className={styles.clearFiltersButton}
                onClick={clearInventoryFilters}
              >
                {t("warehouses.products.filters.clear")}
              </Button>
            )}
          </div>
          {categoryTreeLoading && (
            <p className={styles.categoryTreeLoading} role="status">
              {t("warehouses.products.filters.categoryLoading")}
            </p>
          )}
          {categoryTreeError && (
            <div className={styles.categoryTreeErrorNotice} role="alert">
              <span>
                {t("warehouses.products.filters.categoryLoadError", {
                  error: categoryTreeError,
                })}
              </span>
              <Button
                type="button"
                size="small"
                variant="secondary"
                onClick={retryCategoryTree}
              >
                {t("warehouses.products.priceApproval.retry")}
              </Button>
            </div>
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


