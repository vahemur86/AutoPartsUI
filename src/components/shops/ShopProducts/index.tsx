import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef, Row } from "@tanstack/react-table";
import { ArrowLeftRight, Boxes, CircleDollarSign, PackageCheck, PackageSearch, Search, Store, ClipboardCheck, Ban, PackageMinus, RotateCcw } from "lucide-react";
import { useMinimumLoadingDuration } from "@/hooks/useMinimumLoadingDuration";
import { useEffectivePermissions } from "@/permissions/effectivePermissionsContext";
import {
  isPermissionManagedAdminRole,
  SHOP_PAGE_PERMISSION_KEYS,
} from "@/constants/locationPermissions";

// ui-kit
import { Button, ConfirmationModal, DataTable, Select, Tab, TabGroup, TextField } from "@/ui-kit";
import { ProductImage } from "@/components/products/ProductImage";
import { CategoryTreeFilter } from "@/components/warehouses/CategoryTreeFilter";
import { WarehouseProductDetails } from "@/components/warehouses/WarehouseProductDetails";
import { useWarehouseCategoryTree } from "@/components/warehouses/useWarehouseCategoryTree";
import {
  buildCategoryFilterData,
  type CategoryFilterProduct,
} from "@/components/warehouses/WarehouseProducts/categoryFilter";
import { getProducts } from "@/services/products";
import type { Product } from "@/types/products";

// store
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchShops } from "@/store/slices/shopsSlice";
import { fetchShopProducts, resetShopProductsState } from "@/store/slices/shops/productsSlice";
import { fetchWarehouses } from "@/store/slices/warehousesSlice";

// utils
import { getCashRegisterId } from "@/utils";
import {
  getReturnableStock,
  returnShopProductToOrigin,
} from "@/services/warehouses/shopProductReturn";
import {
  confirmProductReturnItemLoss,
  getPendingProductReturnInspections,
  inspectProductReturnItem,
} from "@/services/productReturns";
import type { PendingProductReturnInspection } from "@/types/productReturns";
import type {
  ReturnableStockItem,
  ReturnToOriginRequest,
} from "@/types/warehouses/shopProductReturn";

// columns
import { getShopProductColumns } from "./columns";

// styles
import styles from "./ShopProducts.module.css";

interface ReturnableStockRow extends ReturnableStockItem {
  product: Product | null;
}

type ShopProductsTab = "inventory" | "originReturn" | "inspection";

const getHttpStatus = (error: unknown): number | undefined => {
  if (!error || typeof error !== "object" || !("response" in error)) {
    return undefined;
  }
  const status = (error as { response?: { status?: unknown } }).response?.status;
  return typeof status === "number" ? status : undefined;
};

const getOriginReturnErrorKey = (error: unknown): string => {
  const status = getHttpStatus(error);
  if (status === 404) return "shops.products.originReturn.errors.notFound";
  if (status === 403) return "shops.products.originReturn.errors.forbidden";
  if (status === 400 || status === 409 || status === 422) {
    return "shops.products.originReturn.errors.validation";
  }
  if (status === undefined) return "shops.products.originReturn.errors.network";
  return "shops.products.originReturn.errors.failed";
};

export const ShopProducts = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();

  const { shops, isLoading: isLoadingShops } = useAppSelector(
    (state) => state.shops,
  );
  const currentRole = useAppSelector((state) => state.auth.user?.role);
  const { hasPermission } = useEffectivePermissions();
  const isAdminPermissionManaged = isPermissionManagedAdminRole(currentRole);
  const canReturnToOrigin = ["admin", "superadmin", "warehouse"].includes(
    currentRole?.toLocaleLowerCase() ?? "",
  );
  const canViewOriginReturn =
    canReturnToOrigin &&
    (!isAdminPermissionManaged ||
      hasPermission(SHOP_PAGE_PERMISSION_KEYS.originReturn));
  const { warehouses } = useAppSelector((state) => state.warehouses);
  const canInspectReturns = ["Admin", "SuperAdmin"].includes(currentRole ?? "");
  const canViewInspection =
    canInspectReturns &&
    (!isAdminPermissionManaged || hasPermission(SHOP_PAGE_PERMISSION_KEYS.inspection));
  const { items: shopProducts, isLoading: isLoadingProducts } = useAppSelector(
    (state) => state.shopProducts,
  );
  const showTableSkeleton = useMinimumLoadingDuration(
    isLoadingProducts && shopProducts.length === 0,
  );

  const [selectedShopId, setSelectedShopId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ShopProductsTab>("inventory");
  const [pendingReturns, setPendingReturns] = useState<PendingProductReturnInspection[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [pendingError, setPendingError] = useState("");
  const [actionItem, setActionItem] = useState<PendingProductReturnInspection | null>(null);
  const [actionKind, setActionKind] = useState<"saleable" | "nonSaleable" | "loss" | null>(null);
  const [lossNotes, setLossNotes] = useState("");

  const [productCatalog, setProductCatalog] = useState<Product[]>([]);
  const [productCatalogError, setProductCatalogError] = useState(false);
  const [returnableStock, setReturnableStock] = useState<ReturnableStockItem[]>([]);
  const [isLoadingReturnableStock, setIsLoadingReturnableStock] = useState(false);
  const [returnableStockError, setReturnableStockError] = useState<string | null>(null);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnProductId, setReturnProductId] = useState<number | null>(null);
  const [returnWarehouseId, setReturnWarehouseId] = useState<number | null>(null);
  const [returnQuantity, setReturnQuantity] = useState("1");
  const [returnActionError, setReturnActionError] = useState<string | null>(null);
  const [returnActionSucceeded, setReturnActionSucceeded] = useState(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [isRetryingUnknownReturn, setIsRetryingUnknownReturn] = useState(false);
  const [returnRefreshKey, setReturnRefreshKey] = useState(0);
  const returnSubmissionPayloadRef = useRef<ReturnToOriginRequest | null>(null);
  const returnSubmitInFlightRef = useRef(false);

  const cashRegisterId = useMemo(() => getCashRegisterId(), []);
  const {
    categories: categoryTree,
    isLoading: categoryTreeLoading,
    error: categoryTreeError,
    retry: retryCategoryTree,
  } = useWarehouseCategoryTree(true, cashRegisterId);

  useEffect(() => {
    if (!canReturnToOrigin) return;
    dispatch(fetchShops());
  }, [canReturnToOrigin, dispatch]);

  useEffect(() => {
    if (canReturnToOrigin && warehouses.length === 0) {
      dispatch(fetchWarehouses());
    }
  }, [canReturnToOrigin, dispatch, warehouses.length]);

  useEffect(() => {
    if (!canReturnToOrigin) return;
    let active = true;
    getProducts(cashRegisterId)
      .then((response: unknown) => {
        if (!active) return;
        if (!Array.isArray(response)) throw new Error("Invalid product catalog response");
        setProductCatalog(response as Product[]);
        setProductCatalogError(false);
      })
      .catch(() => {
        if (active) setProductCatalogError(true);
      });
    return () => {
      active = false;
    };
  }, [canReturnToOrigin, cashRegisterId]);

  useEffect(() => {
    if (shops.length > 0 && selectedShopId === null) {
      setSelectedShopId(shops[0].id);
    }
  }, [shops, selectedShopId]);

  useEffect(() => {
    if (canReturnToOrigin && selectedShopId) {
      dispatch(
        fetchShopProducts({
          shopId: selectedShopId,
          cashRegisterId,
        }),
      );
    }
  }, [canReturnToOrigin, dispatch, selectedShopId, cashRegisterId]);

  useEffect(() => {
    let active = true;
    if (!canViewOriginReturn || !selectedShopId) {
      setReturnableStock([]);
      setReturnableStockError(null);
      setIsLoadingReturnableStock(false);
      return () => {
        active = false;
      };
    }

    setIsLoadingReturnableStock(true);
    setReturnableStock([]);
    setReturnableStockError(null);
    getReturnableStock(selectedShopId, cashRegisterId)
      .then((items) => {
        if (active) setReturnableStock(items);
      })
      .catch((error: unknown) => {
        if (active) setReturnableStockError(getOriginReturnErrorKey(error));
      })
      .finally(() => {
        if (active) setIsLoadingReturnableStock(false);
      });
    return () => {
      active = false;
    };
  }, [canViewOriginReturn, cashRegisterId, returnRefreshKey, selectedShopId]);

  useEffect(() => {
    if (!selectedShopId || !canViewInspection) {
      setPendingReturns([]);
      return;
    }
    let active = true;
    setPendingLoading(true);
    setPendingError("");
    getPendingProductReturnInspections(selectedShopId, cashRegisterId)
      .then((items) => {
        if (active) setPendingReturns(items);
      })
      .catch((error: unknown) => {
        if (active) setPendingError(error instanceof Error ? error.message : t("productReturns.errors.loadPending"));
      })
      .finally(() => {
        if (active) setPendingLoading(false);
      });
    return () => { active = false; };
  }, [canViewInspection, cashRegisterId, selectedShopId, t]);

  const handleShopChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const shopId = Number(e.target.value);
      setSearchTerm("");
      setCategoryFilter(null);
      setReturnActionSucceeded(false);
      dispatch(resetShopProductsState());
      setSelectedShopId(shopId || null);
    },
    [dispatch],
  );

  const selectedShop = useMemo(
    () => shops.find((shop) => shop.id === selectedShopId) ?? null,
    [shops, selectedShopId],
  );

  const productById = useMemo(
    () => new Map(productCatalog.map((product) => [product.id, product])),
    [productCatalog],
  );

  const returnableRows = useMemo(() => {
    const rowsByProductAndWarehouse = new Map<string, ReturnableStockItem>();
    for (const item of returnableStock) {
      const availableQuantity = Number(item.availableQuantity);
      if (!Number.isFinite(availableQuantity) || availableQuantity <= 0) continue;

      const key = `${item.productId}:${item.warehouseId}`;
      const existing = rowsByProductAndWarehouse.get(key);
      if (existing) {
        existing.availableQuantity += availableQuantity;
      } else {
        rowsByProductAndWarehouse.set(key, { ...item, availableQuantity });
      }
    }

    return Array.from(rowsByProductAndWarehouse.values()).map((item) => ({
      ...item,
      product: productById.get(item.productId) ?? null,
    }));
  }, [productById, returnableStock]);

  const returnableProducts = useMemo(() => {
    const productsById = new Map<number, ReturnableStockRow>();
    returnableRows.forEach((item) => productsById.set(item.productId, item));
    return Array.from(productsById.values());
  }, [returnableRows]);

  const returnableWarehouses = useMemo(
    () =>
      returnableRows.filter((item) => item.productId === returnProductId),
    [returnProductId, returnableRows],
  );

  const selectedReturnableStock = useMemo(
    () =>
      returnableRows.find(
        (item) =>
          item.productId === returnProductId &&
          item.warehouseId === returnWarehouseId,
      ) ?? null,
    [returnProductId, returnWarehouseId, returnableRows],
  );

  const parsedReturnQuantity = Number(returnQuantity);
  const isReturnQuantityValid =
    Number.isInteger(parsedReturnQuantity) &&
    parsedReturnQuantity > 0 &&
    selectedReturnableStock !== null &&
    parsedReturnQuantity <= selectedReturnableStock.availableQuantity;

  const getWarehouseCode = useCallback(
    (warehouseId: number) =>
      warehouses.find((warehouse) => warehouse.id === warehouseId)?.code ??
      `#${warehouseId}`,
    [warehouses],
  );

  const openReturnModal = useCallback((stock?: ReturnableStockRow) => {
    setReturnActionError(null);
    setReturnActionSucceeded(false);
    setIsRetryingUnknownReturn(false);
    returnSubmissionPayloadRef.current = null;
    setReturnProductId(stock?.productId ?? null);
    setReturnWarehouseId(stock?.warehouseId ?? null);
    setReturnQuantity("1");
    setReturnModalOpen(true);
  }, []);

  const closeReturnModal = useCallback(() => {
    setReturnModalOpen(false);
    setReturnActionError(null);
    setIsRetryingUnknownReturn(false);
    returnSubmissionPayloadRef.current = null;
    setReturnProductId(null);
    setReturnWarehouseId(null);
    setReturnQuantity("1");
  }, []);

  const handleReturnProductChange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      const productId = Number(event.target.value);
      setReturnProductId(productId || null);
      setReturnWarehouseId(null);
      setReturnQuantity("1");
      setReturnActionError(null);
    },
    [],
  );

  const handleReturnWarehouseChange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      setReturnWarehouseId(Number(event.target.value) || null);
      setReturnQuantity("1");
      setReturnActionError(null);
    },
    [],
  );

  const submitOriginReturn = useCallback(async () => {
    if (
      returnSubmitInFlightRef.current ||
      !selectedShopId ||
      !returnProductId ||
      !returnWarehouseId ||
      !selectedReturnableStock ||
      !isReturnQuantityValid
    ) {
      return;
    }

    setReturnActionError(null);
    returnSubmitInFlightRef.current = true;
    setIsSubmittingReturn(true);
    const request =
      returnSubmissionPayloadRef.current ??
      ({
        operationId: crypto.randomUUID(),
        shopId: selectedShopId,
        warehouseId: returnWarehouseId,
        productId: returnProductId,
        quantity: parsedReturnQuantity,
      } satisfies ReturnToOriginRequest);
    returnSubmissionPayloadRef.current = request;

    try {
      await returnShopProductToOrigin(request, cashRegisterId);
      setReturnActionSucceeded(true);
      closeReturnModal();
      dispatch(fetchShopProducts({ shopId: selectedShopId, cashRegisterId }));
      setReturnRefreshKey((current) => current + 1);
    } catch (error: unknown) {
      const status = getHttpStatus(error);
      const outcomeUnknown = status === undefined || status >= 500;
      setIsRetryingUnknownReturn(outcomeUnknown);
      if (!outcomeUnknown) returnSubmissionPayloadRef.current = null;
      setReturnActionError(getOriginReturnErrorKey(error));
    } finally {
      returnSubmitInFlightRef.current = false;
      setIsSubmittingReturn(false);
    }
  }, [
    cashRegisterId,
    closeReturnModal,
    dispatch,
    isReturnQuantityValid,
    parsedReturnQuantity,
    returnProductId,
    returnWarehouseId,
    selectedReturnableStock,
    selectedShopId,
  ]);

  const returnableColumns = useMemo<ColumnDef<ReturnableStockRow, unknown>[]>(
    () => [
      {
        id: "product",
        header: t("shops.products.originReturn.product"),
        cell: ({ row }) => (
          <div className={styles.returnProductCell}>
            <ProductImage
              productId={row.original.productId}
              imageUrl={row.original.product?.imageUrl}
              alt={t("productImages.alt", {
                product: row.original.product?.code ?? row.original.productId,
              })}
            />
            <div>
              <strong>
                {row.original.product?.code ??
                  t("shops.products.originReturn.unknownProduct", {
                    id: row.original.productId,
                  })}
              </strong>
              <span>
                {t("products.columns.sku")}: {row.original.product?.sku || "—"}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: "warehouse",
        header: t("shops.products.originReturn.originWarehouse"),
        cell: ({ row }) => getWarehouseCode(row.original.warehouseId),
      },
      {
        accessorKey: "availableQuantity",
        header: t("shops.products.originReturn.availableQuantity"),
        cell: ({ row }) => row.original.availableQuantity,
      },
      {
        id: "action",
        header: "",
        cell: ({ row }) => (
          <Button
            type="button"
            size="small"
            variant="secondary"
            onClick={() => openReturnModal(row.original)}
            disabled={isLoadingReturnableStock}
          >
            <ArrowLeftRight size={14} aria-hidden="true" />
            {t("shops.products.originReturn.action")}
          </Button>
        ),
      },
    ],
    [getWarehouseCode, isLoadingReturnableStock, openReturnModal, t],
  );

  const categoryFilterData = useMemo(() => {
    const categoryItems: Array<{ productId: number }> = [];
    const productsById = new Map<number, CategoryFilterProduct>();

    shopProducts.forEach((item) => {
      const productId = item.product?.id ?? item.productId;
      if (productId == null) return;

      categoryItems.push({ productId });
      if (item.product) productsById.set(productId, item.product);
    });

    return buildCategoryFilterData(categoryTree, categoryItems, productsById);
  }, [categoryTree, shopProducts]);

  const filteredShopProducts = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return shopProducts.filter((item) => {
      const matchesSearch =
        !query ||
        [
          item.product?.name,
          item.product?.code,
          item.product?.sku,
          item.product?.brandName,
          item.product?.categoryName,
          item.product?.unitTypeName,
        ]
          .filter(Boolean)
          .some((value) => value!.toLocaleLowerCase().includes(query));
      const categoryId = item.product?.categoryId;
      const matchesCategory =
        categoryFilter === null ||
        (categoryId != null &&
          categoryFilterData.descendantIdsByCategoryId
            .get(categoryFilter)
            ?.has(categoryId) === true);
      return matchesSearch && matchesCategory;
    });
  }, [
    categoryFilter,
    categoryFilterData.descendantIdsByCategoryId,
    searchTerm,
    shopProducts,
  ]);

  const inventorySummary = useMemo(
    () => ({
      stockLines: shopProducts.length,
      totalUnits: shopProducts.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      saleValue: shopProducts.reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.salePrice || 0),
        0,
      ),
    }),
    [shopProducts],
  );

  const formatMoney = useCallback(
    (value: number) =>
      new Intl.NumberFormat(i18n.language, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(value),
    [i18n.language],
  );

  const handleProductDetailsToggle = useCallback((row: Row<(typeof shopProducts)[number]>) => {
    row.toggleExpanded(!row.getIsExpanded());
  }, []);

  const getProductName = useCallback(
    (item: (typeof shopProducts)[number]): string =>
      item.product?.name || item.product?.code || "-",
    [],
  );

  const getProductCode = useCallback((item: (typeof shopProducts)[number]): string => {
    return item.product?.code || "-";
  }, []);

  const refreshPendingReturns = useCallback(async () => {
    if (!selectedShopId) return;
    setPendingLoading(true);
    setPendingError("");
    try {
      setPendingReturns(await getPendingProductReturnInspections(selectedShopId, cashRegisterId));
    } catch (error: unknown) {
      setPendingError(error instanceof Error ? error.message : t("productReturns.errors.loadPending"));
    } finally {
      setPendingLoading(false);
    }
  }, [cashRegisterId, selectedShopId, t]);

  const executeInspection = async () => {
    if (!actionItem || !actionKind) return;
    try {
      if (actionKind === "loss") {
        await confirmProductReturnItemLoss(
          actionItem.returnId,
          actionItem.item.id,
          { notes: lossNotes.trim() },
        );
      } else {
        await inspectProductReturnItem(
          actionItem.returnId,
          actionItem.item.id,
          { condition: actionKind === "saleable" ? 1 : 2 },
        );
      }
      setActionItem(null);
      setActionKind(null);
      setLossNotes("");
      await refreshPendingReturns();
      if (selectedShopId) {
        dispatch(fetchShopProducts({ shopId: selectedShopId, cashRegisterId }));
      }
    } catch (error: unknown) {
      setPendingError(error instanceof Error ? error.message : t("productReturns.errors.inspectionFailed"));
    }
  };

  const columns = useMemo(
    () =>
      getShopProductColumns({
        onToggleDetails: handleProductDetailsToggle,
        getProductName,
        getProductCode,
      }),
    [handleProductDetailsToggle, getProductCode, getProductName],
  );

  const renderProductDetails = useCallback(
    ({ row }: { row: Row<(typeof shopProducts)[number]> }) => {
      const product = row.original.product;
      const categoryPath = categoryFilterData.options.find(
        (category) => category.id === product?.categoryId,
      )?.label;
      return (
        <WarehouseProductDetails
          product={product}
          categoryPath={categoryPath}
        />
      );
    },
    [categoryFilterData.options],
  );

  return (
    <div className={styles.wrapper}>
      <TabGroup
        variant="segmented"
        className={styles.shopTabs}
        role="tablist"
        aria-label={t("shops.products.title")}
      >
        <Tab
          variant="segmented"
          icon={<Store size={15} aria-hidden="true" />}
          text={t("shops.products.tabs.shopInventory")}
          active={activeTab === "inventory"}
          onClick={() => setActiveTab("inventory")}
        />
        <Tab
          variant="segmented"
          icon={<ArrowLeftRight size={15} aria-hidden="true" />}
          text={t("shops.products.tabs.stockOperations")}
          active={activeTab === "originReturn"}
          onClick={() => setActiveTab("originReturn")}
        />
        {canViewInspection && (
          <Tab
            variant="segmented"
            icon={<ClipboardCheck size={15} aria-hidden="true" />}
            text={t("shops.products.tabs.adminInspection")}
            active={activeTab === "inspection"}
            onClick={() => setActiveTab("inspection")}
          />
        )}
      </TabGroup>

      {activeTab === "inventory" && (
      <section className={styles.inventoryOverview}>
        <div className={styles.inventoryHeader}>
          <div className={styles.inventoryTitle}>
            <span className={styles.inventoryEyebrow}><Store size={14} />{t("shops.products.shop")}</span>
            <h2>{t("shops.products.title")}</h2>
            <p>{selectedShop ? t("shops.products.inventoryFor", { shop: selectedShop.code }) : t("shops.products.selectShopHint")}</p>
          </div>
          {canReturnToOrigin && (
            <div className={styles.shopSelector}>
              <Select
                label={t("shops.products.shop")}
                placeholder={t("shops.products.selectShop")}
                value={selectedShopId?.toString() || ""}
                onChange={handleShopChange}
                disabled={isLoadingShops || shops.length === 0}
              >
                <option value="">{t("shops.products.selectShop")}</option>
                {shops.map((shop) => (
                  <option key={shop.id} value={shop.id}>{shop.code}</option>
                ))}
              </Select>
            </div>
          )}
        </div>

        {selectedShopId && (
          <>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryTile}>
                <span className={styles.summaryIcon}><PackageSearch size={17} /></span>
                <div><span>{t("shops.products.stockLines")}</span><strong>{inventorySummary.stockLines}</strong></div>
              </div>
              <div className={styles.summaryTile}>
                <span className={styles.summaryIcon}><Boxes size={17} /></span>
                <div><span>{t("shops.products.totalUnits")}</span><strong>{formatMoney(inventorySummary.totalUnits)}</strong></div>
              </div>
              <div className={styles.summaryTile}>
                <span className={styles.summaryIcon}><CircleDollarSign size={17} /></span>
                <div><span>{t("shops.products.saleValue")}</span><strong>{formatMoney(inventorySummary.saleValue)} AMD</strong></div>
              </div>
            </div>

            <div className={styles.productToolbar}>
              <TextField
                label={t("shops.products.search")}
                placeholder={t("shops.products.searchPlaceholder")}
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                icon={<Search size={15} />}
              />
              <div className={styles.categoryFilters}>
                <CategoryTreeFilter
                  categories={categoryFilterData.categories}
                  selectedCategoryId={categoryFilter}
                  onChange={setCategoryFilter}
                  label={t("warehouses.products.filters.categoryLabel")}
                  disabled={categoryTreeLoading || categoryTreeError !== null}
                />
                {(searchTerm.trim() !== "" || categoryFilter !== null) && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setSearchTerm("");
                      setCategoryFilter(null);
                    }}
                  >
                    {t("warehouses.products.filters.clear")}
                  </Button>
                )}
              </div>
              <span className={styles.resultCount}>
                {t("shops.products.resultCount", { shown: filteredShopProducts.length, total: shopProducts.length })}
              </span>
            </div>
            {categoryTreeLoading && (
              <p className={styles.categoryTreeNotice} role="status">
                {t("warehouses.products.filters.categoryLoading")}
              </p>
            )}
            {categoryTreeError && (
              <div className={styles.categoryTreeError} role="alert">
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
          </>
        )}
      </section>
      )}

      {activeTab === "originReturn" && canViewOriginReturn && selectedShopId && (
        <section className={styles.returnablePanel} aria-labelledby="origin-return-heading">
          <div className={styles.returnableHeader}>
            <div>
              <span className={styles.returnableEyebrow}>
                <PackageCheck size={14} aria-hidden="true" />
                {t("shops.products.originReturn.eyebrow")}
              </span>
              <h2 id="origin-return-heading">
                {t("shops.products.originReturn.title")}
              </h2>
              <p>{t("shops.products.originReturn.description")}</p>
            </div>
            <div className={styles.returnableHeaderActions}>
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={() => setReturnRefreshKey((current) => current + 1)}
                disabled={isLoadingReturnableStock}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {t("common.refresh")}
              </Button>
              <Button
                type="button"
                size="small"
                onClick={() => openReturnModal()}
                disabled={isLoadingReturnableStock || returnableRows.length === 0}
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
                {t("shops.products.originReturn.action")}
              </Button>
            </div>
          </div>

          {returnActionSucceeded && (
            <p className={styles.returnSuccess} role="status">
              {t("shops.products.originReturn.success")}
            </p>
          )}
          {productCatalogError && (
            <p className={styles.returnNotice} role="status">
              {t("shops.products.originReturn.catalogUnavailable")}
            </p>
          )}
          {returnableStockError && (
            <p className={styles.returnError} role="alert">
              {t(returnableStockError)}
            </p>
          )}

          {isLoadingReturnableStock && returnableRows.length === 0 ? (
            <p className={styles.returnState} aria-live="polite">
              {t("shops.products.originReturn.loading")}
            </p>
          ) : returnableStockError && returnableRows.length === 0 ? (
            <div className={styles.returnState}>
              <p>{t("shops.products.originReturn.loadFailed")}</p>
            </div>
          ) : returnableRows.length === 0 ? (
            <div className={styles.returnState}>
              <PackageSearch size={20} aria-hidden="true" />
              <p>{t("shops.products.originReturn.emptyState")}</p>
            </div>
          ) : (
            <div className={styles.returnableTableShell}>
              <DataTable
                data={returnableRows}
                columns={returnableColumns}
                pageSize={8}
                getRowId={(row) => `${row.productId}:${row.warehouseId}`}
                getRowClassName={(row) =>
                  ((row.productId + row.warehouseId) % 2 === 0)
                    ? styles.tableRowEven
                    : styles.tableRowOdd
                }
                freezeHeader
                noResultsText={t("shops.products.originReturn.emptyState")}
              />
            </div>
          )}
        </section>
      )}

      {activeTab === "inspection" && canViewInspection && selectedShopId && (
        <section className={styles.pendingReturnsPanel} aria-labelledby="pending-product-returns-heading">
          <div className={styles.pendingReturnsHeader}>
            <div>
              <span className={styles.pendingReturnsEyebrow}>
                <ClipboardCheck size={14} aria-hidden="true" />
                {t("productReturns.adminInspection")}
              </span>
              <h2 id="pending-product-returns-heading">{t("productReturns.pendingTitle")}</h2>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="small"
              onClick={() => void refreshPendingReturns()}
              disabled={pendingLoading}
            >
              {t("common.refresh")}
            </Button>
          </div>
          {pendingError && <p className={styles.pendingError} role="alert">{pendingError}</p>}
          {pendingLoading ? (
            <p className={styles.pendingState}>{t("common.loading")}</p>
          ) : pendingReturns.length === 0 ? (
            <p className={styles.pendingState}>{t("productReturns.pendingEmpty")}</p>
          ) : (
            <div className={styles.pendingReturnsList}>
              {pendingReturns.map((entry) => (
                <article className={styles.pendingReturnCard} key={`${entry.returnId}-${entry.item.id}`}>
                  <div>
                    <strong>{t("productReturns.returnId", { id: entry.returnId })}</strong>
                    <span>{t("productReturns.originalSale")}: #{entry.posSaleId}</span>
                    <span>{t("productReturns.quantity")}: {entry.item.quantity}</span>
                    {entry.reason && <small>{entry.reason}</small>}
                  </div>
                  <div className={styles.pendingActions}>
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => {
                        setActionItem(entry);
                        setActionKind("saleable");
                        setLossNotes("");
                      }}
                    >
                      <PackageSearch size={14} />
                      {t("productReturns.inspectSaleable")}
                    </Button>
                    <Button
                      type="button"
                      size="small"
                      variant="danger"
                      onClick={() => {
                        setActionItem(entry);
                        setActionKind("nonSaleable");
                        setLossNotes("");
                      }}
                    >
                      <Ban size={14} />
                      {t("productReturns.inspectNonSaleable")}
                    </Button>
                    {entry.item.condition === 2 && entry.item.lossConfirmedAt == null && (
                      <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        onClick={() => {
                          setActionItem(entry);
                          setActionKind("loss");
                          setLossNotes(entry.item.lossNotes ?? "");
                        }}
                      >
                        <PackageMinus size={14} />
                        {t("productReturns.confirmLoss")}
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "inventory" && (showTableSkeleton ? (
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
      ) : !selectedShopId ? (
        <div className={styles.emptyState}>
          <Store size={22} aria-hidden="true" />
          <p>{t("shops.products.selectShop")}</p>
        </div>
      ) : shopProducts.length === 0 ? (
        <div className={styles.emptyState}>
          <PackageSearch size={22} aria-hidden="true" />
          <p>{t("shops.products.emptyState")}</p>
        </div>
      ) : filteredShopProducts.length === 0 ? (
        <div className={styles.emptyState}>
          <Search size={22} aria-hidden="true" />
          <p>{t("shops.products.noMatches")}</p>
        </div>
      ) : (
        <section className={styles.tableShell}>
          <DataTable
            data={filteredShopProducts}
            columns={columns}
            pageSize={10}
            freezeHeader
            getRowClassName={(row) =>
              (row.id % 2 === 0)
                ? styles.tableRowEven
                : styles.tableRowOdd
            }
            renderSubComponent={renderProductDetails}
          />
        </section>
      ))}

      <ConfirmationModal
        open={canReturnToOrigin && returnModalOpen}
        onOpenChange={(open) => {
          if (open) setReturnModalOpen(true);
          else if (!isSubmittingReturn) closeReturnModal();
        }}
        title={t("shops.products.originReturn.confirmTitle")}
        description={t("shops.products.originReturn.confirmDescription")}
        confirmText={t(
          isRetryingUnknownReturn
            ? "shops.products.originReturn.retry"
            : "shops.products.originReturn.confirm",
        )}
        cancelText={t("common.cancel")}
        confirmIcon={<ArrowLeftRight size={16} aria-hidden="true" />}
        confirmVariant="primary"
        confirmDisabled={!isReturnQuantityValid || !selectedShopId}
        confirmLoading={isSubmittingReturn}
        preventClose
        className={styles.returnConfirmation}
        bodyClassName={styles.returnConfirmationBody}
        onConfirm={() => void submitOriginReturn()}
      >
        {selectedShop && (
          <div className={styles.returnForm}>
            <Select
              label={t("shops.products.originReturn.product")}
              placeholder={t("shops.products.originReturn.selectProduct")}
              value={returnProductId?.toString() ?? ""}
              onChange={handleReturnProductChange}
              searchable
              searchPlaceholder={t("shops.products.searchPlaceholder")}
              disabled={isSubmittingReturn || isRetryingUnknownReturn}
            >
              <option value="">
                {t("shops.products.originReturn.selectProduct")}
              </option>
              {returnableProducts.map((item) => (
                <option key={item.productId} value={item.productId}>
                  {item.product?.code ??
                    t("shops.products.originReturn.unknownProduct", {
                      id: item.productId,
                    })}
                  {item.product?.sku ? ` · ${item.product.sku}` : ""}
                </option>
              ))}
            </Select>

            <Select
              label={t("shops.products.originReturn.originWarehouse")}
              placeholder={t("shops.products.originReturn.selectWarehouse")}
              value={returnWarehouseId?.toString() ?? ""}
              onChange={handleReturnWarehouseChange}
              disabled={
                !returnProductId ||
                isSubmittingReturn ||
                isRetryingUnknownReturn
              }
            >
              <option value="">
                {t("shops.products.originReturn.selectWarehouse")}
              </option>
              {returnableWarehouses.map((item) => (
                <option key={item.warehouseId} value={item.warehouseId}>
                  {getWarehouseCode(item.warehouseId)}
                </option>
              ))}
            </Select>

            <TextField
              label={t("shops.products.originReturn.quantity")}
              type="number"
              min={1}
              max={selectedReturnableStock?.availableQuantity}
              step={1}
              inputMode="numeric"
              value={returnQuantity}
              onChange={(event) => {
                setReturnQuantity(event.target.value);
                setReturnActionError(null);
              }}
              disabled={
                !selectedReturnableStock ||
                isSubmittingReturn ||
                isRetryingUnknownReturn
              }
              error={
                !!selectedReturnableStock &&
                returnQuantity !== "" &&
                !isReturnQuantityValid
              }
              helperText={
                selectedReturnableStock && !isReturnQuantityValid
                  ? t(
                      parsedReturnQuantity >
                        selectedReturnableStock.availableQuantity
                        ? "shops.products.originReturn.validation.exceedsAvailable"
                        : "shops.products.originReturn.validation.positiveInteger",
                    )
                  : selectedReturnableStock
                    ? t("shops.products.originReturn.availableQuantityValue", {
                        quantity: selectedReturnableStock.availableQuantity,
                      })
                    : undefined
              }
            />

            {selectedReturnableStock && (
              <div className={styles.returnSummary}>
                <span className={styles.returnSummaryIcon}>
                  <ArrowLeftRight size={18} aria-hidden="true" />
                </span>
                <div className={styles.returnSummaryDetails}>
                  <span>{t("shops.products.originReturn.summary")}</span>
                  <div className={styles.returnSummaryProduct}>
                    <ProductImage
                      productId={selectedReturnableStock.productId}
                      imageUrl={selectedReturnableStock.product?.imageUrl}
                      alt={t("productImages.alt", {
                        product:
                          selectedReturnableStock.product?.code ??
                          selectedReturnableStock.productId,
                      })}
                    />
                    <div>
                      <strong>
                        {selectedReturnableStock.product?.code ??
                          t("shops.products.originReturn.unknownProduct", {
                            id: selectedReturnableStock.productId,
                          })}
                      </strong>
                      <small>
                        {t("products.columns.sku")}:{" "}
                        {selectedReturnableStock.product?.sku || "—"}
                      </small>
                    </div>
                  </div>
                  <div className={styles.returnSummaryFacts}>
                    <span>
                      {t("shops.products.shop")}: <strong>{selectedShop.code}</strong>
                    </span>
                    <span>
                      {t("shops.products.originReturn.originWarehouse")}:{" "}
                      <strong>
                        {getWarehouseCode(selectedReturnableStock.warehouseId)}
                      </strong>
                    </span>
                    <span>
                      {t("shops.products.originReturn.quantity")}:{" "}
                      <strong>{isReturnQuantityValid ? parsedReturnQuantity : "—"}</strong>
                    </span>
                    <span>
                      {t("shops.products.originReturn.availableQuantity")}:{" "}
                      <strong>{selectedReturnableStock.availableQuantity}</strong>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {returnActionError && (
              <p className={styles.returnError} role="alert">
                {t(returnActionError)}
              </p>
            )}
            {isRetryingUnknownReturn && (
              <p className={styles.returnNotice} role="status">
                {t("shops.products.originReturn.errors.retryHint")}
              </p>
            )}
          </div>
        )}
      </ConfirmationModal>

      <ConfirmationModal
        open={actionItem !== null}
        onOpenChange={(open) => {
          if (!open) {
            setActionItem(null);
            setActionKind(null);
            setLossNotes("");
          }
        }}
        title={
          actionKind === "loss"
            ? t("productReturns.confirmLossTitle")
            : actionKind === "saleable"
              ? t("productReturns.inspectSaleable")
              : t("productReturns.inspectNonSaleable")
        }
        description={
          actionItem
            ? t("productReturns.confirmInspectDescription", {
                returnId: actionItem.returnId,
                saleId: actionItem.posSaleId,
              })
            : ""
        }
        confirmText={
          actionKind === "loss"
            ? t("productReturns.confirmLoss")
            : actionKind === "saleable"
              ? t("productReturns.inspectSaleable")
              : t("productReturns.inspectNonSaleable")
        }
        cancelText={t("common.cancel")}
        confirmVariant={actionKind === "nonSaleable" || actionKind === "loss" ? "danger" : "primary"}
        onConfirm={() => void executeInspection()}
      >
        {actionKind === "loss" && (
          <TextField
            label={t("productReturns.lossNotes")}
            value={lossNotes}
            onChange={(event) => setLossNotes(event.target.value)}
          />
        )}
      </ConfirmationModal>
    </div>
  );
};
