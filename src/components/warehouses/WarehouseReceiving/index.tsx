import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";

import {
  Button,
  Checkbox,
  ConfirmationModal,
  IconButton,
  Select,
  TextField,
} from "@/ui-kit";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useEffectivePermissions } from "@/permissions/effectivePermissionsContext";
import { fetchWarehouses } from "@/store/slices/warehousesSlice";
import { searchProducts } from "@/services/products";
import { getCategoriesTree } from "@/services/settings/productSettings";
import {
  warehouseReceivingService,
  WarehouseReceiptDeleteError,
} from "@/services/warehouseReceiving";
import { ProductImage } from "@/components/products/ProductImage";
import { AllocationMethodHelp } from "./AllocationMethodHelp";
import { getApiErrorMessage, mapI18nCodeToApiCode } from "@/utils";
import type { Product, ProductSearchPage, ProductSearchResult } from "@/types/products";
import type { CategoryNode } from "@/types/settings";
import type {
  ExpenseAllocationMethod,
  ProductReceivingSettings,
  WarehouseExpenseType,
  WarehousePriceProposal,
  WarehouseReceipt,
  WarehouseReceiptExpenseInput,
  WarehouseReceiptItemInput,
} from "@/types/warehouseReceiving";
import { ProductReceivingSettingsEditor } from "./ProductReceivingSettingsEditor";
import styles from "./WarehouseReceiving.module.css";

interface ReceiptItemDraft {
  key: string;
  productId: string;
  quantity: string;
  purchaseUnitPrice: string;
}

interface ReceiptExpenseDraft {
  key: string;
  expenseTypeId: string;
  amount: string;
  allocationMethod: string;
  manualAllocations: Record<string, string>;
}

type ReceivingStep = 1 | 2 | 3 | 4;

type ProductCatalogEntry = Pick<Product, "id" | "code" | "name"> &
  Partial<Pick<Product, "weightKg" | "volume">>;

interface CategoryTreeItemProps {
  category: CategoryNode;
  selectedCategoryId: number | null;
  expandedCategoryIds: ReadonlySet<number>;
  onToggle: (categoryId: number) => void;
  onSelect: (categoryId: number) => void;
}

const CategoryTreeItem = ({
  category,
  selectedCategoryId,
  expandedCategoryIds,
  onToggle,
  onSelect,
}: CategoryTreeItemProps) => {
  const { t } = useTranslation();
  const categoryLabel = category.name?.trim() || category.code;
  const hasChildren = category.subCategories.length > 0;
  const isExpanded = expandedCategoryIds.has(category.id);

  return (
    <li className={styles.categoryTreeItem}>
      <div className={styles.categoryTreeRow}>
        {hasChildren ? (
          <button
            type="button"
            className={styles.categoryExpandButton}
            aria-label={t("warehouses.receiving.productSelection.expandCategory", {
              category: categoryLabel,
            })}
            aria-expanded={isExpanded}
            onClick={() => onToggle(category.id)}
          >
            {isExpanded
              ? <ChevronDown size={15} aria-hidden="true" />
              : <ChevronRight size={15} aria-hidden="true" />}
          </button>
        ) : (
          <span className={styles.categoryExpandPlaceholder} aria-hidden="true" />
        )}
        <button
          type="button"
          className={`${styles.categorySelectButton} ${selectedCategoryId === category.id ? styles.categorySelected : ""}`}
          aria-pressed={selectedCategoryId === category.id}
          onClick={() => onSelect(category.id)}
        >
          {categoryLabel}
        </button>
      </div>
      {hasChildren && isExpanded && (
        <ul className={styles.categoryTreeNested}>
          {category.subCategories.map((child) => (
            <CategoryTreeItem
              key={child.id}
              category={child}
              selectedCategoryId={selectedCategoryId}
              expandedCategoryIds={expandedCategoryIds}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  );
};

const allocationMethods: ExpenseAllocationMethod[] = [1, 2, 3, 4, 5, 6];
const amountPattern = /^\d+(?:[.,]\d+)?$/;
const parseNumberInput = (value: string): number | null => {
  if (!value.trim() || !amountPattern.test(value.trim())) return null;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
};
const toCents = (value: number) => Math.round(value * 100);
const formatAmd = (value: number) =>
  `${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} AMD`;
const receiptStatusKey = (status: WarehouseReceipt["status"]) =>
  status === 1 ? "draft" : status === 2 ? "calculated" : "confirmed";
const createKey = () => `${Date.now()}-${Math.random()}`;

const getReceiptItemDrafts = (receipt: WarehouseReceipt): ReceiptItemDraft[] =>
  receipt.items.map((item) => ({
    key: String(item.id),
    productId: String(item.productId),
    quantity: String(item.quantity),
    purchaseUnitPrice: String(item.purchaseUnitPrice),
  }));

const getReceiptExpenseDrafts = (
  receipt: WarehouseReceipt,
): ReceiptExpenseDraft[] =>
  receipt.expenses.map((expense) => ({
    key: String(expense.id),
    expenseTypeId: String(expense.expenseTypeId),
    amount: String(expense.amount),
    allocationMethod: String(expense.allocationMethod),
    manualAllocations: Object.fromEntries(
      expense.allocations.map((allocation) => [
        String(allocation.productId),
        String(allocation.amount),
      ]),
    ),
  }));

export const WarehouseReceiving = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { warehouses } = useAppSelector((state) => state.warehouses);
  const { products } = useAppSelector((state) => state.products);
  const { hasPermission } = useEffectivePermissions();
  const user = useAppSelector((state) => state.auth.user);
  const userRole = user?.role?.toLowerCase();
  const canManagePrices = userRole === "admin" || userRole === "superadmin";
  const canPerformAdminPermission = (permissionKey: string) =>
    userRole !== "admin" || hasPermission(permissionKey);
  const canCreateReceipt = canPerformAdminPermission("warehouses.receiving.create");
  const canUpdateReceipt = canPerformAdminPermission("warehouses.receiving.update");
  const canApproveReceipt = canPerformAdminPermission("warehouses.receiving.approve");
  const canDeleteReceipt = canPerformAdminPermission("warehouses.receiving.delete");

  const [warehouseId, setWarehouseId] = useState("");
  const [receipts, setReceipts] = useState<WarehouseReceipt[]>([]);
  const [receipt, setReceipt] = useState<WarehouseReceipt | null>(null);
  const [expenseTypes, setExpenseTypes] = useState<WarehouseExpenseType[]>([]);
  const [items, setItems] = useState<ReceiptItemDraft[]>([]);
  const [expenses, setExpenses] = useState<ReceiptExpenseDraft[]>([]);
  const [itemsDirty, setItemsDirty] = useState(false);
  const [expensesDirty, setExpensesDirty] = useState(false);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [expenseTypesLoading, setExpenseTypesLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receiptDate, setReceiptDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [newExpenseTypeId, setNewExpenseTypeId] = useState("");
  const [productSettingsProduct, setProductSettingsProduct] = useState<
    Pick<Product, "id" | "code" | "name"> | null
  >(null);
  const [productReceivingSettings, setProductReceivingSettings] =
    useState<Record<number, ProductReceivingSettings>>({});
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [debouncedProductSearchQuery, setDebouncedProductSearchQuery] = useState("");
  const [productSearchPage, setProductSearchPage] =
    useState<ProductSearchPage | null>(null);
  const [productSearchPageNumber, setProductSearchPageNumber] = useState(1);
  const [productSearchLoading, setProductSearchLoading] = useState(false);
  const [productSearchError, setProductSearchError] = useState<string | null>(null);
  const [productSearchRetry, setProductSearchRetry] = useState(0);
  const [categoryTree, setCategoryTree] = useState<CategoryNode[]>([]);
  const [categoryTreeLoading, setCategoryTreeLoading] = useState(false);
  const [categoryTreeError, setCategoryTreeError] = useState<string | null>(null);
  const [categoryTreeRetry, setCategoryTreeRetry] = useState(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [expandedCategoryIds, setExpandedCategoryIds] =
    useState<Set<number>>(new Set());
  const [productMetadataById, setProductMetadataById] =
    useState<Record<number, ProductSearchResult>>({});
  const [selectedProducts, setSelectedProducts] =
    useState<Record<number, ProductSearchResult>>({});
  const [receiptsExpanded, setReceiptsExpanded] = useState(false);
  const [activeStep, setActiveStep] = useState<ReceivingStep>(1);
  const [addingSelectedProducts, setAddingSelectedProducts] = useState(false);
  const [showConfirmReceipt, setShowConfirmReceipt] = useState(false);
  const [receiptToDelete, setReceiptToDelete] =
    useState<WarehouseReceipt | null>(null);
  const [approveMode, setApproveMode] = useState<"all" | "selected" | null>(null);
  const [selectedPriceProductIds, setSelectedPriceProductIds] = useState<number[]>([]);
  const [priceProposals, setPriceProposals] = useState<WarehousePriceProposal[]>([]);
  const [priceProposalsLoading, setPriceProposalsLoading] = useState(false);
  const [newReceiptLoading, setNewReceiptLoading] = useState(false);
  const receiptRequestId = useRef(0);
  const operationInProgressRef = useRef(false);
  const productSearchRequestId = useRef(0);
  const categoryTreeRequestId = useRef(0);
  const categoryTreeLoadedLanguageRef = useRef<string | null>(null);
  const addingSelectedProductsRef = useRef(false);
  const productSettingsRequestsRef = useRef(new Set<number>());

  const hasUnsavedChanges = itemsDirty || expensesDirty;
  const isConfirmed = receipt?.status === 3;
  const canEditReceipt = !!receipt && !isConfirmed && !busy && canUpdateReceipt;
  const canApproveCurrentReceipt = receipt?.status === 2 && !busy && canApproveReceipt;
  const apiLanguageCode = mapI18nCodeToApiCode(
    i18n.resolvedLanguage ?? i18n.language,
  );
  const previousSearchLanguageRef = useRef(apiLanguageCode);

  const productById = useMemo(
    () => new Map<number, ProductCatalogEntry>([
      ...products.map((product) => [product.id, product] as const),
      ...Object.values(productReceivingSettings).map((settings) => [
        settings.id,
        {
          id: settings.id,
          code: settings.code,
          weightKg: settings.weightKg,
          volume: settings.volume,
        },
      ] as const),
      ...Object.values(productMetadataById).map((product) => [product.id, product] as const),
    ]),
    [productMetadataById, productReceivingSettings, products],
  );
  const expenseTypeById = useMemo(
    () => new Map(expenseTypes.map((expenseType) => [expenseType.id, expenseType])),
    [expenseTypes],
  );
  const productLabel = useCallback(
    (productId: number) => {
      const product = productById.get(productId);
      return product
        ? `${product.name || product.code} · ${product.code}`
        : `#${productId}`;
    },
    [productById],
  );
  const getProductMeasureValue = (
    productId: number,
    method: ExpenseAllocationMethod,
  ): number | null => {
    const receiptItem = receipt?.items.find((entry) => entry.productId === productId);
    const settings = productReceivingSettings[productId];
    const property = method === 3 ? "weightKg" : "volume";
    const snapshotProperty = method === 3 ? "weightKgSnapshot" : "volumeSnapshot";
    const currentValue = settings
      ? settings[property]
      : productById.get(productId)?.[property] ?? null;

    if (itemsDirty && settings) return settings[property];
    if (receiptItem) {
      return receiptItem[snapshotProperty] ?? currentValue;
    }
    return currentValue;
  };
  const pendingPriceProposals = useMemo(() => {
    if (!receipt) return [];
    return priceProposals.filter((proposal) => {
      const item = receipt.items.find((entry) => entry.productId === proposal.productId);
      return proposal.proposedSalePrice !== null && item?.approvedSalePrice == null;
    });
  }, [priceProposals, receipt]);

  useEffect(() => {
    if (userRole !== "warehouse") dispatch(fetchWarehouses());
  }, [dispatch, userRole]);

  useEffect(() => {
    if (userRole === "warehouse" && user?.warehouseId) {
      setWarehouseId(String(user.warehouseId));
    } else if (userRole !== "warehouse" && !warehouseId && warehouses.length > 0) {
      setWarehouseId(String(warehouses[0].id));
    }
  }, [warehouseId, user?.warehouseId, userRole, warehouses]);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setDebouncedProductSearchQuery(productSearchQuery.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [productSearchQuery]);

  useEffect(() => {
    if (!canEditReceipt) {
      setCategoryTreeLoading(false);
      return;
    }
    if (categoryTreeLoadedLanguageRef.current === apiLanguageCode) {
      return;
    }

    let active = true;
    const requestId = ++categoryTreeRequestId.current;
    setCategoryTreeLoading(true);
    setCategoryTreeError(null);
    getCategoriesTree()
      .then((response) => {
        if (!active || requestId !== categoryTreeRequestId.current) return;
        categoryTreeLoadedLanguageRef.current = apiLanguageCode;
        setCategoryTree(response.rootCategories);
      })
      .catch((error: unknown) => {
        if (active && requestId === categoryTreeRequestId.current) {
          setCategoryTreeError(getApiErrorMessage(
            error,
            t("warehouses.receiving.productSelection.categoryLoadError"),
          ));
        }
      })
      .finally(() => {
        if (active && requestId === categoryTreeRequestId.current) {
          setCategoryTreeLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [apiLanguageCode, canEditReceipt, categoryTreeRetry, t]);

  useEffect(() => {
    if (previousSearchLanguageRef.current === apiLanguageCode) return;
    previousSearchLanguageRef.current = apiLanguageCode;
    productSearchRequestId.current += 1;
    setProductSearchPageNumber(1);
    setProductSearchPage(null);
  }, [apiLanguageCode]);

  useEffect(() => {
    if (!canEditReceipt) {
      setProductSearchLoading(false);
      setProductSearchPage(null);
      return;
    }

    let active = true;
    const requestId = ++productSearchRequestId.current;
    setProductSearchLoading(true);
    setProductSearchError(null);
    searchProducts({
      search: debouncedProductSearchQuery,
      page: productSearchPageNumber,
      pageSize: 20,
      languageCode: apiLanguageCode,
      ...(selectedCategoryId === null ? {} : { categoryId: selectedCategoryId }),
    })
      .then((response) => {
        if (!active || requestId !== productSearchRequestId.current) return;
        setProductSearchPage(response);
        setProductMetadataById((current) => ({
          ...current,
          ...Object.fromEntries(
            response.results.map((product) => [product.id, product]),
          ),
        }));
      })
      .catch((error: unknown) => {
        if (active && requestId === productSearchRequestId.current) {
          setProductSearchPage(null);
          setProductSearchError(getApiErrorMessage(
            error,
            t("warehouses.receiving.errors.searchProducts"),
          ));
        }
      })
      .finally(() => {
        if (active && requestId === productSearchRequestId.current) {
          setProductSearchLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    apiLanguageCode,
    canEditReceipt,
    debouncedProductSearchQuery,
    productSearchPageNumber,
    productSearchRetry,
    selectedCategoryId,
    t,
  ]);

  useEffect(() => {
    if (!warehouseId) {
      setReceipts([]);
      setReceipt(null);
      return;
    }
    let active = true;
    setReceiptsLoading(true);
    setReceipt(null);
    setItems([]);
    setExpenses([]);
    setItemsDirty(false);
    setExpensesDirty(false);
    receiptRequestId.current += 1;
    warehouseReceivingService
      .listReceipts(Number(warehouseId))
      .then((response) => {
        if (active) setReceipts(response);
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(getApiErrorMessage(
            error,
            t("warehouses.receiving.errors.loadReceipts"),
          ));
        }
      })
      .finally(() => {
        if (active) setReceiptsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t, warehouseId]);

  useEffect(() => {
    let active = true;
    setExpenseTypesLoading(true);
    warehouseReceivingService
      .listExpenseTypes(true)
      .then((response) => {
        if (active) {
          setExpenseTypes(response);
          setNewExpenseTypeId(String(response[0]?.id ?? ""));
        }
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(getApiErrorMessage(
            error,
            t("warehouses.receiving.errors.loadExpenseTypes"),
          ));
        }
      })
      .finally(() => {
        if (active) setExpenseTypesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const activeReceiptId = receipt?.status === 3 ? receipt.id : null;

  useEffect(() => {
    if (activeReceiptId === null) {
      setPriceProposals([]);
      setSelectedPriceProductIds([]);
      return;
    }
    let active = true;
    setPriceProposalsLoading(true);
    warehouseReceivingService
      .getPriceProposals(activeReceiptId)
      .then((response) => {
        if (active) setPriceProposals(response);
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(getApiErrorMessage(
            error,
            t("warehouses.receiving.errors.loadPriceProposals"),
          ));
        }
      })
      .finally(() => {
        if (active) setPriceProposalsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeReceiptId, t]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasUnsavedChanges]);

  const loadReceipts = async (targetWarehouseId: number) => {
    const response = await warehouseReceivingService.listReceipts(targetWarehouseId);
    setReceipts(response);
  };

  const loadProductSettingsFor = (productIds: number[]) => {
    const requestIds = [...new Set(productIds)].filter(
      (productId) =>
        !productReceivingSettings[productId] &&
        !productSettingsRequestsRef.current.has(productId),
    );
    if (requestIds.length === 0) return;

    requestIds.forEach((productId) =>
      productSettingsRequestsRef.current.add(productId),
    );
    void Promise.allSettled(
      requestIds.map((productId) =>
        warehouseReceivingService.getProductReceivingSettings(productId),
      ),
    ).then((results) => {
      const loadedSettings: Record<number, ProductReceivingSettings> = {};
      let firstError: unknown;
      results.forEach((result, index) => {
        productSettingsRequestsRef.current.delete(requestIds[index]);
        if (result.status === "fulfilled") {
          loadedSettings[requestIds[index]] = result.value;
        } else if (firstError === undefined) {
          firstError = result.reason;
        }
      });
      if (Object.keys(loadedSettings).length > 0) {
        setProductReceivingSettings((current) => {
          const next = { ...current };
          Object.entries(loadedSettings).forEach(([id, settings]) => {
            if (!current[Number(id)]) next[Number(id)] = settings;
          });
          return next;
        });
      }
      if (firstError !== undefined) {
        toast.error(getApiErrorMessage(
          firstError,
          t("warehouses.receiving.errors.loadProductSettings"),
        ));
      }
    });
  };

  const deleteReceipt = async () => {
    const target = receiptToDelete;
    if (
      !canDeleteReceipt ||
      !target ||
      (target.status !== 1 && target.status !== 2) ||
      busy ||
      operationInProgressRef.current
    ) return;

    operationInProgressRef.current = true;
    setBusy(true);
    try {
      await warehouseReceivingService.deleteReceipt(target.id);
      setReceipts((current) => current.filter((item) => item.id !== target.id));
      if (receipt?.id === target.id) {
        receiptRequestId.current += 1;
        setReceipt(null);
        setItems([]);
        setExpenses([]);
        setItemsDirty(false);
        setExpensesDirty(false);
        setPriceProposals([]);
        setSelectedPriceProductIds([]);
        setProductSettingsProduct(null);
      }
      setReceiptToDelete(null);
      toast.success(t("warehouses.receiving.success.receiptDeleted"));
    } catch (error: unknown) {
      const status = error instanceof WarehouseReceiptDeleteError
        ? error.status
        : undefined;
      const statusMessageKey = status === 404
        ? "warehouses.receiving.errors.deleteNotFound"
        : status === 403
          ? "warehouses.receiving.errors.deleteForbidden"
          : status === 400
            ? "warehouses.receiving.errors.deleteNotAllowed"
            : status === 500
              ? "warehouses.receiving.errors.deleteServer"
              : null;
      toast.error(
        statusMessageKey
          ? t(statusMessageKey)
          : getApiErrorMessage(error, t("warehouses.receiving.errors.deleteReceipt")),
      );
    } finally {
      operationInProgressRef.current = false;
      setBusy(false);
    }
  };

  const applyReceipt = (nextReceipt: WarehouseReceipt) => {
    if (receipt?.id !== nextReceipt.id) {
      setActiveStep(nextReceipt.status === 1 ? 1 : 4);
      setSelectedProducts({});
      setSelectedCategoryId(null);
      setProductSearchQuery("");
      setDebouncedProductSearchQuery("");
      setProductSearchPageNumber(1);
    }
    loadProductSettingsFor(nextReceipt.items.map((item) => item.productId));
    setReceipt(nextReceipt);
    setItems(getReceiptItemDrafts(nextReceipt));
    setExpenses(getReceiptExpenseDrafts(nextReceipt));
    setItemsDirty(false);
    setExpensesDirty(false);
    setSelectedPriceProductIds([]);
  };

  const discardChangesIfNeeded = () =>
    !hasUnsavedChanges || window.confirm(t("warehouses.receiving.discardChanges"));

  const openReceipt = async (receiptId: number) => {
    if (!discardChangesIfNeeded() || operationInProgressRef.current) return;
    operationInProgressRef.current = true;
    const requestId = ++receiptRequestId.current;
    setBusy(true);
    try {
      const response = await warehouseReceivingService.getReceipt(receiptId);
      if (requestId === receiptRequestId.current) applyReceipt(response);
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.loadReceipt"),
      ));
    } finally {
      if (requestId === receiptRequestId.current) {
        operationInProgressRef.current = false;
        setBusy(false);
      }
    }
  };

  const createReceipt = async () => {
    if (
      !canCreateReceipt ||
      !warehouseId ||
      operationInProgressRef.current ||
      newReceiptLoading ||
      !discardChangesIfNeeded()
    ) return;
    operationInProgressRef.current = true;
    setNewReceiptLoading(true);
    try {
      const response = await warehouseReceivingService.createReceipt(
        Number(warehouseId),
        `${receiptDate}T00:00:00Z`,
      );
      setReceipts((current) => [response, ...current]);
      applyReceipt(response);
      toast.success(t("warehouses.receiving.success.receiptCreated"));
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.createReceipt"),
      ));
    } finally {
      operationInProgressRef.current = false;
      setNewReceiptLoading(false);
    }
  };

  const changeReceiptItem = (
    key: string,
    field: "quantity" | "purchaseUnitPrice",
    value: string,
  ) => {
    setItems((current) =>
      current.map((item) => item.key === key ? { ...item, [field]: value } : item),
    );
    setItemsDirty(true);
  };

  const changeProductSearch = (value: string) => {
    productSearchRequestId.current += 1;
    setProductSearchQuery(value);
    setProductSearchPageNumber(1);
    setProductSearchPage(null);
    setProductSearchError(null);
    setProductSearchLoading(true);
  };

  const changeProductPage = (page: number) => {
    productSearchRequestId.current += 1;
    setProductSearchPageNumber(page);
    setProductSearchPage(null);
    setProductSearchLoading(true);
  };

  const changeSelectedCategory = (categoryId: number | null) => {
    if (selectedCategoryId === categoryId) return;
    productSearchRequestId.current += 1;
    setSelectedCategoryId(categoryId);
    setProductSearchPageNumber(1);
    setProductSearchPage(null);
    setProductSearchError(null);
    setProductSearchLoading(true);
  };

  const toggleCategoryExpanded = (categoryId: number) => {
    setExpandedCategoryIds((current) => {
      const next = new Set(current);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  };

  const retryCategoryTree = () => {
    categoryTreeLoadedLanguageRef.current = null;
    setCategoryTreeRetry((retry) => retry + 1);
  };

  const toggleProductSelection = (
    product: ProductSearchResult,
    checked: boolean,
  ) => {
    setSelectedProducts((current) => {
      if (!checked) {
        const next = { ...current };
        delete next[product.id];
        return next;
      }
      return { ...current, [product.id]: product };
    });
  };

  const selectCurrentProductResults = () => {
    const results = productSearchPage?.results ?? [];
    setSelectedProducts((current) => ({
      ...current,
      ...Object.fromEntries(results.map((product) => [product.id, product])),
    }));
  };

  const removeSelectedProduct = (productId: number) => {
    setSelectedProducts((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  };

  const addSelectedProducts = () => {
    if (
      !canEditReceipt ||
      addingSelectedProductsRef.current ||
      Object.keys(selectedProducts).length === 0
    ) return;

    addingSelectedProductsRef.current = true;
    setAddingSelectedProducts(true);
    try {
      const selected = Object.values(selectedProducts);
      const existingIds = new Set(items.map((item) => Number(item.productId)));
      const additions = selected.filter((product) => !existingIds.has(product.id));
      const alreadyAddedCount = selected.length - additions.length;

      if (additions.length > 0) {
        setItems((current) => {
          const currentIds = new Set(current.map((item) => Number(item.productId)));
          return [
            ...current,
            ...additions
              .filter((product) => !currentIds.has(product.id))
              .map((product) => ({
                key: createKey(),
                productId: String(product.id),
                quantity: "1",
                purchaseUnitPrice: "0",
              })),
          ];
        });
        setItemsDirty(true);
        loadProductSettingsFor(additions.map((product) => product.id));
      }

      setProductMetadataById((current) => ({
        ...current,
        ...Object.fromEntries(selected.map((product) => [product.id, product])),
      }));
      setSelectedProducts({});
      const message = t("warehouses.receiving.productSelection.addResult", {
        added: additions.length,
        existing: alreadyAddedCount,
      });
      if (additions.length > 0) {
        toast.success(message);
      } else {
        toast.info(message);
      }
    } finally {
      addingSelectedProductsRef.current = false;
      setAddingSelectedProducts(false);
    }
  };

  const removeReceiptItem = (key: string) => {
    setItems((current) => current.filter((item) => item.key !== key));
    setItemsDirty(true);
  };

  const createItemsPayload = (): WarehouseReceiptItemInput[] | null => {
    const productIds = new Set<number>();
    const payload: WarehouseReceiptItemInput[] = [];
    for (const [index, item] of items.entries()) {
      const productId = Number(item.productId);
      const quantity = Number(item.quantity);
      const purchaseUnitPrice = parseNumberInput(item.purchaseUnitPrice);
      if (
        !Number.isSafeInteger(productId) ||
        productId <= 0 ||
        productIds.has(productId) ||
        !Number.isSafeInteger(quantity) ||
        quantity <= 0 ||
        purchaseUnitPrice === null ||
        purchaseUnitPrice < 0
      ) {
        toast.error(t("warehouses.receiving.errors.invalidItem", {
          number: index + 1,
        }));
        return null;
      }
      productIds.add(productId);
      payload.push({ productId, quantity, purchaseUnitPrice });
    }
    return payload;
  };

  const saveItemsRequest = async (
    receiptId: number,
    payload: WarehouseReceiptItemInput[],
  ) => {
    const response = await warehouseReceivingService.replaceReceiptItems(receiptId, payload);
    setReceipt(response);
    setItemsDirty(false);
    return response;
  };

  const saveItems = async () => {
    if (!receipt || !canEditReceipt || busy || operationInProgressRef.current) return;
    const payload = createItemsPayload();
    if (!payload) return;
    operationInProgressRef.current = true;
    setBusy(true);
    try {
      const response = await saveItemsRequest(receipt.id, payload);
      applyReceipt(response);
      toast.success(t("warehouses.receiving.success.itemsSaved"));
      try {
        await loadReceipts(Number(warehouseId));
      } catch (refreshError: unknown) {
        toast.error(t("warehouses.receiving.errors.refreshReceipts", {
          error: getApiErrorMessage(
            refreshError,
            t("warehouses.receiving.errors.loadReceipts"),
          ),
        }));
      }
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.saveItems"),
      ));
    } finally {
      operationInProgressRef.current = false;
      setBusy(false);
    }
  };

  const changeExpense = (
    key: string,
    update: Partial<ReceiptExpenseDraft>,
  ) => {
    setExpenses((current) =>
      current.map((expense) => expense.key === key
        ? { ...expense, ...update }
        : expense),
    );
    setExpensesDirty(true);
  };

  const addReceiptExpense = () => {
    const selectedType = expenseTypeById.get(Number(newExpenseTypeId));
    if (!selectedType) return;
    const manualAllocations = Object.fromEntries(
      items.map((item) => [
        item.productId,
        "0",
      ]),
    );
    setExpenses((current) => [
      ...current,
      {
        key: createKey(),
        expenseTypeId: String(selectedType.id),
        amount: "0",
        allocationMethod: String(selectedType.defaultAllocationMethod),
        manualAllocations,
      },
    ]);
    setExpensesDirty(true);
  };

  const removeReceiptExpense = (key: string) => {
    setExpenses((current) => current.filter((expense) => expense.key !== key));
    setExpensesDirty(true);
  };

  const getExpenseType = (expense: ReceiptExpenseDraft) => {
    const expenseTypeId = Number(expense.expenseTypeId);
    const receiptExpense = receipt?.expenses.find(
      (item) =>
        String(item.id) === expense.key &&
        item.expenseTypeId === expenseTypeId,
    );
    if (receiptExpense) return receiptExpense;
    return expenseTypeById.get(expenseTypeId) ??
      receipt?.expenses.find((item) => String(item.id) === expense.key);
  };

  const getExpenseName = (expense: ReceiptExpenseDraft) => {
    const expenseType = getExpenseType(expense);
    if (!expenseType) return `#${expense.expenseTypeId}`;
    return "name" in expenseType
      ? expenseType.name
      : expenseType.expenseNameSnapshot;
  };

  const getExpenseMethod = (expense: ReceiptExpenseDraft) =>
    Number(expense.allocationMethod) as ExpenseAllocationMethod;

  const validateExpenses = (
    requireAllocationMeasures = false,
  ): WarehouseReceiptExpenseInput[] | null => {
    const payload: WarehouseReceiptExpenseInput[] = [];
    for (const [index, expense] of expenses.entries()) {
      const expenseTypeId = Number(expense.expenseTypeId);
      const amount = parseNumberInput(expense.amount);
      const allocationMethod = getExpenseMethod(expense);
      if (
        !Number.isSafeInteger(expenseTypeId) ||
        expenseTypeId <= 0 ||
        amount === null ||
        amount < 0 ||
        !allocationMethods.includes(allocationMethod)
      ) {
        toast.error(t("warehouses.receiving.errors.invalidExpense", {
          number: index + 1,
        }));
        return null;
      }
      if (
        requireAllocationMeasures &&
        (allocationMethod === 3 || allocationMethod === 4)
      ) {
        const missingNames = items
          .filter((item) => {
            const value = getProductMeasureValue(
              Number(item.productId),
              allocationMethod,
            );
            return value == null || value <= 0;
          })
          .map((item) => productLabel(Number(item.productId)));
        if (missingNames.length > 0) {
          toast.error(t("warehouses.receiving.errors.missingAllocationMeasures", {
            method: t(`warehouses.receiving.methods.${allocationMethod}`),
            products: missingNames.map((name) => `\n- ${name}`).join(""),
          }));
          return null;
        }
      }
      let manualAllocations: WarehouseReceiptExpenseInput["manualAllocations"] = null;
      if (allocationMethod === 6) {
        let allocationTotalCents = 0;
        const allocations = items.map((item) => {
          const allocation = parseNumberInput(
            expense.manualAllocations[item.productId] ?? "0",
          );
          if (allocation === null || allocation < 0) return null;
          allocationTotalCents += toCents(allocation);
          return {
            productId: Number(item.productId),
            amount: allocation,
          };
        });
        if (
          allocations.some((allocation) => allocation === null) ||
          allocationTotalCents !== toCents(amount)
        ) {
          const allocated = allocationTotalCents / 100;
          const remaining = amount - allocated;
          toast.error(t("warehouses.receiving.errors.manualAllocationMismatchDetailed", {
            number: index + 1,
            expense: formatAmd(amount),
            allocated: formatAmd(allocated),
            remaining: formatAmd(remaining),
          }));
          return null;
        }
        manualAllocations = allocations.filter(
          (allocation): allocation is NonNullable<typeof allocation> => allocation !== null,
        );
      }
      payload.push({
        expenseTypeId,
        amount,
        allocationMethod,
        manualAllocations,
      });
    }
    return payload;
  };

  const saveExpensesRequest = async (
    receiptId: number,
    payload: WarehouseReceiptExpenseInput[],
  ) => {
    const response = await warehouseReceivingService.replaceReceiptExpenses(receiptId, payload);
    setReceipt(response);
    setExpensesDirty(false);
    return response;
  };

  const saveExpenses = async () => {
    if (!receipt || !canEditReceipt || busy || operationInProgressRef.current) return;
    const payload = validateExpenses();
    if (!payload) return;
    operationInProgressRef.current = true;
    setBusy(true);
    try {
      const response = await saveExpensesRequest(receipt.id, payload);
      applyReceipt(response);
      toast.success(t("warehouses.receiving.success.expensesSaved"));
      try {
        await loadReceipts(Number(warehouseId));
      } catch (refreshError: unknown) {
        toast.error(t("warehouses.receiving.errors.refreshReceipts", {
          error: getApiErrorMessage(
            refreshError,
            t("warehouses.receiving.errors.loadReceipts"),
          ),
        }));
      }
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.saveExpenses"),
      ));
    } finally {
      operationInProgressRef.current = false;
      setBusy(false);
    }
  };

  const calculateReceipt = async () => {
    if (!receipt || isConfirmed || busy || operationInProgressRef.current) return;
    const itemsPayload = createItemsPayload();
    const expensesPayload = validateExpenses(true);
    if (!itemsPayload || !expensesPayload) return;
    if (itemsPayload.length === 0) {
      toast.error(t("warehouses.receiving.errors.itemsRequired"));
      return;
    }
    operationInProgressRef.current = true;
    setBusy(true);
    try {
      if (itemsDirty) {
        await saveItemsRequest(receipt.id, itemsPayload);
      }
      if (expensesDirty) {
        await saveExpensesRequest(receipt.id, expensesPayload);
      }
      const calculated = await warehouseReceivingService.calculateReceipt(receipt.id);
      applyReceipt(calculated);
      toast.success(t("warehouses.receiving.success.calculated"));
      try {
        await loadReceipts(Number(warehouseId));
      } catch (refreshError: unknown) {
        toast.error(t("warehouses.receiving.errors.refreshReceipts", {
          error: getApiErrorMessage(
            refreshError,
            t("warehouses.receiving.errors.loadReceipts"),
          ),
        }));
      }
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.calculate"),
      ));
    } finally {
      operationInProgressRef.current = false;
      setBusy(false);
    }
  };

  const confirmReceipt = async () => {
    if (
      !canApproveReceipt ||
      !receipt ||
      receipt.status !== 2 ||
      busy ||
      operationInProgressRef.current
    ) return;
    operationInProgressRef.current = true;
    setBusy(true);
    try {
      const confirmed = await warehouseReceivingService.confirmReceipt(receipt.id);
      applyReceipt(confirmed);
      setShowConfirmReceipt(false);
      toast.success(t("warehouses.receiving.success.confirmed"));
      try {
        await loadReceipts(Number(warehouseId));
      } catch (refreshError: unknown) {
        toast.error(t("warehouses.receiving.errors.refreshReceipts", {
          error: getApiErrorMessage(
            refreshError,
            t("warehouses.receiving.errors.loadReceipts"),
          ),
        }));
      }
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.confirm"),
      ));
    } finally {
      operationInProgressRef.current = false;
      setBusy(false);
    }
  };

  const approvePrices = async () => {
    if (
      !receipt ||
      receipt.status !== 3 ||
      !canManagePrices ||
      busy ||
      operationInProgressRef.current
    ) return;
    const productIds = approveMode === "all"
      ? null
      : selectedPriceProductIds.filter((productId) =>
          pendingPriceProposals.some((proposal) => proposal.productId === productId),
        );
    if (productIds && productIds.length === 0) return;
    operationInProgressRef.current = true;
    setBusy(true);
    try {
      await warehouseReceivingService.approvePriceProposals(receipt.id, productIds);
      setApproveMode(null);
      setSelectedPriceProductIds([]);
      toast.success(t("warehouses.receiving.success.pricesApproved"));
      try {
        applyReceipt(await warehouseReceivingService.getReceipt(receipt.id));
      } catch (refreshError: unknown) {
        toast.error(t("warehouses.receiving.errors.refreshReceiptDetails", {
          error: getApiErrorMessage(
            refreshError,
            t("warehouses.receiving.errors.loadReceipt"),
          ),
        }));
      }
      try {
        setPriceProposals(
          await warehouseReceivingService.getPriceProposals(receipt.id),
        );
      } catch (refreshError: unknown) {
        toast.error(getApiErrorMessage(
          refreshError,
          t("warehouses.receiving.errors.loadPriceProposals"),
        ));
      }
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.approvePrices"),
      ));
    } finally {
      operationInProgressRef.current = false;
      setBusy(false);
    }
  };

  const closeProductSettings = useCallback(() => {
    setProductSettingsProduct(null);
  }, []);

  const changePriceSelection = (productId: number, checked: boolean) => {
    setSelectedPriceProductIds((current) =>
      checked
        ? current.includes(productId) ? current : [...current, productId]
        : current.filter((id) => id !== productId),
    );
  };

  const changeExpenseType = (
    expense: ReceiptExpenseDraft,
    nextTypeId: string,
  ) => {
    const nextType = expenseTypeById.get(Number(nextTypeId));
    changeExpense(expense.key, {
      expenseTypeId: nextTypeId,
      allocationMethod: nextType
        ? String(nextType.defaultAllocationMethod)
        : expense.allocationMethod,
    });
  };

  const handleWarehouseChange = (nextWarehouseId: string) => {
    if (!discardChangesIfNeeded()) return;
    setSelectedProducts({});
    setSelectedCategoryId(null);
    setProductSearchQuery("");
    setProductSearchPageNumber(1);
    setWarehouseId(nextWarehouseId);
  };

  const getExpenseAllocationPreview = (expense: ReceiptExpenseDraft) => {
    if (items.length === 0) return [];
    const amount = parseNumberInput(expense.amount);
    if (amount === null || amount <= 0) return [];
    const method = getExpenseMethod(expense);

    if (method === 6) {
      return items.map((item) => ({
        productId: Number(item.productId),
        amount: parseNumberInput(expense.manualAllocations[item.productId] ?? "0") ?? 0,
      }));
    }

    if (method === 1) {
      return items.map((item) => ({
        productId: Number(item.productId),
        amount: amount / items.length,
      }));
    }

    const weights = items.map((item) => {
      const productId = Number(item.productId);
      if (method === 2) return Number(item.quantity) || 0;
      if (method === 3) {
        const receiptItem = receipt?.items.find((entry) => entry.productId === productId);
        const weightPerUnit = receiptItem?.weightKgSnapshot ??
          productReceivingSettings[productId]?.weightKg ??
          productById.get(productId)?.weightKg ??
          0;
        return (Number(item.quantity) || 0) * weightPerUnit;
      }
      if (method === 4) {
        const receiptItem = receipt?.items.find((entry) => entry.productId === productId);
        const volumePerUnit = receiptItem?.volumeSnapshot ??
          productReceivingSettings[productId]?.volume ??
          productById.get(productId)?.volume ??
          0;
        return (Number(item.quantity) || 0) * volumePerUnit;
      }
      if (method === 5) {
        const quantity = Number(item.quantity) || 0;
        const unitPrice = parseNumberInput(item.purchaseUnitPrice) ?? 0;
        return quantity * unitPrice;
      }
      return 0;
    });

    const totalWeight = method === 2
      ? items.reduce((total, item) => total + (Number(item.quantity) || 0), 0)
      : weights.reduce((total, weight) => total + weight, 0);
    if (totalWeight <= 0) return [];

    return items.map((item, index) => ({
      productId: Number(item.productId),
      amount: amount * (weights[index] / totalWeight),
    }));
  };

  const purchaseDraftTotal = items.reduce((total, item) => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = parseNumberInput(item.purchaseUnitPrice) ?? 0;
    return total + quantity * unitPrice;
  }, 0);
  const additionalExpenseDraftTotal = expenses.reduce(
    (total, expense) => total + (parseNumberInput(expense.amount) ?? 0),
    0,
  );
  const capitalizableExpenseTotal = receipt && receipt.status !== 1
    ? receipt.expenses
        .filter((expense) => expense.isCapitalizableSnapshot)
        .reduce((total, expense) => total + expense.amount, 0)
    : expenses.reduce((total, expense) => {
        const expenseType = getExpenseType(expense);
        const isCapitalizable =
          expenseType && "isCapitalizable" in expenseType
            ? expenseType.isCapitalizable
            : expenseType?.isCapitalizableSnapshot ?? false;
        if (!isCapitalizable) return total;
        return total + (parseNumberInput(expense.amount) ?? 0);
      }, 0);
  const nonCapitalizableExpenseTotal = Math.max(
    0,
    additionalExpenseDraftTotal - capitalizableExpenseTotal,
  );
  const activeReceipts = receipts.filter((item) => item.status !== 3);
  const confirmedReceipts = receipts.filter((item) => item.status === 3);

  const renderReceiptListItem = (item: WarehouseReceipt) => (
    <div
      key={item.id}
      className={`${styles.receiptListItem} ${receipt?.id === item.id ? styles.receiptListItemActive : ""}`}
    >
      <button
        type="button"
        className={styles.receiptListSelect}
        onClick={() => void openReceipt(item.id)}
        disabled={busy}
      >
        <span className={styles.receiptListTop}>
          <strong>#{item.id}</strong>
          <span className={`${styles.status} ${styles[`status${item.status}`]}`}>
            {t(`warehouses.receiving.statuses.${receiptStatusKey(item.status)}`)}
          </span>
        </span>
        <span>{new Date(item.receiptDate).toLocaleDateString()}</span>
        <span>{t("warehouses.receiving.listSummary", {
          items: item.items.length,
          landedCost: formatAmd(item.totalLandedCost),
        })}</span>
      </button>
      {canDeleteReceipt && (item.status === 1 || item.status === 2) && (
        <IconButton
          size="small"
          variant="secondary"
          className={styles.receiptDeleteButton}
          icon={<Trash2 size={16} aria-hidden="true" />}
          ariaLabel={t("warehouses.receiving.actions.deleteReceipt")}
          title={t("warehouses.receiving.actions.deleteReceipt")}
          disabled={busy}
          onClick={() => setReceiptToDelete(item)}
        />
      )}
    </div>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t("warehouses.receiving.eyebrow")}</p>
          <h1>{t("warehouses.receiving.title")}</h1>
          <p>{t("warehouses.receiving.description")}</p>
        </div>
      </header>

      <section className={styles.toolbar}>
        {userRole === "warehouse" ? (
          <strong>
            {warehouses.find((warehouse) => String(warehouse.id) === warehouseId)?.code ??
              (warehouseId ? `#${warehouseId}` : t("warehouses.receiving.warehouseNotAssigned"))}
          </strong>
        ) : (
          <Select
            label={t("warehouses.form.warehouse")}
            value={warehouseId}
            disabled={busy || newReceiptLoading || warehouses.length === 0}
            onChange={(event) => handleWarehouseChange(event.target.value)}
          >
            <option value="">{t("warehouses.form.selectWarehouse")}</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
            ))}
          </Select>
        )}
        {receipt && (
          <>
            <TextField
              type="date"
              label={t("warehouses.receiving.fields.receiptDate")}
              value={receiptDate}
              onChange={(event) => setReceiptDate(event.target.value)}
              disabled={newReceiptLoading || busy}
            />
            {canCreateReceipt && (
              <Button
                type="button"
                onClick={() => void createReceipt()}
                disabled={!warehouseId || !receiptDate || newReceiptLoading || busy}
              >
                <Plus size={16} aria-hidden="true" />
                {newReceiptLoading
                  ? t("warehouses.receiving.actions.creating")
                  : t("warehouses.receiving.actions.newReceipt")}
              </Button>
            )}
          </>
        )}
      </section>

      {receipt && (
        <>
          <div className={styles.receiptHeading}>
            <div>
              <p className={styles.eyebrow}>
                {t("warehouses.receiving.receiptNumber", { id: receipt.id })}
              </p>
              <h2>{new Date(receipt.receiptDate).toLocaleDateString()}</h2>
            </div>
            <span className={`${styles.status} ${styles[`status${receipt.status}`]}`}>
              {t(`warehouses.receiving.statuses.${receiptStatusKey(receipt.status)}`)}
            </span>
          </div>
          <nav
            className={styles.processSteps}
            aria-label={t("warehouses.receiving.processSteps.label")}
          >
            {[
              { step: 1 as const, label: "products" },
              { step: 2 as const, label: "pricing" },
              { step: 3 as const, label: "expenses" },
              { step: 4 as const, label: "review" },
            ].map(({ step, label }) => {
              const isActive = activeStep === step;
              const isComplete =
                (step < 4 && receipt.status >= 2) ||
                (step === 4 && receipt.status === 3);
              return (
                <button
                  type="button"
                  key={step}
                  className={
                    isActive
                      ? styles.processStepActive
                      : isComplete
                        ? styles.processStepComplete
                        : styles.processStep
                  }
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => setActiveStep(step)}
                  disabled={busy}
                >
                  <span className={styles.processStepNumber}>
                    {isComplete ? <Check size={15} aria-hidden="true" /> : step}
                  </span>
                  <span>
                    <strong>{t(`warehouses.receiving.processSteps.${label}.title`)}</strong>
                    <small>{t(`warehouses.receiving.processSteps.${label}.description`)}</small>
                  </span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {receipt ? (
      <div className={styles.workspace}>
        <aside
          className={`${styles.receiptList} ${receiptsExpanded ? "" : styles.receiptListCollapsed}`}
        >
          <div className={styles.receiptListHeader}>
            {receiptsExpanded && <h2>{t("warehouses.receiving.receipts")}</h2>}
            <Button
              type="button"
              size="small"
              variant="secondary"
              aria-label={t("warehouses.receiving.actions.toggleReceipts")}
              aria-expanded={receiptsExpanded}
              aria-controls="warehouse-receipt-list"
              onClick={() => setReceiptsExpanded((expanded) => !expanded)}
            >
              {receiptsExpanded
                ? <ChevronLeft size={16} aria-hidden="true" />
                : <ChevronRight size={16} aria-hidden="true" />}
              <span className={receiptsExpanded ? "" : styles.visuallyHidden}>
                {t("warehouses.receiving.receipts")}
              </span>
            </Button>
          </div>
          {receiptsExpanded && (
            <div id="warehouse-receipt-list">
              <div className={styles.receiptListStatus}>
                {receiptsLoading && <span>{t("common.loading")}</span>}
              </div>
              {!receiptsLoading && receipts.length === 0 ? (
                <p className={styles.emptyState}>{t("warehouses.receiving.noReceipts")}</p>
              ) : (
                <div className={styles.receiptListItems}>
                  {receipts.map(renderReceiptListItem)}
                </div>
              )}
            </div>
          )}
        </aside>

        <section className={styles.receiptContent}>
          {!receipt ? (
            <div className={styles.emptyState}>{t("warehouses.receiving.selectReceipt")}</div>
          ) : (
            <>
              {hasUnsavedChanges && (
                <p className={styles.dirtyNotice} role="status">
                  <AlertTriangle size={16} aria-hidden="true" />
                  {t("warehouses.receiving.unsavedChanges")}
                </p>
              )}

              {activeStep === 1 && (
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <h3>{t("warehouses.receiving.itemsTitle")}</h3>
                </div>

                {isConfirmed && (
                  <p className={styles.readOnlyNotice} role="status">
                    {t("warehouses.receiving.confirmedReadOnly")}
                  </p>
                )}
                {!isConfirmed && (
                <div className={styles.productPicker}>
                  <aside className={styles.categoryTreePanel}>
                    <h4>{t("warehouses.receiving.productSelection.categoriesTitle")}</h4>
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      className={`${styles.allCategoriesButton} ${selectedCategoryId === null ? styles.categorySelected : ""}`}
                      aria-pressed={selectedCategoryId === null}
                      onClick={() => changeSelectedCategory(null)}
                      disabled={!canEditReceipt || busy}
                    >
                      {t("warehouses.receiving.productSelection.allCategories")}
                    </Button>

                    {categoryTreeLoading ? (
                      <p className={styles.categoryTreeMessage} role="status">
                        {t("common.loading")}
                      </p>
                    ) : categoryTreeError ? (
                      <div className={styles.categoryTreeError} role="alert">
                        <span>{categoryTreeError}</span>
                        <Button
                          type="button"
                          size="small"
                          variant="secondary"
                          onClick={retryCategoryTree}
                          disabled={!canEditReceipt || busy}
                        >
                          {t("warehouses.receiving.productSelection.retry")}
                        </Button>
                      </div>
                    ) : categoryTree.length > 0 ? (
                      <ul className={styles.categoryTreeList}>
                        {categoryTree.map((category) => (
                          <CategoryTreeItem
                            key={category.id}
                            category={category}
                            selectedCategoryId={selectedCategoryId}
                            expandedCategoryIds={expandedCategoryIds}
                            onToggle={toggleCategoryExpanded}
                            onSelect={changeSelectedCategory}
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className={styles.categoryTreeMessage}>
                        {t("warehouses.receiving.productSelection.noCategories")}
                      </p>
                    )}
                  </aside>

                  <div className={styles.productCatalogMain}>
                  <div className={styles.productSearchToolbar}>
                    <div className={styles.productSearchInput}>
                      <Search size={18} aria-hidden="true" />
                      <TextField
                        type="search"
                        label={t("warehouses.receiving.productSelection.searchLabel")}
                        placeholder={t("warehouses.receiving.productSelection.searchPlaceholder")}
                        value={productSearchQuery}
                        onChange={(event) => changeProductSearch(event.target.value)}
                        disabled={!canEditReceipt || busy}
                      />
                    </div>
                    <div className={styles.productSearchActions}>
                      <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        onClick={selectCurrentProductResults}
                        disabled={
                          !canEditReceipt ||
                          busy ||
                          productSearchLoading ||
                          !productSearchPage?.results.length
                        }
                      >
                        {t("warehouses.receiving.productSelection.selectPage")}
                      </Button>
                      <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        onClick={() => setSelectedProducts({})}
                        disabled={Object.keys(selectedProducts).length === 0 || busy}
                      >
                        {t("warehouses.receiving.productSelection.clearSelection")}
                      </Button>
                    </div>
                  </div>

                  <div className={styles.productSearchSummary}>
                    <span>
                      {t("warehouses.receiving.productSelection.selectedCount", {
                        count: Object.keys(selectedProducts).length,
                      })}
                    </span>
                    {productSearchPage && (
                      <span>
                        {t("warehouses.receiving.productSelection.pageSummary", {
                          page: productSearchPage.page,
                          totalPages: Math.max(productSearchPage.totalPages, 1),
                          totalItems: productSearchPage.totalItems,
                        })}
                      </span>
                    )}
                  </div>

                  {Object.keys(selectedProducts).length > 0 && (
                    <div className={styles.selectedProducts}>
                      {Object.values(selectedProducts).map((product) => (
                        <span className={styles.selectedProduct} key={product.id}>
                          <span>{product.name} · {product.code}</span>
                          <IconButton
                            size="small"
                            variant="secondary"
                            icon={<X size={14} aria-hidden="true" />}
                            ariaLabel={t("warehouses.receiving.productSelection.removeSelected", {
                              product: product.name,
                            })}
                            onClick={() => removeSelectedProduct(product.id)}
                            disabled={busy}
                          />
                        </span>
                      ))}
                    </div>
                  )}

                  <div className={styles.productSearchResults} aria-live="polite">
                    {productSearchLoading ? (
                      <p className={styles.emptyState} role="status">
                        {t("common.loading")}
                      </p>
                    ) : productSearchError ? (
                      <div className={styles.productSearchError} role="alert">
                        <span>{productSearchError}</span>
                        <Button
                          type="button"
                          size="small"
                          variant="secondary"
                          onClick={() => setProductSearchRetry((retry) => retry + 1)}
                        >
                          {t("warehouses.receiving.productSelection.retry")}
                        </Button>
                      </div>
                    ) : productSearchPage?.results.length ? (
                      productSearchPage.results.map((product) => {
                        const category = product.categoryPath?.trim()
                          ? product.categoryPath
                          : product.categoryName;
                        const alreadyAdded = items.some(
                          (item) => Number(item.productId) === product.id,
                        );
                        return (
                          <div className={styles.productResult} key={product.id}>
                            <Checkbox
                              checked={!!selectedProducts[product.id]}
                              onCheckedChange={(checked) =>
                                toggleProductSelection(product, checked)
                              }
                              aria-label={t("warehouses.receiving.productSelection.selectProduct", {
                                product: product.name,
                              })}
                              disabled={!canEditReceipt || busy}
                            />
                            <ProductImage
                              className={styles.productResultImage}
                              productId={product.id}
                              imageUrl={product.imageUrl}
                              alt={product.name}
                              fallbackToProductEndpoint={Boolean(product.imageUrl?.trim())}
                            />
                            <span className={styles.productResultDetails}>
                              <span className={styles.productResultTop}>
                                <strong>{product.name}</strong>
                                {alreadyAdded && (
                                  <span className={styles.productAlreadyAdded}>
                                    {t("warehouses.receiving.productSelection.alreadyAdded")}
                                  </span>
                                )}
                              </span>
                              <span className={styles.productIdentifiers}>
                                <span>
                                  {t("warehouses.receiving.productSelection.code")}: {product.code || "—"}
                                </span>
                                <span>
                                  {t("warehouses.receiving.productSelection.sku")}: {product.sku || "—"}
                                </span>
                              </span>
                              {category && (
                                <span className={styles.productCategory}>{category}</span>
                              )}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <p className={styles.emptyState}>
                        {t("warehouses.receiving.productSelection.noResults")}
                      </p>
                    )}
                  </div>

                  <div className={styles.productPagination}>
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => changeProductPage(productSearchPageNumber - 1)}
                      disabled={
                        productSearchLoading ||
                        !productSearchPage ||
                        productSearchPageNumber <= 1
                      }
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                      {t("warehouses.receiving.productSelection.previousPage")}
                    </Button>
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => changeProductPage(productSearchPageNumber + 1)}
                      disabled={
                        productSearchLoading ||
                        !productSearchPage ||
                        productSearchPageNumber >= productSearchPage.totalPages
                      }
                    >
                      {t("warehouses.receiving.productSelection.nextPage")}
                      <ChevronRight size={15} aria-hidden="true" />
                    </Button>
                  </div>

                  <div className={styles.productPickerFooter}>
                    <Button
                      type="button"
                      onClick={addSelectedProducts}
                      disabled={
                        !canEditReceipt ||
                        busy ||
                        addingSelectedProducts ||
                        Object.keys(selectedProducts).length === 0
                      }
                    >
                      <Plus size={15} aria-hidden="true" />
                      {t("warehouses.receiving.productSelection.addSelected")}
                    </Button>
                  </div>
                </div>
                </div>
                )}

              </section>
              )}

              {activeStep === 2 && (
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <h3>{t("warehouses.receiving.processSteps.pricing.title")}</h3>
                  <span>
                    {t("warehouses.receiving.receiptItemCount", { count: items.length })}
                  </span>
                </div>

                {isConfirmed && (
                  <p className={styles.readOnlyNotice} role="status">
                    {t("warehouses.receiving.confirmedReadOnly")}
                  </p>
                )}

                <div className={styles.itemsTableWrap}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>{t("warehouses.receiving.columns.product")}</th>
                        <th>{t("warehouses.receiving.columns.quantity")}</th>
                        <th>{t("warehouses.receiving.columns.purchaseUnitPrice")}</th>
                        <th>{t("warehouses.receiving.columns.purchaseTotal")}</th>
                        {canEditReceipt && <th aria-label={t("common.actions")} />}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const product = productById.get(Number(item.productId));
                        const receiptItem = receipt.items.find(
                          (entry) => entry.productId === Number(item.productId),
                        );
                        const weightSnapshot = receiptItem?.weightKgSnapshot;
                        const volumeSnapshot = receiptItem?.volumeSnapshot;
                        const purchaseUnitPrice = parseNumberInput(item.purchaseUnitPrice) ?? 0;
                        const quantity = Number(item.quantity) || 0;
                        return (
                          <tr key={item.key}>
                            <td>
                              <div className={styles.productNameActions}>
                                <strong>{productLabel(Number(item.productId))}</strong>
                                {canEditReceipt && canManagePrices && product && (
                                  <IconButton
                                    size="small"
                                    variant="secondary"
                                    className={styles.priceSettingsButton}
                                    icon={<DollarSign size={16} aria-hidden="true" />}
                                    ariaLabel={t("warehouses.receiving.actions.costSettings")}
                                    title={t("warehouses.receiving.actions.costSettings")}
                                    onClick={() => setProductSettingsProduct(product)}
                                    disabled={busy}
                                  />
                                )}
                              </div>
                              {(weightSnapshot != null || volumeSnapshot != null) && (
                                <small>
                                  {weightSnapshot != null &&
                                    t("warehouses.receiving.weightSnapshot", {
                                      weight: weightSnapshot,
                                    })}
                                  {weightSnapshot != null && volumeSnapshot != null && " · "}
                                  {volumeSnapshot != null &&
                                    t("warehouses.receiving.volumeSnapshot", {
                                      volume: volumeSnapshot,
                                    })}
                                </small>
                              )}
                            </td>
                            <td>
                              <TextField
                                type="number"
                                min="1"
                                step="1"
                                value={item.quantity}
                                onChange={(event) =>
                                  changeReceiptItem(item.key, "quantity", event.target.value)
                                }
                                disabled={!canEditReceipt || busy}
                              />
                            </td>
                            <td>
                              <TextField
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.purchaseUnitPrice}
                                suffix="AMD"
                                onChange={(event) =>
                                  changeReceiptItem(item.key, "purchaseUnitPrice", event.target.value)
                                }
                                disabled={!canEditReceipt || busy}
                              />
                            </td>
                            <td>{formatAmd(quantity * purchaseUnitPrice)}</td>
                            {canEditReceipt && (
                              <td>
                                <Button
                                  type="button"
                                  size="small"
                                  variant="danger"
                                  className={styles.iconButton}
                                  aria-label={t("warehouses.receiving.actions.removeItem")}
                                  onClick={() => removeReceiptItem(item.key)}
                                  disabled={busy}
                                >
                                  <Trash2 size={14} aria-hidden="true" />
                                </Button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={4 + Number(canEditReceipt)}>
                            {t("warehouses.receiving.noItems")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {canEditReceipt && (
                  <div className={styles.panelActions}>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void saveItems()}
                      disabled={busy || !itemsDirty}
                    >
                      <Save size={15} aria-hidden="true" />
                      {t("warehouses.receiving.actions.saveItems")}
                    </Button>
                  </div>
                )}
              </section>
              )}

              {activeStep === 3 && (
              <section className={styles.panel}>
                {isConfirmed && (
                  <p className={styles.readOnlyNotice} role="status">
                    {t("warehouses.receiving.confirmedReadOnly")}
                  </p>
                )}
                <div className={styles.sectionHeading}>
                  <h3>{t("warehouses.receiving.expensesTitle")}</h3>
                  {expenseTypesLoading && <span>{t("common.loading")}</span>}
                  {canEditReceipt && expenseTypes.length > 0 && (
                    <div className={styles.addItemControl}>
                      <Select
                        aria-label={t("warehouses.receiving.selectExpenseType")}
                        value={newExpenseTypeId}
                        onChange={(event) => setNewExpenseTypeId(event.target.value)}
                        disabled={busy}
                      >
                        {expenseTypes.map((expenseType) => (
                          <option key={expenseType.id} value={expenseType.id}>
                            {expenseType.name}
                          </option>
                        ))}
                      </Select>
                      <Button
                        type="button"
                        size="small"
                        onClick={addReceiptExpense}
                        disabled={
                          !canEditReceipt ||
                          busy ||
                          expenseTypesLoading ||
                          !newExpenseTypeId
                        }
                      >
                        <Plus size={14} aria-hidden="true" />
                        {t("common.add")}
                      </Button>
                    </div>
                  )}
                </div>

                {!expenseTypesLoading && expenseTypes.length === 0 && (
                  <div className={styles.expenseTypeNotice}>
                    <p>
                      {t(canManagePrices
                        ? "warehouses.receiving.noExpenseTypesAdmin"
                        : "warehouses.receiving.noExpenseTypesWarehouse")}
                    </p>
                    {canManagePrices && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          if (discardChangesIfNeeded()) {
                            navigate("/warehouses/expense-types");
                          }
                        }}
                      >
                        {t("warehouses.receiving.manageExpenseTypes")}
                      </Button>
                    )}
                  </div>
                )}

                {expenses.length === 0 ? (
                  <p className={styles.emptyState}>{t("warehouses.receiving.noExpenses")}</p>
                ) : (
                  <div className={styles.expenseList}>
                    {expenses.map((expense) => {
                      const method = getExpenseMethod(expense);
                      const expenseType = getExpenseType(expense);
                      const expenseAmount = parseNumberInput(expense.amount) ?? 0;
                      const isCapitalizable =
                        expenseType && "isCapitalizable" in expenseType
                          ? expenseType.isCapitalizable
                          : expenseType?.isCapitalizableSnapshot ?? false;
                      const measureWarnings = items.filter((item) => {
                        const productId = Number(item.productId);
                        if (method !== 3 && method !== 4) return false;
                        const value = getProductMeasureValue(productId, method);
                        return value == null || value <= 0;
                      });
                      const manualTotal = items.reduce((total, item) => {
                        const amount = parseNumberInput(
                          expense.manualAllocations[item.productId] ?? "0",
                        );
                        return total + (amount === null ? 0 : amount);
                      }, 0);
                      const allocationPreview = getExpenseAllocationPreview(expense);
                      return (
                        <article className={styles.expenseCard} key={expense.key}>
                          <div className={styles.expenseHeading}>
                            <div>
                              <strong>{getExpenseName(expense)}</strong>
                              <span className={isCapitalizable ? styles.capitalizable : styles.nonCapitalizable}>
                                {isCapitalizable
                                  ? t("warehouses.receiving.capitalizable")
                                  : t("warehouses.receiving.nonCapitalizable")}
                              </span>
                            </div>
                            {canEditReceipt && (
                              <Button
                                type="button"
                                size="small"
                                variant="danger"
                                className={styles.iconButton}
                                aria-label={t("warehouses.receiving.actions.removeExpense")}
                                onClick={() => removeReceiptExpense(expense.key)}
                                disabled={busy}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                          <div className={styles.expenseFields}>
                            <Select
                              label={t("warehouses.receiving.fields.expenseType")}
                              value={expense.expenseTypeId}
                              onChange={(event) => changeExpenseType(expense, event.target.value)}
                              disabled={!canEditReceipt || busy}
                            >
                              {expenseType && !expenseTypeById.has(Number(expense.expenseTypeId)) && (
                                <option value={expense.expenseTypeId}>
                                  {getExpenseName(expense)}
                                </option>
                              )}
                              {expenseTypes.map((type) => (
                                <option key={type.id} value={type.id}>{type.name}</option>
                              ))}
                            </Select>
                            <TextField
                              type="number"
                              min="0"
                              step="0.01"
                              label={t("warehouses.receiving.fields.amount")}
                              suffix="AMD"
                              value={expense.amount}
                              onChange={(event) =>
                                changeExpense(expense.key, { amount: event.target.value })
                              }
                              disabled={!canEditReceipt || busy}
                            />
                            <Select
                              label={t("warehouses.receiving.fields.allocationMethod")}
                              value={expense.allocationMethod}
                              onChange={(event) =>
                                changeExpense(expense.key, {
                                  allocationMethod: event.target.value,
                                })
                              }
                              disabled={!canEditReceipt || busy}
                            >
                              {allocationMethods.map((allocationMethod) => (
                                <option key={allocationMethod} value={allocationMethod}>
                                  {t(`warehouses.receiving.methods.${allocationMethod}`)}
                                </option>
                              ))}
                            </Select>
                          </div>

                          <AllocationMethodHelp method={method} />

                          {method !== 6 && allocationPreview.length > 0 && (
                            <details className={styles.allocationPreviewDetails}>
                              <summary>{t("warehouses.receiving.preview.show")}</summary>
                              <div className={styles.allocationPreview}>
                                <div className={styles.previewHeading}>
                                  <strong>{t("warehouses.receiving.preview.title")}</strong>
                                  <span>{t("warehouses.receiving.preview.beforeCalculate")}</span>
                                </div>
                                {allocationPreview.map((allocation) => (
                                  <div key={allocation.productId} className={styles.previewRow}>
                                    <span>{productLabel(allocation.productId)}</span>
                                    <strong>{formatAmd(allocation.amount)}</strong>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}

                          {!isCapitalizable && (
                            <p className={styles.nonCapitalizableNote}>
                              {t("warehouses.receiving.nonCapitalizableHint")}
                            </p>
                          )}

                          {(method === 3 || method === 4) && (
                            <div className={measureWarnings.length ? styles.measureWarning : styles.measureReady}>
                              {measureWarnings.length ? (
                                <>
                                  <AlertTriangle size={15} aria-hidden="true" />
                                  <span>
                                    {t("warehouses.receiving.missingMeasures", {
                                      method: t(`warehouses.receiving.methods.${method}`),
                                    })}
                                  </span>
                                  <div className={styles.measureWarningProducts}>
                                    {measureWarnings.map((item) => {
                                      const product = productById.get(Number(item.productId));
                                      return (
                                        <div className={styles.measureWarningProduct} key={item.key}>
                                          <span>{productLabel(Number(item.productId))}</span>
                                          {canEditReceipt && canManagePrices && product && (
                                            <Button
                                              type="button"
                                              size="small"
                                              variant="secondary"
                                              onClick={() => setProductSettingsProduct(product)}
                                              disabled={busy}
                                            >
                                              {t("warehouses.receiving.actions.fillProductData")}
                                            </Button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </>
                              ) : (
                                <span>{t("warehouses.receiving.measureReady")}</span>
                              )}
                            </div>
                          )}

                          {method === 6 && (
                            <div className={styles.manualAllocation}>
                              <strong>{t("warehouses.receiving.manualAllocationTitle")}</strong>
                              {items.map((item) => (
                                <div className={styles.manualAllocationRow} key={item.key}>
                                  <span>{productLabel(Number(item.productId))}</span>
                                  <TextField
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    suffix="AMD"
                                    aria-label={t("warehouses.receiving.manualAllocationFor", {
                                      product: productLabel(Number(item.productId)),
                                    })}
                                    value={expense.manualAllocations[item.productId] ?? "0"}
                                    onChange={(event) =>
                                      changeExpense(expense.key, {
                                        manualAllocations: {
                                          ...expense.manualAllocations,
                                          [item.productId]: event.target.value,
                                        },
                                      })
                                    }
                                    disabled={!canEditReceipt || busy}
                                  />
                                </div>
                              ))}
                              <div className={styles.manualSummary}>
                                <span>{t("warehouses.receiving.manualAllocated")}: {formatAmd(manualTotal)}</span>
                                <span>{t("warehouses.receiving.expenseAmount")}: {formatAmd(expenseAmount)}</span>
                                <strong className={
                                  toCents(manualTotal) === toCents(expenseAmount)
                                    ? styles.manualBalanced
                                    : styles.manualUnbalanced
                                }>
                                  {toCents(manualTotal) === toCents(expenseAmount)
                                    ? t("warehouses.receiving.manualAllocationReady")
                                    : manualTotal > expenseAmount
                                      ? t("warehouses.receiving.manualOverBy", {
                                          amount: formatAmd(manualTotal - expenseAmount),
                                        })
                                      : t("warehouses.receiving.manualRemaining", {
                                          amount: formatAmd(expenseAmount - manualTotal),
                                        })}
                                </strong>
                              </div>
                            </div>
                          )}

                          {receipt.status !== 1 && (
                            <details className={styles.allocations}>
                              <summary>{t("warehouses.receiving.finalAllocations")}</summary>
                              {receipt.expenses
                                .find((entry) => String(entry.id) === expense.key)
                                ?.allocations.map((allocation) => (
                                  <span key={allocation.productId}>
                                    {productLabel(allocation.productId)}: {formatAmd(allocation.amount)}
                                  </span>
                                ))}
                            </details>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

                {canEditReceipt && (
                  <div className={styles.panelActions}>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void saveExpenses()}
                      disabled={busy || !expensesDirty}
                    >
                      <Save size={15} aria-hidden="true" />
                      {t("warehouses.receiving.actions.saveExpenses")}
                    </Button>
                  </div>
                )}
              </section>
              )}

              {activeStep === 4 && (
              <>
              <section className={styles.summaryPanel}>
                <h3>{t("warehouses.receiving.totals")}</h3>
                <div className={styles.reviewTotals}>
                  <div>
                    <span>{t("warehouses.receiving.totalPurchaseAmount")}</span>
                    <strong>{formatAmd(purchaseDraftTotal)}</strong>
                  </div>
                  <div>
                    <span>{t("warehouses.receiving.totalAdditionalExpenses")}</span>
                    <strong>{formatAmd(additionalExpenseDraftTotal)}</strong>
                  </div>
                  <div>
                    <span>{t("warehouses.receiving.capitalizableExpenses")}</span>
                    <strong>{formatAmd(capitalizableExpenseTotal)}</strong>
                  </div>
                  <div>
                    <span>
                      {hasUnsavedChanges
                        ? t("warehouses.receiving.lastCalculatedTotal")
                        : t("warehouses.receiving.totalLandedCost")}
                    </span>
                    <strong>{formatAmd(receipt.totalLandedCost)}</strong>
                  </div>
                </div>
                <details className={styles.reviewBreakdown}>
                  <summary>{t("warehouses.receiving.reviewCostDetails")}</summary>
                  <div className={styles.reviewBreakdownGrid}>
                    <span>{t("warehouses.receiving.nonCapitalizableExpenses")}</span>
                    <strong>{formatAmd(nonCapitalizableExpenseTotal)}</strong>
                    <span>{t("warehouses.receiving.totalQuantity")}</span>
                    <strong>
                      {items.reduce((total, item) => total + (Number(item.quantity) || 0), 0)}
                    </strong>
                  </div>
                  <small>{t("warehouses.receiving.totalCostExplanation")}</small>
                </details>
              </section>

              {receipt.status !== 1 && receipt.items.length > 0 && (
                <section className={styles.panel}>
                  <div className={styles.sectionHeading}>
                    <h3>{t("warehouses.receiving.costResults")}</h3>
                  </div>
                  <div className={styles.resultItems}>
                    {receipt.items.map((item) => (
                      <details className={styles.resultItem} key={item.id}>
                        <summary>
                          <span className={styles.resultProduct}>
                            <strong>{productLabel(item.productId)}</strong>
                            <small>
                              {t("warehouses.receiving.columns.quantity")}: {item.quantity}
                            </small>
                          </span>
                          <span className={styles.resultPrices}>
                            <span>
                              <small>{t("warehouses.receiving.columns.landedUnitCost")}</small>
                              <strong>{formatAmd(item.landedUnitCost)}</strong>
                            </span>
                            <span>
                              <small>{t("warehouses.receiving.columns.proposedPrice")}</small>
                              <strong>
                                {item.proposedSalePrice == null
                                  ? t("warehouses.receiving.noPriceProposal")
                                  : formatAmd(item.proposedSalePrice)}
                              </strong>
                            </span>
                          </span>
                        </summary>
                        <div className={styles.resultItemDetails}>
                          <span>{t("warehouses.receiving.columns.purchaseUnitPrice")}</span>
                          <strong>{formatAmd(item.purchaseUnitPrice)}</strong>
                          <span>{t("warehouses.receiving.columns.purchaseTotal")}</span>
                          <strong>{formatAmd(item.purchaseTotal)}</strong>
                          <span>{t("warehouses.receiving.columns.allocatedCapitalizable")}</span>
                          <strong>{formatAmd(item.allocatedExpensesTotal)}</strong>
                          <span>{t("warehouses.receiving.columns.landedCost")}</span>
                          <strong>{formatAmd(item.landedCostTotal)}</strong>
                          <span>{t("warehouses.receiving.columns.markup")}</span>
                          <strong>
                            {item.markupPercentageSnapshot == null
                              ? "—"
                              : `${item.markupPercentageSnapshot}%`}
                          </strong>
                          {receipt.expenses.filter(
                            (expense) => expense.isCapitalizableSnapshot,
                          ).map((expense) => {
                            const allocation = expense.allocations.find(
                              (entry) => entry.productId === item.productId,
                            );
                            return allocation ? (
                              <div className={styles.resultAllocation} key={expense.id}>
                                <span>{expense.expenseNameSnapshot}</span>
                                <strong>{formatAmd(allocation.amount)}</strong>
                              </div>
                            ) : null;
                          })}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              )}
              {receipt.status === 1 && (
                <p className={styles.infoNotice}>
                  {t("warehouses.receiving.calculateToSeeResults")}
                </p>
              )}

              {(canEditReceipt || canApproveCurrentReceipt) && (
                <div className={styles.receiptActions}>
                  {canApproveCurrentReceipt && (
                    <Button
                      type="button"
                      onClick={() => setShowConfirmReceipt(true)}
                      disabled={busy || hasUnsavedChanges}
                    >
                      <Check size={16} aria-hidden="true" />
                      {t("warehouses.receiving.actions.confirm")}
                    </Button>
                  )}
                  {canEditReceipt && (
                    <Button
                      type="button"
                      variant={receipt.status === 2 ? "secondary" : undefined}
                      onClick={() => void calculateReceipt()}
                      disabled={busy || items.length === 0}
                    >
                      <Calculator size={16} aria-hidden="true" />
                      {busy
                        ? t("common.loading")
                        : t("warehouses.receiving.actions.calculate")}
                    </Button>
                  )}
                </div>
              )}

              {receipt.status === 3 && (
                <section className={styles.panel}>
                  <div className={styles.sectionHeading}>
                    <h3>{t("warehouses.receiving.priceProposalsTitle")}</h3>
                    {priceProposalsLoading && <span>{t("common.loading")}</span>}
                    {canManagePrices && pendingPriceProposals.length > 0 && (
                      <div className={styles.panelActions}>
                        <Button
                          type="button"
                          size="small"
                          onClick={() => setApproveMode("all")}
                          disabled={busy}
                        >
                          {t("warehouses.receiving.actions.approveAll")}
                        </Button>
                        <Button
                          type="button"
                          size="small"
                          variant="secondary"
                          onClick={() => setApproveMode("selected")}
                          disabled={busy || selectedPriceProductIds.length === 0}
                        >
                          {t("warehouses.receiving.actions.approveSelected", {
                            count: selectedPriceProductIds.length,
                          })}
                        </Button>
                      </div>
                    )}
                  </div>
                  <p className={styles.infoNotice}>
                    {t("warehouses.receiving.priceProposalHint")}
                  </p>
                  {priceProposals.length === 0 && !priceProposalsLoading ? (
                    <p className={styles.emptyState}>
                      {t("warehouses.receiving.noPriceProposals")}
                    </p>
                  ) : (
                    <div className={styles.tableWrap}>
                      <table className={styles.dataTable}>
                        <thead>
                          <tr>
                            {canManagePrices && <th />}
                            <th>{t("warehouses.receiving.columns.product")}</th>
                            <th>{t("warehouses.receiving.columns.currentPrice")}</th>
                            <th>{t("warehouses.receiving.columns.proposedPrice")}</th>
                            <th>{t("warehouses.receiving.columns.markup")}</th>
                            <th>{t("warehouses.receiving.columns.landedUnitCost")}</th>
                            <th>{t("warehouses.receiving.columns.priceApproval")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {priceProposals.map((proposal) => {
                            const item = receipt.items.find(
                              (entry) => entry.productId === proposal.productId,
                            );
                            const isPending =
                              proposal.proposedSalePrice !== null &&
                              item?.approvedSalePrice == null;
                            return (
                              <tr key={proposal.productId}>
                                {canManagePrices && (
                                  <td>
                                    {isPending && (
                                      <input
                                        type="checkbox"
                                        checked={selectedPriceProductIds.includes(proposal.productId)}
                                        onChange={(event) =>
                                          changePriceSelection(
                                            proposal.productId,
                                            event.target.checked,
                                          )
                                        }
                                        disabled={busy}
                                        aria-label={t("warehouses.receiving.selectPriceProposal", {
                                          product: productLabel(proposal.productId),
                                        })}
                                      />
                                    )}
                                  </td>
                                )}
                                <td>{productLabel(proposal.productId)}</td>
                                <td>{formatAmd(proposal.currentSellingPrice)}</td>
                                <td>
                                  {proposal.proposedSalePrice == null
                                    ? t("warehouses.receiving.noPriceProposal")
                                    : formatAmd(proposal.proposedSalePrice)}
                                </td>
                                <td>
                                  {proposal.markupPercentage == null
                                    ? "—"
                                    : `${proposal.markupPercentage}%`}
                                </td>
                                <td>{formatAmd(proposal.landedUnitCost)}</td>
                                <td>
                                  {proposal.proposedSalePrice == null
                                    ? t("warehouses.receiving.noPriceProposal")
                                    : item?.approvedSalePrice != null
                                      ? t("warehouses.receiving.priceApproved")
                                      : t("warehouses.receiving.pricePending")}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
              </>
              )}

              <div
                className={styles.quickSummary}
                aria-label={t("warehouses.receiving.totals")}
              >
                <div>
                  <span>{t("warehouses.receiving.totalPurchaseAmount")}</span>
                  <strong>{formatAmd(purchaseDraftTotal)}</strong>
                </div>
                <div>
                  <span>{t("warehouses.receiving.totalAdditionalExpenses")}</span>
                  <strong>{formatAmd(additionalExpenseDraftTotal)}</strong>
                </div>
                <div>
                  <span>
                    {hasUnsavedChanges
                      ? t("warehouses.receiving.lastCalculatedTotal")
                      : t("warehouses.receiving.totalLandedCost")}
                  </span>
                  <strong>{formatAmd(receipt.totalLandedCost)}</strong>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      ) : (
        <section className={styles.receiptStart}>
          <header className={styles.receiptStartHeader}>
            <div>
              <h2>{t("warehouses.receiving.receiptStart.title")}</h2>
              <p>{t("warehouses.receiving.receiptStart.description")}</p>
            </div>
          </header>
          <div className={styles.receiptStartGrid}>
            <section className={styles.receiptStartExisting}>
              <div className={styles.receiptStartSectionHeading}>
                <h3>{t("warehouses.receiving.receiptStart.activeTitle")}</h3>
                <span>{activeReceipts.length}</span>
              </div>
              {!warehouseId ? (
                <p className={styles.emptyState}>{t("warehouses.form.selectWarehouse")}</p>
              ) : receiptsLoading ? (
                <p className={styles.emptyState} role="status">{t("common.loading")}</p>
              ) : receipts.length === 0 ? (
                <p className={styles.emptyState}>{t("warehouses.receiving.noReceipts")}</p>
              ) : (
                <>
                  {activeReceipts.length > 0 ? (
                    <div className={`${styles.receiptListItems} ${styles.receiptStartList}`}>
                      {activeReceipts.map(renderReceiptListItem)}
                    </div>
                  ) : (
                    <p className={styles.emptyState}>
                      {t("warehouses.receiving.receiptStart.noActiveReceipts")}
                    </p>
                  )}
                  {confirmedReceipts.length > 0 && (
                    <details className={styles.confirmedReceipts}>
                      <summary>
                        {t("warehouses.receiving.receiptStart.confirmedTitle")} ({confirmedReceipts.length})
                      </summary>
                      <div className={`${styles.receiptListItems} ${styles.receiptStartList}`}>
                        {confirmedReceipts.map(renderReceiptListItem)}
                      </div>
                    </details>
                  )}
                </>
              )}
            </section>
            <section className={styles.receiptStartNew}>
              <h3>{t("warehouses.receiving.receiptStart.newTitle")}</h3>
              <p>{t("warehouses.receiving.receiptStart.newDescription")}</p>
              <TextField
                type="date"
                label={t("warehouses.receiving.fields.receiptDate")}
                value={receiptDate}
                onChange={(event) => setReceiptDate(event.target.value)}
                disabled={newReceiptLoading || busy}
              />
              {canCreateReceipt && (
                <Button
                  type="button"
                  onClick={() => void createReceipt()}
                  disabled={!warehouseId || !receiptDate || newReceiptLoading || busy}
                >
                  <Plus size={16} aria-hidden="true" />
                  {newReceiptLoading
                    ? t("warehouses.receiving.actions.creating")
                    : t("warehouses.receiving.actions.newReceipt")}
                </Button>
              )}
            </section>
          </div>
        </section>
      )}

      {productSettingsProduct && (
        <ProductReceivingSettingsEditor
          product={productSettingsProduct}
          onClose={closeProductSettings}
          onSaved={(settings) => {
            setProductReceivingSettings((current) => ({
              ...current,
              [settings.id]: settings,
            }));
            if (receipt && receipt.status !== 3) setItemsDirty(true);
          }}
        />
      )}

      {receiptToDelete && (
        <ConfirmationModal
          open
          preventClose={busy}
          onOpenChange={(open) => {
            if (!open && !busy) setReceiptToDelete(null);
          }}
          title={t("warehouses.receiving.deleteTitle")}
          description={t("warehouses.receiving.deleteDescription", {
            id: receiptToDelete.id,
          })}
          confirmText={t("warehouses.receiving.actions.deleteReceipt")}
          cancelText={t("common.cancel")}
          confirmVariant="danger"
          confirmLoading={busy}
          onConfirm={() => void deleteReceipt()}
        />
      )}

      {showConfirmReceipt && receipt && (
        <ConfirmationModal
          open
          preventClose={busy}
          onOpenChange={(open) => {
            if (!open && !busy) setShowConfirmReceipt(false);
          }}
          title={t("warehouses.receiving.confirmTitle")}
          description={t("warehouses.receiving.confirmDescription", {
            id: receipt.id,
            items: receipt.items.length,
            quantity: receipt.items.reduce((total, item) => total + item.quantity, 0),
            purchase: formatAmd(receipt.totalPurchaseAmount),
            total: formatAmd(receipt.totalLandedCost),
          })}
          confirmText={t("warehouses.receiving.actions.confirm")}
          cancelText={t("common.cancel")}
          confirmVariant="primary"
          confirmLoading={busy}
          onConfirm={() => void confirmReceipt()}
        >
          <p className={styles.confirmWarning}>
            <AlertTriangle size={16} aria-hidden="true" />
            {t("warehouses.receiving.confirmStockWarning")}
          </p>
        </ConfirmationModal>
      )}

      {approveMode && receipt && (
        <ConfirmationModal
          open
          preventClose={busy}
          onOpenChange={(open) => {
            if (!open && !busy) setApproveMode(null);
          }}
          title={t("warehouses.receiving.approvePricesTitle")}
          description={t("warehouses.receiving.approvePricesDescription", {
            count: approveMode === "all"
              ? pendingPriceProposals.length
              : selectedPriceProductIds.length,
          })}
          confirmText={t("warehouses.receiving.actions.approve")}
          cancelText={t("common.cancel")}
          confirmVariant="primary"
          confirmLoading={busy}
          onConfirm={() => void approvePrices()}
        >
          <p>{t("warehouses.receiving.approvePricesHint")}</p>
        </ConfirmationModal>
      )}
    </div>
  );
};
