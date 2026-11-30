import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { useMinimumLoadingDuration } from "@/hooks/useMinimumLoadingDuration";
import type { Row } from "@tanstack/react-table";

// ui-kit
import { DataTable, Button, Select, TextField } from "@/ui-kit";
import { Store } from "lucide-react";

// store
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchWarehouses } from "@/store/slices/warehousesSlice";
import { transferProduct } from "@/store/slices/warehousesSlice";
import { fetchShops } from "@/store/slices/shopsSlice";
import { fetchWarehouseProducts } from "@/store/slices/warehouses/productsSlice";
import { fetchProducts } from "@/store/slices/productsSlice";
import { warehouseReceivingService } from "@/services/warehouseReceiving";
import { CategoryTreeFilter } from "../CategoryTreeFilter";
import { WarehouseProductDetails } from "../WarehouseProductDetails";
import { WarehouseTransferAnimation } from "../WarehouseTransferAnimation";
import { useWarehouseCategoryTree } from "../useWarehouseCategoryTree";
import { buildCategoryFilterData } from "../WarehouseProducts/categoryFilter";

// types
import type { WarehouseProductItem } from "@/types/warehouses/warehouseProduct";
import type { WarehousePriceProposal } from "@/types/warehouseReceiving";

// utils
import { getCashRegisterId, getApiErrorMessage } from "@/utils";

// columns
import { getTransferToShopColumns } from "./columns";
import { WarehousePageSelect } from "../WarehousePageSelect";

// styles
import styles from "./TransferToShop.module.css";

export const TransferToShop = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const { warehouses, isLoading: isLoadingWarehouses } = useAppSelector(
    (state) => state.warehouses,
  );
  const { shops, isLoading: isLoadingShops } = useAppSelector(
    (state) => state.shops,
  );
  const { items: warehouseProducts, isLoading: isLoadingProducts } =
    useAppSelector((state) => state.warehouseProducts);
  const showTableSkeleton = useMinimumLoadingDuration(isLoadingProducts);
  const { products } = useAppSelector((state) => state.products);
  const user = useAppSelector((state) => state.auth.user);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(
    null,
  );
  const [selectedShopId, setSelectedShopId] = useState<number | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<Set<number>>(
    new Set(),
  );
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [isTransferring, setIsTransferring] = useState(false);
  const [productNameFilter, setProductNameFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [approvalFilter, setApprovalFilter] =
    useState<"all" | "pending" | "ready">("all");
  const [transferAnimation, setTransferAnimation] = useState<{
    cargoText: string;
    description: string;
    destinationLabel: string;
  } | null>(null);
  const [pendingApprovals, setPendingApprovals] =
    useState<WarehousePriceProposal[]>([]);
  const [pendingApprovalsLoaded, setPendingApprovalsLoaded] = useState(false);
  const [pendingApprovalsLoading, setPendingApprovalsLoading] = useState(true);
  const [pendingApprovalsError, setPendingApprovalsError] = useState<string | null>(null);
  const [pendingApprovalsRefreshKey, setPendingApprovalsRefreshKey] = useState(0);

  const focusedInputRef = useRef<{
    productId: number;
  } | null>(null);
  const transferAnimationTimerRef = useRef<number | null>(null);

  const cashRegisterId = useMemo(() => getCashRegisterId(), []);
  const userRole = user?.role?.toLowerCase() ?? "";
  const userType = user?.userType?.toLowerCase() ?? "";
  const isAdministrator =
    userRole === "admin" ||
    userRole === "superadmin" ||
    userType === "admin" ||
    userType === "superadmin";
  const {
    categories: categoryTree,
    isLoading: categoryTreeLoading,
    error: categoryTreeError,
    retry: retryCategoryTree,
  } = useWarehouseCategoryTree(true, cashRegisterId);
  const productsById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  useEffect(
    () => () => {
      if (transferAnimationTimerRef.current !== null) {
        window.clearTimeout(transferAnimationTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    dispatch(fetchWarehouses());
    dispatch(fetchShops());
    dispatch(fetchProducts());
  }, [dispatch]);

  useEffect(() => {
    if (warehouses.length > 0 && selectedWarehouseId === null) {
      setSelectedWarehouseId(warehouses[0].id);
    }
  }, [warehouses, selectedWarehouseId]);

  useEffect(() => {
    if (selectedWarehouseId) {
      dispatch(
        fetchWarehouseProducts({
          warehouseId: selectedWarehouseId,
          cashRegisterId,
        }),
      );
      // Reset selections when warehouse changes
      setSelectedProducts(new Set());
      setQuantities({});
    }
  }, [dispatch, selectedWarehouseId, cashRegisterId]);

  useEffect(() => {
    if (!isAdministrator || selectedWarehouseId == null) {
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
      .getPendingPriceApprovals(selectedWarehouseId)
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
  }, [isAdministrator, pendingApprovalsRefreshKey, selectedWarehouseId, t]);

  const pendingProductIds = useMemo(
    () => new Set(pendingApprovals.map((approval) => approval.productId)),
    [pendingApprovals],
  );
  const pendingApprovalStatusAvailable =
    !isAdministrator ||
    (pendingApprovalsLoaded &&
      !pendingApprovalsLoading &&
      pendingApprovalsError === null);
  const {
    categories: categoryFilterTree,
    options: categoryFilterOptions,
    descendantIdsByCategoryId,
  } = useMemo(
    () =>
      buildCategoryFilterData(
        categoryTree,
        warehouseProducts,
        productsById,
      ),
    [categoryTree, productsById, warehouseProducts],
  );
  const filteredWarehouseProducts = useMemo(() => {
    const nameQuery = productNameFilter.trim().toLocaleLowerCase();
    return warehouseProducts.filter((item) => {
      const product = productsById.get(item.productId);
      const searchableProduct = `${product?.name ?? ""} ${product?.code ?? ""}`
        .toLocaleLowerCase();
      const matchesName = !nameQuery || searchableProduct.includes(nameQuery);
      const matchesCategory =
        categoryFilter === null ||
        (product != null &&
          descendantIdsByCategoryId
            .get(categoryFilter)
            ?.has(product.categoryId) === true);
      const matchesApproval =
        !isAdministrator ||
        approvalFilter === "all" ||
        (pendingApprovalStatusAvailable &&
          (approvalFilter === "pending"
            ? pendingProductIds.has(item.productId)
            : !pendingProductIds.has(item.productId)));
      return matchesName && matchesCategory && matchesApproval;
    });
  }, [
    approvalFilter,
    categoryFilter,
    descendantIdsByCategoryId,
    isAdministrator,
    pendingApprovalStatusAvailable,
    pendingProductIds,
    productNameFilter,
    productsById,
    warehouseProducts,
  ]);
  const hasActiveFilters =
    productNameFilter.trim() !== "" ||
    categoryFilter !== null ||
    (isAdministrator && approvalFilter !== "all");

  const clearFilters = useCallback(() => {
    setProductNameFilter("");
    setCategoryFilter(null);
    setApprovalFilter("all");
  }, []);

  const handleWarehouseChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const warehouseId = Number(e.target.value);
      setSelectedWarehouseId(warehouseId || null);
      setSelectedProducts(new Set());
      setQuantities({});
    },
    [],
  );

  const handleShopChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const shopId = Number(e.target.value);
      setSelectedShopId(shopId || null);
    },
    [],
  );

  const handleToggleSelect = useCallback(
    (productId: number) => {
      setSelectedProducts((prev) => {
        const newSet = new Set(prev);

        if (newSet.has(productId)) {
          newSet.delete(productId);
        } else {
          newSet.add(productId);
          // Set default quantity to 1 if not already set, but allow user to edit it
          if (!quantities[productId]) {
            setQuantities((prevQuantities) => ({
              ...prevQuantities,
              [productId]: "1",
            }));
          }
        }
        return newSet;
      });
    },
    [quantities],
  );

  const handleQuantityChange = useCallback(
    (productId: number, quantity: string) => {
      setQuantities((prev) => ({
        ...prev,
        [productId]: quantity,
      }));
    },
    [],
  );

  const handleProductDetailsToggle = useCallback((row: Row<WarehouseProductItem>) => {
    row.toggleExpanded(!row.getIsExpanded());
  }, []);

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

  const handleTransfer = useCallback(async () => {
    if (isAdministrator && !pendingApprovalStatusAvailable) {
      toast.error(
        pendingApprovalsError ??
          t("warehouses.products.priceApproval.loadError"),
      );
      return;
    }

    if (
      !selectedWarehouseId ||
      !selectedShopId ||
      selectedProducts.size === 0
    ) {
      toast.error(t("warehouses.transfer.validationError"));
      return;
    }

    const productsToTransfer: Array<{
      productId: number;
      transferQuantity: number;
    }> = [];

    for (const productId of selectedProducts) {
      const product = warehouseProducts.find((p) => p.id === productId);
      if (!product) {
        continue;
      }
      if (pendingProductIds.has(product.productId)) {
        toast.error(
          t("warehouses.products.priceApproval.changeBlocked", {
            product: getProductCodeById(product.productId),
          }),
        );
        return;
      }

      const quantityStr = quantities[productId] || "1";
      const numQuantity = Number(quantityStr);

      if (!quantityStr || numQuantity <= 0 || numQuantity > product.quantity) {
        toast.error(
          t("warehouses.transfer.invalidQuantity", {
            defaultValue: `Invalid quantity for product #${product.productId}. Maximum available: ${product.quantity}`,
            productId: product.productId,
            max: product.quantity,
          }),
        );
        return;
      }

      productsToTransfer.push({
        productId,
        transferQuantity: numQuantity,
      });
    }

    if (productsToTransfer.length === 0) {
      toast.error(t("warehouses.transfer.noValidProducts"));
      return;
    }

    setIsTransferring(true);

    try {
      const transferPromises = productsToTransfer.map(
        ({ productId, transferQuantity }) => {
          const product = warehouseProducts.find((p) => p.id === productId);

          if (!product) {
            return Promise.reject(new Error("Product not found"));
          }

          return dispatch(
            transferProduct({
              warehouseId: selectedWarehouseId,
              shopId: selectedShopId,
              productId: product.productId,
              quantity: transferQuantity,
              cashRegisterId,
            }),
          ).unwrap();
        },
      );

      await Promise.all(transferPromises);

      const totalQuantity = productsToTransfer.reduce(
        (total, product) => total + product.transferQuantity,
        0,
      );
      setTransferAnimation({
        cargoText: t("warehouses.transfer.animationCargo", {
          quantity: totalQuantity,
        }),
        description: t("warehouses.transfer.animationDescription", {
          count: productsToTransfer.length,
          quantity: totalQuantity,
        }),
        destinationLabel:
          shops.find((shop) => shop.id === selectedShopId)?.code ??
          `#${selectedShopId}`,
      });
      if (transferAnimationTimerRef.current !== null) {
        window.clearTimeout(transferAnimationTimerRef.current);
      }
      transferAnimationTimerRef.current = window.setTimeout(() => {
        setTransferAnimation(null);
        transferAnimationTimerRef.current = null;
      }, 3500);

      toast.success(t("warehouses.transfer.success"));

      setSelectedProducts(new Set());
      setQuantities({});

      if (selectedWarehouseId) {
        dispatch(
          fetchWarehouseProducts({
            warehouseId: selectedWarehouseId,
            cashRegisterId,
          }),
        );
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, t("warehouses.transfer.error")));
    } finally {
      setIsTransferring(false);
    }
  }, [
    selectedWarehouseId,
    selectedShopId,
    selectedProducts,
    quantities,
    warehouseProducts,
    pendingProductIds,
    getProductCodeById,
    isAdministrator,
    pendingApprovalStatusAvailable,
    pendingApprovalsError,
    shops,
    cashRegisterId,
    dispatch,
    t,
  ]);

  const columns = useMemo(
    () =>
      getTransferToShopColumns({
        selectedProducts,
        quantities,
        onToggleSelect: handleToggleSelect,
        onQuantityChange: handleQuantityChange,
        maxQuantity: (productId: number) => {
          const product = warehouseProducts.find((p) => p.id === productId);
          return product?.quantity || 0;
        },
        onToggleDetails: handleProductDetailsToggle,
        getProductName: getProductNameById,
        getProductCode: getProductCodeById,
        pendingProductIds,
        showPriceApprovalStatus: isAdministrator,
        focusedInputRef,
      }),
    [
      selectedProducts,
      quantities,
      handleToggleSelect,
      handleQuantityChange,
      handleProductDetailsToggle,
      getProductNameById,
      getProductCodeById,
      pendingProductIds,
      isAdministrator,
      warehouseProducts,
    ],
  );

  const renderContent = () => {
    if (!selectedWarehouseId) {
      return (
        <div className={styles.emptyState}>
          {t("warehouses.form.selectWarehouse")}
        </div>
      );
    }

    if (
      showTableSkeleton ||
      (isAdministrator && pendingApprovalsLoading)
    ) {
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

    if (isAdministrator && pendingApprovalsError) {
      return (
        <div className={styles.emptyState} role="alert">
          <p>
            {t("warehouses.products.priceApproval.loadErrorNotice", {
              error: pendingApprovalsError,
            })}
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setPendingApprovalsRefreshKey((current) => current + 1);
              setPendingApprovalsLoading(true);
            }}
          >
            {t("warehouses.products.priceApproval.retry")}
          </Button>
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
          isAdministrator && pendingProductIds.has(item.productId)
            ? styles.pendingTransferRow
            : ""
        }
      />
    );
  };

  const canTransfer =
    selectedWarehouseId &&
    selectedShopId &&
    selectedProducts.size > 0 &&
    !isTransferring &&
    pendingApprovalStatusAvailable &&
    !Array.from(selectedProducts).some((itemId) =>
      pendingProductIds.has(
        warehouseProducts.find((product) => product.id === itemId)?.productId ?? -1,
      ),
    );

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div className={styles.selectors}>
          <WarehousePageSelect
            label={t("warehouses.form.warehouse")}
            placeholder={t("warehouses.form.selectWarehouse")}
            value={selectedWarehouseId?.toString() || ""}
            onChange={handleWarehouseChange}
            disabled={isLoadingWarehouses}
            options={warehouses.map((warehouse) => ({
              value: String(warehouse.id),
              label: warehouse.code,
            }))}
          />
          <WarehousePageSelect
            label={t("warehouses.transfer.shop")}
            placeholder={t("warehouses.transfer.selectShop")}
            value={selectedShopId?.toString() || ""}
            onChange={handleShopChange}
            disabled={isLoadingShops}
            icon={<Store size={16} aria-hidden="true" />}
            options={shops.map((shop) => ({
              value: String(shop.id),
              label: shop.code,
            }))}
          />
        </div>
      </div>

      <div className={styles.transferFilters}>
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
        {hasActiveFilters && (
          <Button
            type="button"
            variant="secondary"
            className={styles.clearFiltersButton}
            onClick={clearFilters}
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

      <div className={styles.transferSection}>
        {selectedProducts.size > 0 && (
          <span className={styles.selectedCount}>
            {t("warehouses.transfer.selectedCount", {
              count: selectedProducts.size,
            })}
          </span>
        )}
        <Button
          variant="primary"
          size="medium"
          onClick={handleTransfer}
          disabled={!canTransfer}
        >
          {isTransferring
            ? t("warehouses.transfer.transferring")
            : t("warehouses.transfer.transfer")}
        </Button>
      </div>
      {transferAnimation && (
        <WarehouseTransferAnimation
          title={t("warehouses.transfer.animationTitle")}
          description={transferAnimation.description}
          cargoText={transferAnimation.cargoText}
          destinationLabel={transferAnimation.destinationLabel}
          destinationType="shop"
        />
      )}
    </div>
  );
};
