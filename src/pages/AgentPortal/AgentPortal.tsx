import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { useLocation, useMatch, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CreditCard,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  FilePlus2,
  Info,
  Languages,
  LoaderCircle,
  LogOut,
  ListChecks,
  MoreHorizontal,
  ArrowLeftRight,
  Minus,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
  ShoppingCart,
  Send,
  Store,
  TrendingUp,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { Button, ConfirmationModal, TextField } from "@/ui-kit";
import { agentPortalService } from "@/services/agentPortal";
import { AgentNotifications } from "./AgentNotifications";
import { ProgrammerServiceOrders } from "../Programmer/ProgrammerServiceOrders";
import { getProducts } from "@/services/products";
import { getCategoriesTree } from "@/services/settings/productSettings";
import { ProductImage } from "@/components/products/ProductImage";
import { getShops } from "@/services/settings/shop";
import i18n from "@/i18n/config";
import { logout } from "@/store/slices/authSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { AgentStatus } from "@/types/agents";
import type { Product } from "@/types/products";
import type { AgentDto, AgentProductCreditSaleDto, AgentProductDebtDto, AgentProductDebtPaymentDto, AgentTypeHistoryDto, PagedResult } from "@/types/agents";
import type { AgentAdvanceDto, AgentContractListItemDto } from "@/types/agentContracts";
import type { PowderDeliveryDto, PowderDeliveryListItemDto } from "@/types/powderDeliveries";
import type { AgentNotification, AgentOrderRequest, AgentOrderRequestStatus, AgentPortalFinancialContract, AgentPortalFinancialSummary } from "@/types/agentPortal";
import type { CategoryNode, Shop } from "@/types/settings";
import type { ShopProductItem } from "@/types/warehouses/warehouseProduct";
import styles from "./AgentPortal.module.css";
import { CallingHistory } from "@/components/calling/CallingHistory";
import { getAgentEcuPricing } from "@/services/ecu";
import { programmerServiceOrdersService } from "@/services/programmerServiceOrders";
import type { EcuProgrammerPricingDto } from "@/types/ecu";
import type { AgentEcuServicePrice, ProgrammerServiceOrder } from "@/types/programmerServiceOrders";
import { CallingStatusButton } from "@/components/calling/CallingProvider";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";

 type PortalSection = "overview" | "profile" | "contracts" | "advances" | "deliveries" | "debt" | "orders" | "myRequests" | "ecu" | "ecuPrices" | "ecuOrders" | "ecuPayments" | "ecuEarnings";
type PageResult<T> = PagedResult<T>;
const PORTAL_SECTION_PATHS: Record<PortalSection, string> = {
  overview: "/agent-portal/overview",
  profile: "/agent-portal/profile",
  contracts: "/agent-portal/contracts",
  advances: "/agent-portal/advances",
  deliveries: "/agent-portal/deliveries",
  debt: "/agent-portal/debt",
  orders: "/agent-portal/orders",
  myRequests: "/agent-portal/my-requests",
  ecu: "/agent-portal/ecu",
  ecuPrices: "/agent-portal/ecu/prices",
  ecuOrders: "/agent-portal/ecu/orders",
  ecuPayments: "/agent-portal/ecu/payments",
  ecuEarnings: "/agent-portal/ecu/earnings",
};
const PORTAL_SECTION_IDS = Object.keys(PORTAL_SECTION_PATHS) as PortalSection[];
const PORTAL_MORE_PATH = "/agent-portal/more";
const isPortalSection = (value: unknown): value is PortalSection =>
  PORTAL_SECTION_IDS.some((section) => section === value);
const getPortalSectionFromPath = (
  pathname: string,
  sectionPaths: Record<PortalSection, string> = PORTAL_SECTION_PATHS,
): PortalSection =>
  [...PORTAL_SECTION_IDS]
    .sort((left, right) => sectionPaths[right].length - sectionPaths[left].length)
    .find((section) => {
      const sectionPath = sectionPaths[section];
      return pathname === sectionPath || pathname.startsWith(`${sectionPath}/`);
    }) ?? "orders";
type ShopCatalogItem = ShopProductItem & {
  product?: NonNullable<ShopProductItem["product"]> & Pick<Product, "name">;
};
type ProductCategoryOption = {
  id: number;
  name: string;
  depth: number;
  parentCategoryId: number | null;
  productCategoryIds: number[];
};
type CategoryFilterNode = ProductCategoryOption & {
  children: CategoryFilterNode[];
};

interface CategoryFilterTreeProps {
  categories: CategoryFilterNode[];
  expandedCategoryIds: Set<number>;
  selectedCategoryId: number | null;
  onSelect: (categoryId: number) => void;
  onToggle: (categoryId: number) => void;
}

function CategoryFilterTree({
  categories,
  expandedCategoryIds,
  selectedCategoryId,
  onSelect,
  onToggle,
}: CategoryFilterTreeProps) {
  const { t } = useTranslation();

  return (
    <div className={styles.categoryTreeLevel}>
      {categories.map((category) => {
        const isExpanded = expandedCategoryIds.has(category.id);
        const hasChildren = category.children.length > 0;

        return (
          <div className={styles.categoryTreeNode} key={category.id}>
            <div className={styles.categoryTreeRow}>
              <label
                className={styles.categoryChoice}
                data-selected={selectedCategoryId === category.id}
              >
                <input
                  className={styles.categoryInput}
                  type="radio"
                  name="agent-catalog-category"
                  checked={selectedCategoryId === category.id}
                  onChange={() => onSelect(category.id)}
                />
                <span className={styles.categoryCheckbox} aria-hidden="true" />
                <span className={styles.categoryChoiceText}>{category.name}</span>
              </label>
              {hasChildren && (
                <button
                  type="button"
                  className={styles.categoryTreeExpand}
                  aria-expanded={isExpanded}
                  aria-label={t(
                    isExpanded ? "agentPortal.collapseCategory" : "agentPortal.expandCategory",
                    { category: category.name },
                  )}
                  onClick={() => onToggle(category.id)}
                >
                  {isExpanded
                    ? <ChevronDown size={17} aria-hidden="true" />
                    : <ChevronRight size={17} aria-hidden="true" />}
                </button>
              )}
            </div>
            {hasChildren && isExpanded && (
              <div className={styles.categoryTreeChildren}>
                <CategoryFilterTree
                  categories={category.children}
                  expandedCategoryIds={expandedCategoryIds}
                  selectedCategoryId={selectedCategoryId}
                  onSelect={onSelect}
                  onToggle={onToggle}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const PAGE_SIZE = 10;
const ORDER_REQUEST_PAGE_SIZE = 50;
const AGENT_STATUS_BY_VALUE: Record<number, string> = {
  [AgentStatus.Active]: "Active",
  [AgentStatus.Inactive]: "Inactive",
  [AgentStatus.Suspended]: "Suspended",
  [AgentStatus.Blocked]: "Blocked",
};
const RECORD_STATUS_BY_VALUE: Record<number, string> = {
  1: "Draft",
  2: "Valuated",
  3: "Confirmed",
  4: "Cancelled",
};
const REQUEST_STATUS_BY_VALUE: Record<number, string> = {
  0: "Pending",
  1: "Approved",
  2: "Rejected",
};
const FINANCIAL_CHART_COLORS = {
  grid: "#E5E7EB",
  axis: "#64748B",
  tooltipText: "#FFFFFF",
  tooltipHeading: "#FFFFFF",
  tooltipBackground: "#171A21",
  primary: "#F5B400",
  positive: "#16A34A",
  negative: "#EF4444",
  balance: "#3B82F6",
  secondary: "#64748B",
  neutral: "#9CA3AF",
} as const;
const PRODUCT_CARD_TONES = [
  { accent: "#6d8d72", surface: "#f2f6f0" },
  { accent: "#6b87a0", surface: "#f1f5f8" },
  { accent: "#b78655", surface: "#fbf5ee" },
  { accent: "#8b79a5", surface: "#f5f2f8" },
  { accent: "#778899", surface: "#f2f5f7" },
  { accent: "#a36f69", surface: "#faf2f0" },
] as const;
const isTabletViewport = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(min-width: 768px) and (max-width: 1199px)").matches;
const PORTAL_LANGUAGES = [
  { code: "am", label: "Հայերեն" },
  { code: "en", label: "English" },
  { code: "ru", label: "Русский" },
] as const;
type PortalLanguageCode = (typeof PORTAL_LANGUAGES)[number]["code"];

interface PortalLanguageDropdownProps {
  value: PortalLanguageCode;
  onChange: (language: PortalLanguageCode) => void;
}

const PortalLanguageDropdown = ({ value, onChange }: PortalLanguageDropdownProps) => {
  const { t } = useTranslation();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(0, PORTAL_LANGUAGES.findIndex(({ code }) => code === value));
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const selectedLanguage = PORTAL_LANGUAGES[selectedIndex];

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "Tab") {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) optionRefs.current[activeIndex]?.focus();
  }, [activeIndex, isOpen]);

  const openAtSelectedLanguage = () => {
    setActiveIndex(selectedIndex);
    setIsOpen((open) => !open);
  };

  const moveActiveOption = (index: number) => {
    const nextIndex = (index + PORTAL_LANGUAGES.length) % PORTAL_LANGUAGES.length;
    setActiveIndex(nextIndex);
    optionRefs.current[nextIndex]?.focus();
  };

  const selectLanguage = (language: PortalLanguageCode) => {
    onChange(language);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className={styles.languageDropdown} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.languageTrigger}
        aria-label={`${t("header.language")}: ${selectedLanguage.label}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={openAtSelectedLanguage}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex(selectedIndex);
            setIsOpen(true);
          }
        }}
      >
        <Languages size={15} className={styles.languageIcon} aria-hidden="true" />
        <span className={styles.languageValue}>{selectedLanguage.label}</span>
        <ChevronDown size={12} className={styles.languageChevron} aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          id={listId}
          className={styles.languageMenu}
          role="listbox"
          aria-label={t("header.language")}
        >
          <div className={styles.languageMenuHeading}>{t("header.language")}</div>
          {PORTAL_LANGUAGES.map(({ code, label }, index) => {
            const isSelected = code === value;
            return (
              <button
                key={code}
                ref={(element) => { optionRefs.current[index] = element; }}
                type="button"
                role="option"
                aria-selected={isSelected}
                tabIndex={activeIndex === index ? 0 : -1}
                lang={code}
                className={`${styles.languageOption} ${isSelected ? styles.languageOptionSelected : ""}`}
                onFocus={() => setActiveIndex(index)}
                onClick={() => selectLanguage(code)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    moveActiveOption(index + 1);
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    moveActiveOption(index - 1);
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    moveActiveOption(0);
                  } else if (event.key === "End") {
                    event.preventDefault();
                    moveActiveOption(PORTAL_LANGUAGES.length - 1);
                  }
                }}
              >
                <span className={styles.languageCode}>{code.toUpperCase()}</span>
                <span className={styles.languageOptionLabel}>{label}</span>
                {isSelected && <Check size={15} className={styles.languageOptionCheck} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const formatAmd = (value: number | null | undefined) =>
  `${Number(value ?? 0).toLocaleString()} AMD`;

const formatAmdPrice = (valueInCents: number) =>
  `${(valueInCents / 100).toLocaleString(i18n.resolvedLanguage?.startsWith("am") ? "hy-AM" : i18n.resolvedLanguage || undefined, {
    minimumFractionDigits: valueInCents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} AMD`;

const getDiscountedPriceInCents = (salePrice: number, discountPercent: number) => {
  const salePriceInCents = Math.round(salePrice * 100);
  const discountBasisPoints = Math.round(discountPercent * 100);
  return Math.round((salePriceInCents * (10000 - discountBasisPoints)) / 10000);
};

const formatNumber = (value: number | null | undefined) =>
  value == null
    ? "—"
    : value.toLocaleString(i18n.resolvedLanguage?.startsWith("am") ? "hy-AM" : i18n.resolvedLanguage || undefined, { maximumFractionDigits: 3 });

const ARMENIAN_MONTHS = [
  "հունվարի",
  "փետրվարի",
  "մարտի",
  "ապրիլի",
  "մայիսի",
  "հունիսի",
  "հուլիսի",
  "օգոստոսի",
  "սեպտեմբերի",
  "հոկտեմբերի",
  "նոյեմբերի",
  "դեկտեմբերի",
];

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  if ((i18n.resolvedLanguage || i18n.language).startsWith("am")) {
    return `${date.getDate()} ${ARMENIAN_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }
  return new Intl.DateTimeFormat(i18n.resolvedLanguage || undefined, { dateStyle: "medium" }).format(date);
};

const getFullName = (profile: AgentDto | null) =>
  profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
      profile.customer?.fullName ||
      profile.code
    : "";

const getStatusText = (status: string | number | null | undefined, translate: (key: string) => string) => {
  const resolved = typeof status === "number"
    ? ["Active", "Inactive", "Suspended", "Blocked"][status]
    : status;
  return resolved && ["Active", "Inactive", "Suspended", "Blocked"].includes(resolved)
    ? translate(`agentPortal.agentStatuses.${resolved}`)
    : resolved || "—";
};

const getRecordStatus = (status: string | number, translate: (key: string) => string) => {
  const resolved = typeof status === "number"
    ? RECORD_STATUS_BY_VALUE[status]
    : status;
  return resolved && ["Draft", "Valuated", "Confirmed", "Cancelled", "Active", "Completed", "Defaulted"]
    .includes(resolved)
    ? translate(`agentPortal.recordStatuses.${resolved}`)
    : String(status);
};

const getStatusToneClass = (
  status: string | number | null | undefined,
  numericStatuses?: Record<number, string>,
) => {
  const numericStatus = typeof status === "number"
    ? status
    : typeof status === "string" && /^\d+$/.test(status.trim())
      ? Number(status)
      : null;
  const resolved = numericStatus !== null
    ? numericStatuses?.[numericStatus]
    : status;
  const normalized = String(resolved ?? "").trim().toLowerCase();

  if (normalized === "pending") return styles.statusPending;
  if (["approved", "active", "completed", "confirmed"].includes(normalized)) {
    return styles.statusApproved;
  }
  if (["rejected", "cancelled", "canceled", "defaulted", "blocked", "suspended"].includes(normalized)) {
    return styles.statusRejected;
  }
  if (["valuated", "in progress", "inprogress"].includes(normalized)) {
    return styles.statusInProgress;
  }
  return styles.statusDraft;
};

const getRequestStatus = (status: AgentOrderRequest["status"]): AgentOrderRequestStatus | "Unknown" => {
  if (typeof status === "number") {
    return (["Pending", "Approved", "Rejected"] as const)[status] ?? "Unknown";
  }
  const normalized = String(status).toLowerCase();
  if (normalized === "pending") return "Pending";
  if (normalized === "approved") return "Approved";
  if (normalized === "rejected") return "Rejected";
  return "Unknown";
};

const pageCount = <T,>(page: PageResult<T> | null) =>
  Math.max(1, Math.ceil((page?.totalItems ?? 0) / (page?.pageSize || PAGE_SIZE)));

const Pager = ({
  page,
  onChange,
  disabled,
}: {
  page: PageResult<unknown> | null;
  onChange: (page: number) => void;
  disabled: boolean;
}) => {
  if (!page || page.totalItems <= (page.pageSize || PAGE_SIZE)) return null;
  const totalPages = pageCount(page);
  return (
    <div className={styles.pager}>
      <Button variant="secondary" size="small" disabled={disabled || page.page <= 1} onClick={() => onChange(page.page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />
      </Button>
      <span>{page.page} / {totalPages}</span>
      <Button variant="secondary" size="small" disabled={disabled || page.page >= totalPages} onClick={() => onChange(page.page + 1)}>
        <ChevronRight size={16} aria-hidden="true" />
      </Button>
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className={styles.emptyState}><Package size={22} aria-hidden="true" /><p>{text}</p></div>
);

type AgentPortalDropdownOption = {
  value: string;
  label: string;
};

const AgentPortalDropdown = ({
  label,
  value,
  options,
  onChange,
  className,
  leadingIcon,
  showLabel = true,
  disabled = false,
}: {
  label: string;
  value: string;
  options: AgentPortalDropdownOption[];
  onChange: (value: string) => void;
  className?: string;
  leadingIcon?: ReactNode;
  showLabel?: boolean;
  disabled?: boolean;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className={`${styles.filterDropdown} ${className ?? ""}`}>
      {showLabel && <span className={styles.filterDropdownLabel}>{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        className={styles.filterDropdownTrigger}
        aria-label={`${label}: ${selectedOption?.label ?? ""}`}
        aria-expanded={isOpen}
        aria-controls={menuId}
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
      >
        {leadingIcon}
        <span>{selectedOption?.label}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={menuId} className={styles.filterDropdownMenu} role="group" aria-label={label} hidden={!isOpen}>
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              className={`${styles.filterDropdownOption} ${isSelected ? styles.filterDropdownOptionSelected : ""}`}
              aria-pressed={isSelected}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <span>{option.label}</span>
              {isSelected && <Check size={16} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const AgentPortal = ({
  isProgrammerAgent = false,
  hasStandardPortalAccess = false,
  hasProgrammerAgentAccess = false,
}: {
  isProgrammerAgent?: boolean;
  hasStandardPortalAccess?: boolean;
  hasProgrammerAgentAccess?: boolean;
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const portalSectionPaths = isProgrammerAgent
    ? { ...PORTAL_SECTION_PATHS, profile: "/agent-portal/ecu/profile" }
    : PORTAL_SECTION_PATHS;
  const productDetailRoute = useMatch("/agent-portal/shops/:shopId/products/:productId");
  const detailsShopId = Number(productDetailRoute?.params.shopId);
  const detailsProductId = Number(productDetailRoute?.params.productId);
  const isMoreOpen = location.pathname === PORTAL_MORE_PATH;
  const moreNavigationState = location.state as {
    backgroundSection?: unknown;
    backgroundPath?: unknown;
    openedFromNavigation?: boolean;
  } | null;
  const section = isMoreOpen
    ? isPortalSection(moreNavigationState?.backgroundSection)
      ? moreNavigationState.backgroundSection
      : "orders"
    : productDetailRoute
      ? "orders"
      : getPortalSectionFromPath(location.pathname, portalSectionPaths);
  const authUser = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.token);
  const allowedShopIds = useMemo(
    () => [...new Set([authUser?.shopId, ...(authUser?.shopIds ?? [])]
      .filter((id): id is number => typeof id === "number" && id > 0))],
    [authUser],
  );
  const activeLanguage = (i18n.resolvedLanguage || i18n.language).split("-")[0];
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(isTabletViewport);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreSheetRef = useRef<HTMLElement>(null);
  const [isMobileHeaderExpanded, setIsMobileHeaderExpanded] = useState(false);
  const [profile, setProfile] = useState<AgentDto | null>(null);
  const [summary, setSummary] = useState<AgentPortalFinancialSummary | null>(null);
  const [profileError, setProfileError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [ecuPricing, setEcuPricing] = useState<EcuProgrammerPricingDto[]>([]);
  const [ecuPricingLoading, setEcuPricingLoading] = useState(false);
  const [ecuPricingError, setEcuPricingError] = useState("");
  const [ecuPricingSearch, setEcuPricingSearch] = useState("");
  const [publicEcuPricesSearch, setPublicEcuPricesSearch] = useState("");
  const [ecuAgentPrices, setEcuAgentPrices] = useState<Record<string, AgentEcuServicePrice>>({});
  const [ecuAgentPriceDrafts, setEcuAgentPriceDrafts] = useState<Record<string, string>>({});
  const [savingEcuAgentPriceKey, setSavingEcuAgentPriceKey] = useState<string | null>(null);
  const [editingEcuAgentPriceKey, setEditingEcuAgentPriceKey] = useState<string | null>(null);
  const [revealedProgrammerPriceKeys, setRevealedProgrammerPriceKeys] = useState<Set<string>>(new Set());
  const [ecuOrderRefreshKey, setEcuOrderRefreshKey] = useState(0);
  const [ecuNotificationOrderId, setEcuNotificationOrderId] = useState<string | undefined>();
  const [ecuNotificationPaymentId, setEcuNotificationPaymentId] = useState<string | undefined>();
  const [ecuEarnings, setEcuEarnings] = useState<{ completedSalesTotal: number; grossEarnings: number; currency: string } | null>(null);
  const [ecuEarningsOrders, setEcuEarningsOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [ecuEarningsLoading, setEcuEarningsLoading] = useState(false);
  const [ecuEarningsError, setEcuEarningsError] = useState("");
  const [creatingEcuOrderId, setCreatingEcuOrderId] = useState<number | null>(null);
  const [ecuOrderVinDrafts, setEcuOrderVinDrafts] = useState<Record<number, string>>({});
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryLoadedAt, setSummaryLoadedAt] = useState<Date | null>(null);
  const financialSummaryRequestId = useRef(0);
  const [typeHistory, setTypeHistory] = useState<AgentTypeHistoryDto[]>([]);
  const [contracts, setContracts] = useState<PageResult<AgentContractListItemDto> | null>(null);
  const [productCreditContracts, setProductCreditContracts] = useState<AgentContractListItemDto[]>([]);
  const [advances, setAdvances] = useState<PageResult<AgentAdvanceDto> | null>(null);
  const [deliveries, setDeliveries] = useState<PageResult<PowderDeliveryListItemDto> | null>(null);
  const [deliveryDetails, setDeliveryDetails] = useState<Record<string, PowderDeliveryDto>>({});
  const [expandedDeliveryId, setExpandedDeliveryId] = useState<string | null>(null);
  const [loadingDeliveryId, setLoadingDeliveryId] = useState<string | null>(null);
  const [deliveryDetailErrors, setDeliveryDetailErrors] = useState<Record<string, string>>({});
  const [creditSales, setCreditSales] = useState<PageResult<AgentProductCreditSaleDto> | null>(null);
  const [debtPayments, setDebtPayments] = useState<AgentProductDebtPaymentDto[]>([]);
  const [productDebt, setProductDebt] = useState<AgentProductDebtDto | null>(null);
  const [orders, setOrders] = useState<PageResult<AgentOrderRequest> | null>(null);
  const [orderFilter, setOrderFilter] = useState<AgentOrderRequestStatus | "">("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderDetails, setOrderDetails] = useState<Record<string, AgentOrderRequest>>({});
  const [productDirectory, setProductDirectory] = useState<Product[]>([]);
  const [productDirectoryLoaded, setProductDirectoryLoaded] = useState(false);
  const [productDirectoryError, setProductDirectoryError] = useState("");
  const [contractsPage, setContractsPage] = useState(1);
  const [advancesPage, setAdvancesPage] = useState(1);
  const [deliveriesPage, setDeliveriesPage] = useState(1);
  const [deliveryStatus, setDeliveryStatus] = useState("");
  const [deliveryDateFrom, setDeliveryDateFrom] = useState("");
  const [deliveryDateTo, setDeliveryDateTo] = useState("");
  const [salesPage, setSalesPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [debtContract, setDebtContract] = useState("");
  const [sectionLoading, setSectionLoading] = useState(false);
  const [sectionError, setSectionError] = useState("");
  const [retry, setRetry] = useState(0);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopsLoaded, setShopsLoaded] = useState(false);
  const [selectedShopId, setSelectedShopId] = useState<number | null>(() =>
    Number.isSafeInteger(detailsShopId) && detailsShopId > 0 ? detailsShopId : null,
  );
  const [shopLoading, setShopLoading] = useState(false);
  const [shopError, setShopError] = useState("");
  const [products, setProducts] = useState<ShopProductItem[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogShopId, setCatalogShopId] = useState<number | null>(null);
  const [shopProductCreditContracts, setShopProductCreditContracts] = useState<AgentContractListItemDto[]>([]);
  const [shopProductCreditBlockReason, setShopProductCreditBlockReason] = useState<
    "noContract" | "purchasesDisabled" | "deadlineExpired" | "noEligibleContract" | "termsUnavailable" | null
  >(null);
  const [shopProductCreditContractsLoading, setShopProductCreditContractsLoading] = useState(false);
  const [shopProductCreditContractsError, setShopProductCreditContractsError] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [catalogSort, setCatalogSort] = useState<"featured" | "priceAsc" | "priceDesc" | "name">("featured");
  const [isCatalogSortOpen, setIsCatalogSortOpen] = useState(false);
  const [isCatalogFilterOpen, setIsCatalogFilterOpen] = useState(false);
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<Set<number> | null>(null);
  const [categoryTree, setCategoryTree] = useState<CategoryNode[]>([]);
  const [categoryTreeLoadedLanguage, setCategoryTreeLoadedLanguage] = useState<string | null>(null);
  const [categoryTreeError, setCategoryTreeError] = useState("");
  const [categoryTreeLoading, setCategoryTreeLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Record<number, number>>({});
  const [orderStep, setOrderStep] = useState<"catalog" | "cart">("catalog");
  const [lastAddedProductId, setLastAddedProductId] = useState<number | null>(null);
  const [addAnimationKey, setAddAnimationKey] = useState(0);
  const [cartAnimationKey, setCartAnimationKey] = useState(0);
  const productSearchInputRef = useRef<HTMLInputElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const catalogActionsRef = useRef<HTMLDivElement>(null);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const filterSheetRef = useRef<HTMLElement>(null);
  const productCardRefs = useRef(new Map<number, HTMLElement>());
  const pendingProductScrollId = useRef<number | null>(null);
  const [flyingProduct, setFlyingProduct] = useState<{
    productId: number;
    fromX: number;
    fromY: number;
    deltaX: number;
    deltaY: number;
  } | null>(null);
  const cartButtonRef = useRef<HTMLButtonElement>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isBalanceVisible, setIsBalanceVisible] = useState(false);
  const [isBalanceRefreshing, setIsBalanceRefreshing] = useState(false);
  const [balanceRefreshError, setBalanceRefreshError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [orderSuccess, setOrderSuccess] = useState("");
  useEffect(() => {
    if (!isProgrammerAgent) return;
    let cancelled = false;
    setEcuPricingLoading(true);
    setEcuPricingError("");
    void getAgentEcuPricing()
      .then((items) => { if (!cancelled) setEcuPricing(items); })
      .catch((error: unknown) => {
        if (!cancelled) setEcuPricingError(error instanceof Error ? error.message : i18n.t("agentPortal.loadError"));
      })
      .finally(() => { if (!cancelled) setEcuPricingLoading(false); });
    return () => { cancelled = true; };
  }, [isProgrammerAgent, retry]);

  useEffect(() => {
    if (!isProgrammerAgent || !ecuPricing.length) return;
    let cancelled = false;
    void Promise.all([...new Set(ecuPricing.map((item) => item.programmerUserId))].map(async (programmerUserId) => {
      const prices = await programmerServiceOrdersService.getAgentServicePrices(programmerUserId);
      return prices.map((price) => [`${programmerUserId}:${price.vehicleEcuServiceId}`, price] as const);
    }))
      .then((entries) => {
        if (cancelled) return;
        const priceMap = Object.fromEntries(entries.flat()) as Record<string, AgentEcuServicePrice>;
        setEcuAgentPrices(priceMap);
        setEcuAgentPriceDrafts(Object.fromEntries(Object.entries(priceMap).map(([key, price]) => [key, String(price.sellingPrice ?? "")])));
      })
      .catch(() => {
        if (!cancelled) {
          setEcuAgentPrices({});
          toast.error(i18n.t("agentPortal.programmerAgent.sellingPriceLoadFailed"));
        }
      });
    return () => { cancelled = true; };
  }, [ecuPricing, isProgrammerAgent]);

  useEffect(() => {
    if (!isProgrammerAgent) return;
    let cancelled = false;
    setEcuEarningsLoading(true);
    setEcuEarningsError("");
    void Promise.all([
      programmerServiceOrdersService.getAgentEarnings(),
      programmerServiceOrdersService.getAllForAgent(),
    ])
      .then(([summaryResult, ordersResult]) => {
        if (cancelled) return;
        setEcuEarnings(summaryResult);
        setEcuEarningsOrders(ordersResult);
      })
      .catch((error: unknown) => {
        if (!cancelled) setEcuEarningsError(error instanceof Error ? error.message : i18n.t("agentPortal.loadError"));
      })
      .finally(() => { if (!cancelled) setEcuEarningsLoading(false); });
    return () => { cancelled = true; };
  }, [isProgrammerAgent, retry]);

  const selectedShop = shops.find((shop) => shop.id === selectedShopId) ?? null;
  useEffect(() => {
    if (!isProgrammerAgent) return;
    if (!["ecu", "ecuPrices", "ecuOrders", "ecuPayments", "ecuEarnings", "profile"].includes(section)) {
      navigate("/agent-portal/ecu", { replace: true });
    }
  }, [isProgrammerAgent, navigate, section]);

  const navigateToSection = useCallback((nextSection: PortalSection) => {
    const targetPath = portalSectionPaths[nextSection];
    if (location.pathname !== targetPath) navigate(targetPath);
  }, [location.pathname, navigate, portalSectionPaths]);
  const openMoreMenu = useCallback(() => {
    if (isMoreOpen) return;
    navigate(PORTAL_MORE_PATH, {
      state: {
        backgroundSection: section,
        backgroundPath: `${location.pathname}${location.search}${location.hash}`,
        openedFromNavigation: true,
      },
    });
  }, [isMoreOpen, location.hash, location.pathname, location.search, navigate, section]);
  const closeMoreMenu = useCallback(() => {
    if (!isMoreOpen) return;
    if (moreNavigationState?.openedFromNavigation) {
      navigate(-1);
      return;
    }

    const backgroundPath = typeof moreNavigationState?.backgroundPath === "string" &&
      moreNavigationState.backgroundPath.startsWith("/agent-portal")
      ? moreNavigationState.backgroundPath
      : PORTAL_SECTION_PATHS[section];
    navigate(backgroundPath, { replace: true });
  }, [isMoreOpen, moreNavigationState, navigate, section]);

  const loadIdentity = useCallback(async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      setProfile(await agentPortalService.getProfile());
    } catch (error: unknown) {
      setProfileError(error instanceof Error ? error.message : i18n.t("agentPortal.loadError"));
    }
    setProfileLoading(false);
  }, []);

  const loadFinancialSummary = useCallback(async () => {
    const requestId = financialSummaryRequestId.current + 1;
    financialSummaryRequestId.current = requestId;
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const result = await agentPortalService.getFinancialSummary();
      if (requestId !== financialSummaryRequestId.current) return false;
      setSummary(result);
      setSummaryLoadedAt(new Date());
      return true;
    } catch (error: unknown) {
      if (requestId !== financialSummaryRequestId.current) return false;
      setSummary(null);
      setSummaryLoadedAt(null);
      setSummaryError(error instanceof Error ? error.message : i18n.t("agentPortal.loadError"));
      return false;
    } finally {
      if (requestId === financialSummaryRequestId.current) setSummaryLoading(false);
    }
  }, []);

  const toggleBalanceVisibility = async () => {
    if (isBalanceVisible) {
      setIsBalanceVisible(false);
      return;
    }

    setIsBalanceRefreshing(true);
    setBalanceRefreshError("");
    try {
      const latestSummary = await agentPortalService.getFinancialSummary();
      setSummary((current) => current ? { ...current, balances: latestSummary.balances } : current);
      setSummaryLoadedAt(new Date());
      setIsBalanceVisible(true);
    } catch (error: unknown) {
      setBalanceRefreshError(error instanceof Error ? error.message : t("agentPortal.loadError"));
    } finally {
      setIsBalanceRefreshing(false);
    }
  };

  const saveEcuAgentPrice = async (item: EcuProgrammerPricingDto) => {
    const key = `${item.programmerUserId}:${item.vehicleEcuServiceId}`;
    const sellingPrice = Number(ecuAgentPriceDrafts[key]);
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      toast.error(t("agentPortal.programmerAgent.invalidSellingPrice"));
      return;
    }
    setSavingEcuAgentPriceKey(key);
    try {
      const saved = await programmerServiceOrdersService.updateAgentServicePrice(item.programmerUserId, item.vehicleEcuServiceId, sellingPrice);
      setEcuAgentPrices((current) => ({ ...current, [key]: saved }));
      setEcuAgentPriceDrafts((current) => ({ ...current, [key]: String(saved.sellingPrice ?? sellingPrice) }));
      toast.success(t("agentPortal.programmerAgent.sellingPriceSaved"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("agentPortal.loadError"));
    } finally {
      setSavingEcuAgentPriceKey(null);
    }
  };

  const createEcuOrder = async (item: EcuProgrammerPricingDto) => {
    if (creatingEcuOrderId !== null) return;
    const agentPriceKey = `${item.programmerUserId}:${item.vehicleEcuServiceId}`;
    const agentPrice = ecuAgentPrices[agentPriceKey]?.sellingPrice;
    if (agentPrice == null) {
      setEditingEcuAgentPriceKey(agentPriceKey);
      toast.error(t("agentPortal.programmerAgent.setPriceBeforeOrder"));
      return;
    }
    try {
      const vinCode = (ecuOrderVinDrafts[item.id] ?? "").trim();
      if (!vinCode) {
        toast.error(t("programmerServiceOrders.vinRequired", { defaultValue: "Enter the vehicle VIN before creating the order." }));
        return;
      }
      setCreatingEcuOrderId(item.id);
      await programmerServiceOrdersService.createForAgentProgrammer(item.programmerUserId, item.vehicleEcuServiceId, agentPrice, vinCode);
      toast.success(t("programmerServiceOrders.orderCreated", { defaultValue: "Order created successfully." }));
      setEcuOrderRefreshKey((current) => current + 1);
      navigateToSection("ecuOrders");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("agentPortal.loadError"));
    } finally {
      setCreatingEcuOrderId(null);
    }
  };

  useEffect(() => {
    void loadIdentity();
  }, [loadIdentity, retry]);

  useEffect(() => {
    if (isProgrammerAgent) {
      setSummaryLoading(false);
      return;
    }
    void loadFinancialSummary();
  }, [retry, isProgrammerAgent, loadFinancialSummary]);

  useEffect(() => {
    if (!isMoreOpen) return;
    const moreButton = moreButtonRef.current;
    const rootOverflow = document.documentElement.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMoreMenu();
        return;
      }

      if (event.key !== "Tab") return;
      const focusableElements = moreSheetRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled])',
      );
      if (!focusableElements?.length) return;
      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    moreSheetRef.current?.querySelector<HTMLElement>("button")?.focus();
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.documentElement.style.overflow = rootOverflow;
      document.body.style.overflow = bodyOverflow;
      moreButton?.focus();
    };
  }, [closeMoreMenu, isMoreOpen]);

  useEffect(() => {
    if (!isCatalogFilterOpen) return;
    const filterButton = filterButtonRef.current;
    const rootOverflow = document.documentElement.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsCatalogFilterOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusableElements = filterSheetRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled])',
      );
      if (!focusableElements?.length) return;
      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    filterSheetRef.current?.querySelector<HTMLElement>("button")?.focus();
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.documentElement.style.overflow = rootOverflow;
      document.body.style.overflow = bodyOverflow;
      filterButton?.focus();
    };
  }, [isCatalogFilterOpen]);

  useEffect(() => {
    let wasTablet = isTabletViewport();
    const handleViewportChange = () => {
      const isTablet = isTabletViewport();
      if (isTablet !== wasTablet) {
        wasTablet = isTablet;
        setIsSidebarCollapsed(isTablet);
      }
    };
    window.addEventListener("resize", handleViewportChange);
    return () => window.removeEventListener("resize", handleViewportChange);
  }, []);

  useEffect(() => {
    if (!["orders", "myRequests"].includes(section) || shopsLoaded) return;
    let active = true;
    const loadAgentShops = async () => {
      setShopLoading(true);
      setShopError("");
      try {
        const availableShops = await getShops();
        if (!active) return;
        const linkedShops = availableShops.filter((shop) => allowedShopIds.includes(shop.id));
        setShops(linkedShops);
        setSelectedShopId((current) =>
          current && linkedShops.some((shop) => shop.id === current)
            ? current
            : linkedShops[0]?.id ?? null,
        );
        if (!linkedShops.length) setShopError(i18n.t("agentPortal.noLinkedShops"));
      } catch (error: unknown) {
        if (active) setShopError(error instanceof Error ? error.message : i18n.t("agentPortal.shopError"));
      } finally {
        if (active) {
          setShopLoading(false);
          setShopsLoaded(true);
        }
      }
    };
    void loadAgentShops();
    return () => { active = false; };
  }, [section, shopsLoaded, allowedShopIds, retry]);

  useEffect(() => {
    if (!productDetailRoute || !shopsLoaded) return;
    if (!shops.some((shop) => shop.id === detailsShopId)) {
      navigate("/agent-portal", { replace: true });
    }
  }, [productDetailRoute, detailsShopId, shopsLoaded, shops, navigate]);

  useEffect(() => {
    if (
      section !== "orders" ||
      productDetailRoute ||
      categoryTreeLoadedLanguage === activeLanguage
    ) return;
    let active = true;
    setCategoryTreeLoading(true);
    setCategoryTreeError("");
    getCategoriesTree()
      .then((response) => {
        if (!active) return;
        setCategoryTree(response.rootCategories);
        setCategoryTreeLoadedLanguage(activeLanguage);
      })
      .catch(() => {
        if (!active) return;
        setCategoryTree([]);
        setCategoryTreeError(i18n.t("agentPortal.categoryTreeLoadError"));
        setCategoryTreeLoadedLanguage(activeLanguage);
      })
      .finally(() => {
        if (active) setCategoryTreeLoading(false);
      });
    return () => { active = false; };
  }, [section, productDetailRoute, categoryTreeLoadedLanguage, activeLanguage]);

  useEffect(() => {
    if (
      section !== "orders" ||
      !shopsLoaded ||
      !selectedShopId ||
      !shops.some((shop) => shop.id === selectedShopId) ||
      (catalogLoaded && catalogShopId === selectedShopId)
    ) return;
    let active = true;
    const loadShopCatalog = async () => {
      setCatalogLoading(true);
      setCatalogError("");
      try {
        const shopProducts = await agentPortalService.getShopProducts(selectedShopId);
        if (!active) return;
        setProducts(shopProducts);
        setCatalogShopId(selectedShopId);
        setCatalogLoaded(true);
      } catch (error: unknown) {
        if (active) {
          setCatalogError(error instanceof Error ? error.message : i18n.t("agentPortal.catalogError"));
          setCatalogLoaded(true);
          setCatalogShopId(selectedShopId);
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    };
    void loadShopCatalog();
    return () => { active = false; };
  }, [section, shopsLoaded, selectedShopId, shops, catalogLoaded, catalogShopId, retry]);

  useEffect(() => {
    if (section !== "orders" || !selectedShopId || !shopsLoaded) {
      setShopProductCreditContracts([]);
      setShopProductCreditBlockReason(null);
      setShopProductCreditContractsError("");
      setShopProductCreditContractsLoading(false);
      return;
    }

    let active = true;
    setShopProductCreditContracts([]);
    setShopProductCreditBlockReason(null);
    setShopProductCreditContractsError("");
    setShopProductCreditContractsLoading(true);
    agentPortalService.getContracts(1, 50)
      .then((contractPage) => {
        if (!active) return;
        const now = Date.now();
        const productCreditContracts = contractPage.results.filter((contract) =>
          contract.status === "Active" && contract.allowsProductAdvance === true,
        );
        const missingTerms = productCreditContracts.some((contract) =>
          contract.acceptsNewProductPurchases == null ||
          !contract.productCreditDeadline ||
          !Number.isFinite(Date.parse(contract.productCreditDeadline)) ||
          typeof contract.productCreditDiscountPercent !== "number" ||
          contract.productCreditDiscountPercent < 0 ||
          contract.productCreditDiscountPercent > 100,
        );
        const eligibleContracts = productCreditContracts.filter((contract) => {
          const deadline = contract.productCreditDeadline ? Date.parse(contract.productCreditDeadline) : Number.NaN;
          const discount = contract.productCreditDiscountPercent;
          return contract.acceptsNewProductPurchases === true &&
            Number.isFinite(deadline) &&
            deadline >= now &&
            typeof discount === "number" &&
            Number.isFinite(discount) &&
            discount >= 0 &&
            discount <= 100;
        });
        setShopProductCreditContracts(eligibleContracts);
        if (!eligibleContracts.length) {
          if (missingTerms) {
            setShopProductCreditBlockReason("termsUnavailable");
          } else if (!productCreditContracts.length) {
            setShopProductCreditBlockReason("noContract");
          } else if (productCreditContracts.every((contract) => contract.acceptsNewProductPurchases === false)) {
            setShopProductCreditBlockReason("purchasesDisabled");
          } else if (productCreditContracts.every((contract) =>
            contract.acceptsNewProductPurchases === true &&
            !!contract.productCreditDeadline &&
            Date.parse(contract.productCreditDeadline) < now,
          )) {
            setShopProductCreditBlockReason("deadlineExpired");
          } else {
            setShopProductCreditBlockReason("noEligibleContract");
          }
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setShopProductCreditContractsError(error instanceof Error ? error.message : i18n.t("agentPortal.contractLoadError"));
        }
      })
      .finally(() => {
        if (active) setShopProductCreditContractsLoading(false);
      });

    return () => { active = false; };
  }, [section, selectedShopId, shopsLoaded, retry]);

  useEffect(() => {
    if (!["orders", "myRequests"].includes(section) || productDirectoryLoaded) return;
    let active = true;
    const loadProductDirectory = async () => {
      setProductDirectoryError("");
      if (section === "orders") setCatalogError("");
      try {
        const result: unknown = await getProducts();
        if (!active) return;
        if (!Array.isArray(result)) throw new Error(i18n.t("agentPortal.productNamesUnavailable"));
        setProductDirectory(result.filter(
          (product): product is Product =>
            Boolean(product) &&
            typeof product === "object" &&
            typeof product.id === "number" &&
            typeof product.code === "string",
        ));
        setProductDirectoryLoaded(true);
      } catch (error: unknown) {
        if (active) {
          const message = error instanceof Error ? error.message : i18n.t("agentPortal.productNamesUnavailable");
          setProductDirectoryError(message);
          setProductDirectoryLoaded(true);
        }
      }
    };
    void loadProductDirectory();
    return () => { active = false; };
  }, [section, productDirectoryLoaded, retry]);

  useEffect(() => {
    let active = true;
    const loadSection = async () => {
      setSectionError("");
      if (section === "overview" || section === "ecu") {
        setSectionLoading(false);
        return;
      }
      setSectionLoading(true);
      try {
        switch (section) {
          case "profile":
            setTypeHistory(await agentPortalService.getTypeHistory());
            break;
          case "contracts":
            setContracts(await agentPortalService.getContracts(contractsPage, PAGE_SIZE));
            break;
          case "advances":
            setAdvances(await agentPortalService.getAdvances(advancesPage, PAGE_SIZE));
            break;
          case "deliveries":
            setDeliveries(await agentPortalService.getDeliveries(deliveriesPage, PAGE_SIZE, {
              ...(deliveryStatus ? { status: deliveryStatus } : {}),
              ...(deliveryDateFrom ? { deliveryDateFrom } : {}),
              ...(deliveryDateTo ? { deliveryDateTo } : {}),
            }));
            break;
          case "debt": {
            const contractPage = await agentPortalService.getContracts(1, 500);
            if (!active) return;
            const eligibleContracts = contractPage.results.filter((contract) => contract.allowsProductAdvance === true);
            setProductCreditContracts(eligibleContracts);
            setProductDebt(null);
            setCreditSales(null);
            setDebtPayments([]);
            if (debtContract && eligibleContracts.some((contract) => contract.id === debtContract)) {
              const [debt, sales, payments] = await Promise.all([
                agentPortalService.getProductDebt(debtContract),
                agentPortalService.getCreditSales(salesPage, 50),
                agentPortalService.getDebtPayments(),
              ]);
              if (!active) return;
              setProductDebt(debt);
              setCreditSales(sales);
              setDebtPayments(payments);
            }
            break;
          }
          case "myRequests": {
            const orderPage = await agentPortalService.getOrderRequests(
              orderFilter || undefined,
              ordersPage,
              ORDER_REQUEST_PAGE_SIZE,
            );
            if (!active) return;
            setOrders(orderPage);
            break;
          }
        }
      } catch (error: unknown) {
        if (active) setSectionError(error instanceof Error ? error.message : i18n.t("agentPortal.loadError"));
      } finally {
        if (active) setSectionLoading(false);
      }
    };
    void loadSection();
    return () => { active = false; };
  }, [section, contractsPage, advancesPage, deliveriesPage, deliveryStatus, deliveryDateFrom, deliveryDateTo, salesPage, debtContract, orderFilter, ordersPage, retry]);

  const shopProductsWithCatalog = useMemo<ShopCatalogItem[]>(
    () => products.map((item) => {
      const productId = item.productId ?? item.product?.id;
      const catalogProduct = productId == null
        ? undefined
        : productDirectory.find((product) => product.id === productId);
      return catalogProduct && item.product
        ? {
            ...item,
            product: {
              ...item.product,
              ...catalogProduct,
              imageUrl: catalogProduct.imageUrl,
            },
          }
        : item;
    }),
    [products, productDirectory],
  );
  const productDetailsItem = productDetailRoute &&
    selectedShopId === detailsShopId &&
    catalogShopId === detailsShopId
    ? shopProductsWithCatalog.find((item) => item.productId === detailsProductId)
    : undefined;
  const productCategories = useMemo(() => {
    const categoryNames = new Map<number, string>();
    for (const item of shopProductsWithCatalog) {
      const categoryId = item.product?.categoryId;
      const categoryName = item.product?.categoryName?.trim();
      if (typeof categoryId === "number" && categoryName) {
        categoryNames.set(categoryId, categoryName);
      }
    }
    const options: ProductCategoryOption[] = [];
    const visited = new Set<number>();

    const collectProductCategoryIds = (node: CategoryNode): Set<number> => {
      const ids = new Set<number>();
      if (categoryNames.has(node.id)) ids.add(node.id);
      node.subCategories?.forEach((child) => {
        collectProductCategoryIds(child).forEach((id) => ids.add(id));
      });
      return ids;
    };

    const visit = (nodes: CategoryNode[], depth: number, parentId: number | null) => {
      [...nodes]
        .sort((left, right) => left.displayOrder - right.displayOrder)
        .forEach((node) => {
          visited.add(node.id);
          const productCategoryIds = [...collectProductCategoryIds(node)];
          if (productCategoryIds.length) {
            options.push({
              id: node.id,
              name: node.name?.trim() || categoryNames.get(node.id) || node.code,
              depth,
              parentCategoryId: node.parentCategoryId ?? parentId,
              productCategoryIds,
            });
          }
          visit(node.subCategories ?? [], depth + 1, node.id);
        });
    };

    visit(categoryTree, 0, null);
    [...categoryNames.entries()]
      .filter(([id]) => !visited.has(id))
      .sort((left, right) => left[1].localeCompare(right[1], activeLanguage))
      .forEach(([id, name]) => {
        options.push({ id, name, depth: 0, parentCategoryId: null, productCategoryIds: [id] });
      });
    return options;
  }, [shopProductsWithCatalog, categoryTree, activeLanguage]);
  const categoryFilterTree = useMemo(() => {
    const nodesById = new Map<number, CategoryFilterNode>();
    const roots: CategoryFilterNode[] = [];

    productCategories.forEach((category) => {
      nodesById.set(category.id, { ...category, children: [] });
    });
    productCategories.forEach((category) => {
      const filterNode = nodesById.get(category.id);
      if (!filterNode) return;
      const parent = category.parentCategoryId === null
        ? undefined
        : nodesById.get(category.parentCategoryId);
      if (parent) parent.children.push(filterNode);
      else roots.push(filterNode);
    });
    return roots;
  }, [productCategories]);
  const defaultExpandedCategoryIds = useMemo(
    () => new Set(categoryFilterTree
      .filter((category) => category.depth === 0 && category.children.length > 0)
      .map((category) => category.id)),
    [categoryFilterTree],
  );
  const visibleExpandedCategoryIds = expandedCategoryIds ?? defaultExpandedCategoryIds;
  const selectedCategoryAncestors = useMemo(() => {
    const ancestors = new Set<number>();
    let category = productCategories.find((option) => option.id === selectedCategoryId);
    while (category?.parentCategoryId != null) {
      const parentId = category.parentCategoryId;
      if (ancestors.has(parentId)) break;
      ancestors.add(parentId);
      category = productCategories.find((option) => option.id === parentId);
    }
    return ancestors;
  }, [productCategories, selectedCategoryId]);

  useEffect(() => {
    if (!isCatalogFilterOpen || selectedCategoryAncestors.size === 0) return;
    setExpandedCategoryIds((current) => {
      const next = new Set(current ?? defaultExpandedCategoryIds);
      let changed = false;
      selectedCategoryAncestors.forEach((ancestorId) => {
        if (!next.has(ancestorId)) {
          next.add(ancestorId);
          changed = true;
        }
      });
      return changed ? next : current;
    });
  }, [
    isCatalogFilterOpen,
    selectedCategoryAncestors,
    defaultExpandedCategoryIds,
  ]);
  const selectedCategoryProductIds = useMemo(() => {
    const selectedCategory = productCategories.find(
      (category) => category.id === selectedCategoryId,
    );
    return new Set(
      selectedCategory?.productCategoryIds ??
        (selectedCategoryId === null ? [] : [selectedCategoryId]),
    );
  }, [productCategories, selectedCategoryId]);
  const brandOptions = useMemo(
    () => [...new Set(shopProductsWithCatalog
      .map((item) => item.product?.brandName?.trim())
      .filter((brand): brand is string => Boolean(brand)))]
      .sort((left, right) => left.localeCompare(right, activeLanguage)),
    [shopProductsWithCatalog, activeLanguage],
  );
  const catalogSortOptions: { value: typeof catalogSort; label: string }[] = [
    { value: "featured", label: t("agentPortal.sortRecommended") },
    { value: "priceAsc", label: t("agentPortal.sortPriceAscending") },
    { value: "priceDesc", label: t("agentPortal.sortPriceDescending") },
    { value: "name", label: t("agentPortal.sortName") },
  ];
  const selectedSortLabel = catalogSortOptions.find(
    (option) => option.value === catalogSort,
  )?.label ?? t("agentPortal.sortBy");
  const activeCatalogFilterCount =
    Number(selectedCategoryId !== null) +
    selectedBrands.length +
    Number(Boolean(minimumPrice || maximumPrice));
  const visibleProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    const minPriceValue = Number(minimumPrice);
    const maxPriceValue = Number(maximumPrice);
    const minPrice = minimumPrice.trim() && Number.isFinite(minPriceValue) ? minPriceValue : null;
    const maxPrice = maximumPrice.trim() && Number.isFinite(maxPriceValue) ? maxPriceValue : null;
    const filtered = shopProductsWithCatalog.filter((item) => {
      const matchesCategory =
        selectedCategoryId === null ||
        (item.product?.categoryId != null &&
          selectedCategoryProductIds.has(item.product.categoryId));
      const matchesBrand =
        selectedBrands.length === 0 ||
        selectedBrands.includes(item.product?.brandName?.trim() ?? "");
      const matchesPrice =
        (minPrice === null || item.salePrice >= minPrice) &&
        (maxPrice === null || item.salePrice <= maxPrice);
      const matchesQuery = [
        item.product?.name,
        item.product?.code,
        item.product?.sku,
        item.product?.brandName,
        item.product?.categoryName,
      ]
        .some((value) => value?.toLowerCase().includes(query));
      return matchesCategory && matchesBrand && matchesPrice && matchesQuery;
    });
    if (catalogSort === "priceAsc") {
      filtered.sort((left, right) => left.salePrice - right.salePrice);
    } else if (catalogSort === "priceDesc") {
      filtered.sort((left, right) => right.salePrice - left.salePrice);
    } else if (catalogSort === "name") {
      filtered.sort((left, right) =>
        (left.product?.name?.trim() || left.product?.code || "")
          .localeCompare(right.product?.name?.trim() || right.product?.code || "", activeLanguage),
      );
    }
    return filtered.slice(0, 40);
  }, [
    shopProductsWithCatalog,
    productSearch,
    selectedCategoryId,
    selectedCategoryProductIds,
    selectedBrands,
    minimumPrice,
    maximumPrice,
    catalogSort,
    activeLanguage,
  ]);

  useEffect(() => {
    if (!isCatalogSortOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !catalogActionsRef.current?.contains(event.target)
      ) {
        setIsCatalogSortOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsCatalogSortOpen(false);
        sortTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCatalogSortOpen]);

  useEffect(() => {
    if (productDetailRoute || pendingProductScrollId.current === null) return;
    const card = productCardRefs.current.get(pendingProductScrollId.current);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    pendingProductScrollId.current = null;
  }, [productDetailRoute, visibleProducts]);

  const selectedProductSummary = useMemo(
    () => Object.entries(selectedItems)
      .map(([id, quantity]) => ({ item: shopProductsWithCatalog.find((product) => product.productId === Number(id)), id, quantity }))
      .filter((entry) => entry.quantity > 0),
    [shopProductsWithCatalog, selectedItems],
  );
  const selectedCreditSales = creditSales?.results.filter((sale) => sale.contractId === debtContract) ?? [];
  const selectedDebtPayments = debtPayments.filter((payment) => payment.agentContractId === debtContract);

  const refreshOrderRequests = useCallback(async () => {
    try {
      const pendingOrders = await agentPortalService.getOrderRequests("Pending", 1, ORDER_REQUEST_PAGE_SIZE);
      if (orderFilter === "Pending") {
        setOrders(pendingOrders);
        setOrdersPage(1);
      } else {
        const currentOrders = await agentPortalService.getOrderRequests(
          orderFilter || undefined,
          ordersPage,
          ORDER_REQUEST_PAGE_SIZE,
        );
        setOrders(currentOrders);
      }

      if (expandedOrderId) {
        try {
          const details = await agentPortalService.getOrderRequest(expandedOrderId);
          setOrderDetails((current) => ({ ...current, [expandedOrderId]: details }));
        } catch (detailsError: unknown) {
          toast.error(detailsError instanceof Error ? detailsError.message : t("agentPortal.loadError"));
        }
      }
    } catch (refreshError: unknown) {
      const message = refreshError instanceof Error ? refreshError.message : t("agentPortal.loadError");
      if (section === "myRequests") setSectionError(message);
      else toast.error(message);
    }
  }, [expandedOrderId, orderFilter, ordersPage, section, t]);

  const handleOrderDecisionNotification = useCallback(async (notification: AgentNotification) => {
    const requestId = notification.relatedEntityId;
    if (!requestId) return;

    try {
      const updatedRequest = await agentPortalService.getOrderRequest(requestId);
      setOrderDetails((current) => ({ ...current, [requestId]: updatedRequest }));
      setOrders((current) => {
        if (!current) return current;
        const existing = current.results.some((order) => order.id === requestId);
        const updatedStatus = getRequestStatus(updatedRequest.status);
        const matchesFilter = !orderFilter || updatedStatus === orderFilter;
        if (!matchesFilter) {
          if (!existing) return current;
          return {
            ...current,
            totalItems: Math.max(0, current.totalItems - 1),
            results: current.results.filter((order) => order.id !== requestId),
          };
        }
        if (!existing) return current;
        return {
          ...current,
          results: current.results.map((order) => order.id === requestId ? updatedRequest : order),
        };
      });

      if (!orders?.results.some((order) => order.id === requestId)) {
        await refreshOrderRequests();
      }
    } catch (requestError: unknown) {
      const message = requestError instanceof Error ? requestError.message : t("agentPortal.loadError");
      toast.error(message);
      await refreshOrderRequests();
    }
  }, [orderFilter, orders?.results, refreshOrderRequests, t]);

  const selectedCount = Object.keys(selectedItems).length;
  const selectedQuantity = Object.values(selectedItems).reduce((total, quantity) => total + quantity, 0);
  const contractCartTotals = useMemo(
    () => shopProductCreditContracts.map((contract) => ({
      contract,
      totalInCents: selectedProductSummary.reduce(
        (total, { item, quantity }) => total + (item ? getDiscountedPriceInCents(item.salePrice, contract.productCreditDiscountPercent ?? 0) * quantity : 0),
        0,
      ),
    })),
    [selectedProductSummary, shopProductCreditContracts],
  );

  const addProductToCart = (productId: number, button: HTMLButtonElement) => {
    const from = button.getBoundingClientRect();
    const cart = cartButtonRef.current?.getBoundingClientRect();
    if (cart) {
      setFlyingProduct({
        productId,
        fromX: from.left + from.width / 2,
        fromY: from.top + from.height / 2,
        deltaX: cart.left + cart.width / 2 - (from.left + from.width / 2),
        deltaY: cart.top + cart.height / 2 - (from.top + from.height / 2),
      });
    }
    setLastAddedProductId(productId);
    setAddAnimationKey((key) => key + 1);
    setCartAnimationKey((key) => key + 1);
    setSelectedItems((items) => ({ ...items, [productId]: (items[productId] ?? 0) + 1 }));
  };
  const summaryValue = (value?: number | null, alternate?: number | null, nested?: number | null) =>
    value == null && alternate == null && nested == null ? "—" : formatAmd(value ?? alternate ?? nested);
  const financialContracts = summary?.contracts ?? [];
  const dustContracts = financialContracts.filter((contract) => contract.contractType === "Dust");
  const productCreditFinancialContracts = financialContracts.filter((contract) => contract.contractType === "ProductCredit");
  const financialChartData = (contracts: AgentPortalFinancialContract[]) => contracts
    .filter((contract) => [
      contract.totalAdvancedAmount,
      contract.totalRepaidAmount,
      contract.outstandingAmount,
    ].some((amount) => typeof amount === "number" && Number.isFinite(amount) && amount !== 0))
    .map((contract) => ({
      contract: contract.contractNumber || "—",
      advanced: contract.totalAdvancedAmount ?? undefined,
      repaid: contract.totalRepaidAmount ?? undefined,
      outstanding: contract.outstandingAmount ?? undefined,
    }));
  const renderContractChart = (contracts: AgentPortalFinancialContract[]) => {
    const data = financialChartData(contracts);
    if (!data.length) return null;
    return (
      <div className={styles.financialChart} role="img" aria-label={t("agentPortal.financialDashboard.chartLabel")}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 12 }} barCategoryGap="20%">
            <CartesianGrid stroke={FINANCIAL_CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="contract" tick={{ fill: FINANCIAL_CHART_COLORS.axis, fontSize: 11 }} tickLine={false} axisLine={{ stroke: FINANCIAL_CHART_COLORS.grid }} />
            <YAxis
              width={78}
              tick={{ fill: FINANCIAL_CHART_COLORS.axis, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => Number(value).toLocaleString(i18n.resolvedLanguage?.startsWith("am") ? "hy-AM" : i18n.resolvedLanguage || undefined)}
            />
            <Tooltip
              formatter={(value) => formatAmd(Number(value))}
              contentStyle={{ border: `1px solid #303640`, borderRadius: 6, background: FINANCIAL_CHART_COLORS.tooltipBackground, color: FINANCIAL_CHART_COLORS.tooltipText }}
              itemStyle={{ color: FINANCIAL_CHART_COLORS.tooltipText }}
              labelStyle={{ color: FINANCIAL_CHART_COLORS.tooltipHeading }}
            />
            <Legend
              formatter={(value) => <span style={{ color: FINANCIAL_CHART_COLORS.axis }}>{value}</span>}
              wrapperStyle={{ color: FINANCIAL_CHART_COLORS.axis, fontSize: 12 }}
            />
            <Bar dataKey="advanced" name={t("agentPortal.totalAdvanced")} fill={FINANCIAL_CHART_COLORS.secondary} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
            <Bar dataKey="repaid" name={t("agentPortal.totalRepaid")} fill={FINANCIAL_CHART_COLORS.positive} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
            <Bar dataKey="outstanding" name={t("agentPortal.contractBalance")} fill={FINANCIAL_CHART_COLORS.balance} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };
  const renderProductCreditBalanceChart = () => {
    const data = (summary?.balances?.productCreditContracts ?? [])
      .filter((contract) => [
        contract.creditLimitAmd,
        contract.outstandingAmountAmd,
        contract.availableCreditAmd,
      ].some((amount) => typeof amount === "number" && Number.isFinite(amount) && amount !== 0))
      .map((contract) => ({
        contract: contract.contractNumber || "—",
        limit: contract.creditLimitAmd ?? undefined,
        outstanding: contract.outstandingAmountAmd ?? undefined,
        available: contract.availableCreditAmd ?? undefined,
      }));
    if (!data.length) return null;
    return (
      <div className={styles.financialChart} role="img" aria-label={t("agentPortal.financialDashboard.creditBalanceChartLabel")}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 12 }} barCategoryGap="20%">
            <CartesianGrid stroke={FINANCIAL_CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="contract" tick={{ fill: FINANCIAL_CHART_COLORS.axis, fontSize: 11 }} tickLine={false} axisLine={{ stroke: FINANCIAL_CHART_COLORS.grid }} />
            <YAxis
              width={78}
              tick={{ fill: FINANCIAL_CHART_COLORS.axis, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => Number(value).toLocaleString(i18n.resolvedLanguage?.startsWith("am") ? "hy-AM" : i18n.resolvedLanguage || undefined)}
            />
            <Tooltip
              formatter={(value) => formatAmd(Number(value))}
              contentStyle={{ border: `1px solid #303640`, borderRadius: 6, background: FINANCIAL_CHART_COLORS.tooltipBackground, color: FINANCIAL_CHART_COLORS.tooltipText }}
              itemStyle={{ color: FINANCIAL_CHART_COLORS.tooltipText }}
              labelStyle={{ color: FINANCIAL_CHART_COLORS.tooltipHeading }}
            />
            <Legend
              formatter={(value) => <span style={{ color: FINANCIAL_CHART_COLORS.axis }}>{value}</span>}
              wrapperStyle={{ color: FINANCIAL_CHART_COLORS.axis, fontSize: 12 }}
            />
            <Bar dataKey="limit" name={t("agentPortal.productCreditLimit")} fill={FINANCIAL_CHART_COLORS.neutral} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
            <Bar dataKey="outstanding" name={t("agentPortal.financialDashboard.productCreditOutstanding")} fill={FINANCIAL_CHART_COLORS.negative} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
            <Bar dataKey="available" name={t("agentPortal.productCreditBalance")} fill={FINANCIAL_CHART_COLORS.balance} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };
  const renderFinancialContract = (contract: AgentPortalFinancialContract, type: "Dust" | "ProductCredit") => {
    const advances = contract.advances ?? [];
    const isProductCredit = type === "ProductCredit";
    return (
      <article className={styles.summaryContractCard} key={contract.contractId ?? `${type}-${contract.contractNumber ?? contract.contractDate ?? "unknown"}`}>
        <div className={styles.summaryContractHeading}>
          <div>
            <span className={styles.eyebrow}>{t(`agentPortal.financialDashboard.contractTypes.${type}`)}</span>
            <h4>{contract.contractNumber || "—"}</h4>
          </div>
          <span className={`${styles.summaryStatus} ${getStatusToneClass(contract.status)}`}>
            {contract.status ? getRecordStatus(contract.status, t) : "—"}
          </span>
        </div>
        <dl className={styles.summaryContractTerms}>
          <div><dt>{t("agentPortal.contractSigningDate")}</dt><dd>{formatDate(contract.contractDate)}</dd></div>
          <div>
            <dt>{t(isProductCredit ? "agentPortal.productCreditDeadline" : "agentPortal.repaymentDeadline")}</dt>
            <dd>{formatDate(isProductCredit ? contract.productCreditDeadline : contract.repaymentDeadline)}</dd>
          </div>
          {isProductCredit ? (
            <>
              <div><dt>{t("agentPortal.productCreditLimit")}</dt><dd>{summaryValue(contract.productCreditLimitAmd)}</dd></div>
              <div><dt>{t("agentPortal.financialDashboard.productCreditOutstanding")}</dt><dd>{summaryValue(contract.productCreditOutstandingAmd)}</dd></div>
              <div><dt>{t("agentPortal.financialDashboard.productCreditAvailable")}</dt><dd>{summaryValue(contract.productCreditAvailableAmd)}</dd></div>
              <div>
                <dt>{t("agentPortal.productCreditDiscount")}</dt>
                <dd>{contract.productCreditDiscountPercent == null ? "—" : `${formatNumber(contract.productCreditDiscountPercent)}%`}</dd>
              </div>
              <div>
                <dt>{t("agentPortal.financialDashboard.acceptsNewPurchases")}</dt>
                <dd>{contract.acceptsNewProductPurchases == null ? "—" : t(contract.acceptsNewProductPurchases ? "common.yes" : "common.no")}</dd>
              </div>
              <div>
                <dt>{t("agentPortal.financialDashboard.restoreLimitAfterRepayment")}</dt>
                <dd>{contract.restoreProductCreditLimitAfterRepayment == null ? "—" : t(contract.restoreProductCreditLimitAfterRepayment ? "common.yes" : "common.no")}</dd>
              </div>
              <div><dt>{t("agentPortal.totalAdvanced")}</dt><dd>{summaryValue(contract.totalAdvancedAmount)}</dd></div>
              <div><dt>{t("agentPortal.totalRepaid")}</dt><dd>{summaryValue(contract.totalRepaidAmount)}</dd></div>
              <div><dt>{t("agentPortal.contractBalance")}</dt><dd>{summaryValue(contract.outstandingAmount)}</dd></div>
            </>
          ) : (
            <>
              <div><dt>{t("agentPortal.totalAdvanced")}</dt><dd>{summaryValue(contract.totalAdvancedAmount)}</dd></div>
              <div><dt>{t("agentPortal.totalRepaid")}</dt><dd>{summaryValue(contract.totalRepaidAmount)}</dd></div>
              <div><dt>{t("agentPortal.contractBalance")}</dt><dd>{summaryValue(contract.outstandingAmount)}</dd></div>
              <div><dt>{t("agentPortal.financialDashboard.activeAdvances")}</dt><dd>{contract.activeAdvancesCount ?? "—"}</dd></div>
            </>
          )}
        </dl>
        {!isProductCredit && advances.length > 0 && (
          <div className={styles.summaryAdvances}>
            <h5>{t("agentPortal.advances")}</h5>
            {advances.map((advance, index) => (
              <div className={styles.summaryAdvance} key={advance.advanceId ?? advance.advanceNumber ?? `${contract.contractId}-advance-${index}`}>
                <div>
                  <strong>{advance.advanceNumber || "—"}</strong>
                  <span>{advance.advanceType
                    ? t(`agentPortal.financialDashboard.advanceTypes.${advance.advanceType}`, { defaultValue: advance.advanceType })
                    : "—"}</span>
                </div>
                <dl>
                  <div><dt>{t("agentPortal.status")}</dt><dd>{advance.status ? getRecordStatus(advance.status, t) : "—"}</dd></div>
                  <div><dt>{t("agentPortal.financialDashboard.advanceDate")}</dt><dd>{formatDate(advance.advanceDate)}</dd></div>
                  <div><dt>{t("agentPortal.financialDashboard.amount")}</dt><dd>{summaryValue(advance.advancedAmountAmd)}</dd></div>
                  <div><dt>{t("agentPortal.repaymentDeadline")}</dt><dd>{formatDate(advance.repaymentDeadline)}</dd></div>
                  <div><dt>{t("agentPortal.financialDashboard.extensionCount")}</dt><dd>{advance.extensionCount ?? "—"}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </article>
    );
  };

  const handleOpenNotification = useCallback((notification: AgentNotification) => {
    if (notification.relatedEntityType === "ProgrammerServiceOrder" || notification.type.startsWith("EcuServiceOrder")) {
      setEcuNotificationOrderId(notification.relatedEntityId ?? undefined);
      setEcuNotificationPaymentId(undefined);
      setEcuOrderRefreshKey((current) => current + 1);
      navigateToSection("ecuOrders");
    } else if (notification.relatedEntityType === "ProgrammerServicePayment" || notification.type.startsWith("EcuServicePayment")) {
      setEcuNotificationOrderId(undefined);
      setEcuNotificationPaymentId(notification.relatedEntityId ?? undefined);
      setEcuOrderRefreshKey((current) => current + 1);
      navigateToSection("ecuPayments");
    } else if (notification.relatedEntityType === "AgentOrderRequest" || notification.type.startsWith("Order")) {
      setOrdersPage(1);
      navigateToSection("myRequests");
    } else if (notification.relatedEntityType === "AgentAdvance") {
      setAdvancesPage(1);
      navigateToSection("advances");
    } else if (notification.relatedEntityType === "AgentContract" || notification.type.startsWith("Contract")) {
      setContractsPage(1);
      navigateToSection("contracts");
    }
  }, [navigateToSection]);

  const submitOrder = async () => {
    const shopId = selectedShop?.id;
    const entries = Object.entries(selectedItems).map(([id, quantity]) => ({
      productId: Number(id),
      quantity,
    }));
    if (
      !Number.isInteger(shopId) ||
      !shopId ||
      shopId <= 0 ||
      shopProductCreditContractsLoading ||
      !!shopProductCreditContractsError ||
      !shopProductCreditContracts.length ||
      !entries.length ||
      entries.length > 50 ||
      entries.some(({ quantity }) => !Number.isInteger(quantity) || quantity <= 0) ||
      selectedProductSummary.some(({ item, quantity }) => !item || quantity > item.quantity)
    ) return;
    setIsSubmittingOrder(true);
    setSectionError("");
    setOrderSuccess("");
    try {
      await agentPortalService.createOrderRequest({
        shopId,
        items: entries,
      });
      setSelectedItems({});
      setOrderStep("catalog");
      setOrderSuccess(t("agentPortal.orderSubmitted"));
      setOrdersPage(1);
      setExpandedOrderId(null);
      navigateToSection("myRequests");
    } catch (error: unknown) {
      setSectionError(error instanceof Error ? error.message : t("agentPortal.submitError"));
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await dispatch(logout()).unwrap();
      navigate("/login", { replace: true });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("agentPortal.logoutError"));
      setIsLoggingOut(false);
    }
  };

  const loadDeliveryDetails = async (deliveryId: string) => {
    setLoadingDeliveryId(deliveryId);
    setDeliveryDetailErrors((errors) => ({ ...errors, [deliveryId]: "" }));
    try {
      const details = await agentPortalService.getDeliveryDetails(deliveryId);
      setDeliveryDetails((current) => ({ ...current, [deliveryId]: details }));
    } catch (error: unknown) {
      setDeliveryDetailErrors((errors) => ({
        ...errors,
        [deliveryId]: error instanceof Error ? error.message : t("agentPortal.deliveryDetailsError"),
      }));
    } finally {
      setLoadingDeliveryId((current) => current === deliveryId ? null : current);
    }
  };

  const toggleDeliveryDetails = async (deliveryId: string) => {
    if (expandedDeliveryId === deliveryId) {
      setExpandedDeliveryId(null);
      return;
    }

    setExpandedDeliveryId(deliveryId);
    if (!deliveryDetails[deliveryId]) await loadDeliveryDetails(deliveryId);
  };

  const canSwitchPortal = isProgrammerAgent ? hasStandardPortalAccess : hasProgrammerAgentAccess;
  const completedEcuOrders = ecuEarningsOrders.filter((order) => order.status === 4);
  const pendingEcuOrders = ecuEarningsOrders.filter((order) => order.status !== 4 && order.status !== 3);
  const ecuOutstanding = ecuEarningsOrders.reduce((total, order) => total + Math.max(0, order.balanceAmd), 0);
  const ecuReceived = ecuEarningsOrders.reduce((total, order) => total + Math.max(0, order.paidAmountAmd), 0);
  const filteredEcuPricing = useMemo(() => {
    const query = ecuPricingSearch.trim().toLocaleLowerCase();
    return ecuPricing.filter((item) => {
      const matchesQuery = !query || [item.vehicleName, item.ecuManufacturer, item.ecuModel, item.serviceName, item.programmerUsername, item.hardwareNumber, item.softwareNumber]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(query);
      return matchesQuery;
    });
  }, [ecuPricing, ecuPricingSearch]);
  const myEcuPricedServices = useMemo(
    () => filteredEcuPricing.filter((item) => ecuAgentPrices[`${item.programmerUserId}:${item.vehicleEcuServiceId}`]?.sellingPrice != null),
    [ecuAgentPrices, filteredEcuPricing],
  );
  const filteredMyEcuPricedServices = useMemo(() => {
    const query = publicEcuPricesSearch.trim().toLocaleLowerCase();
    return myEcuPricedServices.filter((item) => !query || [item.vehicleName, item.ecuManufacturer, item.ecuModel, item.serviceName, item.hardwareNumber, item.softwareNumber]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase()
      .includes(query));
  }, [myEcuPricedServices, publicEcuPricesSearch]);
  const switchPortalLabel = isProgrammerAgent
    ? t("agentPortal.programmerAgent.switchToStandard")
    : t("agentPortal.programmerAgent.switchToProgrammer");
  const currentPortalModeLabel = isProgrammerAgent
    ? t("agentPortal.modeSwitcher.programmer")
    : t("agentPortal.modeSwitcher.standard");
  const switchPortal = () => navigate(isProgrammerAgent ? "/agent-portal" : "/agent-portal/ecu");
  const sections: Array<{ id: PortalSection; label: string; icon: typeof UserRound }> = isProgrammerAgent ? [
    { id: "ecu", label: t("programmerServiceOrders.menu.services", { defaultValue: "Available services" }), icon: Cpu },
    { id: "ecuPrices", label: t("agentPortal.mobile.ecuPrices"), icon: Wallet },
    { id: "ecuOrders", label: t("programmerServiceOrders.menu.orders", { defaultValue: "My ECU orders" }), icon: ShoppingCart },
    { id: "ecuPayments", label: t("programmerServiceOrders.menu.payments", { defaultValue: "Payments to Programmer" }), icon: CreditCard },
    { id: "ecuEarnings", label: t("agentPortal.mobile.ecuEarnings"), icon: TrendingUp },
    { id: "profile", label: t("agentPortal.profile"), icon: UserRound },
  ] : [
    { id: "overview", label: t("agentPortal.overview"), icon: ClipboardList },
    { id: "contracts", label: t("agentPortal.contracts"), icon: FileText },
    { id: "advances", label: t("agentPortal.advances"), icon: CreditCard },
    { id: "deliveries", label: t("agentPortal.deliveries"), icon: Package },
    { id: "debt", label: t("agentPortal.productDebt"), icon: CreditCard },
    { id: "orders", label: t("agentPortal.orders"), icon: ShoppingCart },
    { id: "myRequests", label: t("agentPortal.myRequests"), icon: ListChecks },
    { id: "profile", label: t("agentPortal.profile"), icon: UserRound },
  ];
  const primaryMobileSections = sections.filter(({ id }) =>
    isProgrammerAgent
       ? ["ecu", "ecuPrices", "ecuOrders", "ecuPayments", "ecuEarnings"].includes(id)
      : ["overview", "orders", "myRequests", "contracts"].includes(id),
  );
  const moreMobileSections = sections.filter(({ id }) =>
    !primaryMobileSections.some((primary) => primary.id === id),
  );
  const mobileNavAccent: Record<PortalSection, string> = {
    overview: "#269C91",
    contracts: "#D69A32",
    orders: "#DF7950",
    myRequests: "#6D9B68",
    advances: "#269C91",
    deliveries: "#D69A32",
    debt: "#528BC5",
    profile: "#9274BD",
    ecu: "#269C91",
    ecuPrices: "#D69A32",
    ecuOrders: "#DF7950",
    ecuPayments: "#528BC5",
    ecuEarnings: "#8E6FC0",
  };
  const mobileNavAccentSurface: Record<PortalSection, string> = {
    overview: "#EAF6F4",
    contracts: "#FBF2DF",
    orders: "#FBEDE7",
    myRequests: "#EDF5EA",
    advances: "#E1F3EF",
    deliveries: "#FBF0D9",
    debt: "#E5EFFA",
    profile: "#F0E9F8",
    ecu: "#E1F3EF",
    ecuPrices: "#FBF2DF",
    ecuOrders: "#FBEDE7",
    ecuPayments: "#E5EFFA",
    ecuEarnings: "#F0E9F8",
  };
  const moreTouchStartY = useRef<number | null>(null);
  const hasBalanceContracts = dustContracts.length > 0 || productCreditFinancialContracts.length > 0;
  const hasBalanceSummary = !summaryLoading && !summaryError && hasBalanceContracts;
  const showBalanceToggle = !isProgrammerAgent && (summaryLoading || Boolean(summaryError) || hasBalanceContracts);
  const headerRefreshButton = (
    <Button
      variant="secondary"
      size="small"
      className={styles.refreshButton}
      aria-label={t("agentPortal.refresh")}
      title={t("agentPortal.refresh")}
      onClick={() => setRetry((current) => current + 1)}
    >
      <RefreshCw size={15} aria-hidden="true" />
    </Button>
  );
  const headerBalanceToggleButton = (
    <button
      type="button"
      className={styles.mobileHeaderToggle}
      onClick={() => {
        if (hasBalanceSummary) {
          setIsMobileHeaderExpanded((expanded) => !expanded);
        } else {
          void loadFinancialSummary();
        }
      }}
      aria-expanded={hasBalanceSummary && isMobileHeaderExpanded}
      aria-busy={summaryLoading}
      aria-label={t("agentPortal.accountBalance")}
      title={t("agentPortal.accountBalance")}
      disabled={summaryLoading}
    >
      <Wallet size={16} className={styles.mobileBalanceIcon} aria-hidden="true" />
      {isMobileHeaderExpanded
        ? <ChevronUp size={16} className={styles.desktopBalanceChevron} aria-hidden="true" />
        : <ChevronDown size={16} className={styles.desktopBalanceChevron} aria-hidden="true" />}
    </button>
  );

  return (
    <main className={`${styles.page} ${styles.agentPortalPage} ${isProgrammerAgent ? styles.programmerAgentPortal : ""}`}>
      <header className={styles.header}>
        <div className={styles.headerUtilityRow}>
          <div className={styles.headerPrimaryActions}>
            <AgentNotifications
              accessToken={accessToken}
              onOpenNotification={handleOpenNotification}
              onOrderRequestDecision={(notification) => void handleOrderDecisionNotification(notification)}
              onRefreshOrderRequests={() => { if (!isProgrammerAgent) void refreshOrderRequests(); }}
              onRefreshEcuOrders={() => { if (isProgrammerAgent) setEcuOrderRefreshKey((current) => current + 1); }}
            />
            <CallingStatusButton />
          </div>
          <div className={styles.headerActions}>
            <PortalLanguageDropdown
              value={PORTAL_LANGUAGES.find(({ code }) => code === activeLanguage)?.code ?? "en"}
              onChange={(language) => {
                void i18n.changeLanguage(language);
                localStorage.setItem("i18nextLng", language);
              }}
            />
            <Button
              variant="secondary"
              size="small"
              className={styles.logoutButton}
              aria-label={t("header.logout")}
              onClick={() => setIsLogoutConfirmOpen(true)}
              disabled={isLoggingOut}
              aria-busy={isLoggingOut}
            >
              <LogOut size={15} aria-hidden="true" />
              <span className={styles.logoutLabel}>{t("header.logout")}</span>
            </Button>
          </div>
        </div>
        <div className={styles.headerMainRow}>
          <div className={styles.headerIdentity}>
            <div className={styles.headerBrand}>
              <span className={styles.portalLogoMark} role="img" aria-label="PRP Service">
                <span className={styles.portalLogoBrand}>
                  <span className={styles.portalLogoPrp}>PRP</span>
                  <span className={styles.portalLogoService}>Service</span>
                </span>
              </span>
              <div className={styles.headerProfile}>
                <span className={styles.eyebrow}>{t("agentPortal.portalLabel")}</span>
                <div className={styles.identityTitle}>
                  <h1>{profile ? getFullName(profile) : authUser?.username || t("agentPortal.portalTitle")}</h1>
                  {profile && (
                    <span className={`${styles.statusBadge} ${getStatusToneClass(profile.status, AGENT_STATUS_BY_VALUE)}`}>
                      <span className={styles.statusLabel}>{getStatusText(profile.status, t)}</span>
                    </span>
                  )}
                </div>
                {canSwitchPortal && (
                  <div className={styles.portalModeSwitcher}>
                    <span className={styles.portalModeCurrent}>
                      <span className={styles.portalModeLabel}>{t("agentPortal.modeSwitcher.current")}</span>
                      {currentPortalModeLabel}
                    </span>
                    <button
                      type="button"
                      onClick={switchPortal}
                      aria-label={switchPortalLabel}
                      title={switchPortalLabel}
                    >
                      <ArrowLeftRight size={14} aria-hidden="true" />
                      <span>{switchPortalLabel}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {!isProgrammerAgent && <div className={styles.headerBalanceActions}>
            {hasBalanceSummary ? (
              <div className={`${styles.balanceSummary} ${isMobileHeaderExpanded ? "" : styles.mobileHeaderCollapsed}`}>
                <div className={styles.balanceSummaryHeading}>
                  <span>{t("agentPortal.accountBalance")}</span>
                  <div className={styles.balanceSummaryActions}>
                    {headerRefreshButton}
                    {headerBalanceToggleButton}
                  </div>
                </div>
                <div className={`${styles.balanceValues} ${
                  (dustContracts.length > 0) !== (productCreditFinancialContracts.length > 0)
                    ? styles.balanceValuesSingle
                    : ""
                }`}>
                  {productCreditFinancialContracts.length > 0 && (
                    <div className={`${styles.balanceItem} ${styles.productBalanceItem}`}>
                      <small>{t("agentPortal.productCreditBalance")}</small>
                      <strong>{isBalanceVisible ? summaryValue(summary?.balances?.productCreditAvailableAmd) : "••••••"}</strong>
                    </div>
                  )}
                  {dustContracts.length > 0 && (
                    <div className={`${styles.balanceItem} ${styles.powderBalanceItem}`}>
                      <small>{t("agentPortal.powderAdvanceBalance")}</small>
                      <strong>{isBalanceVisible ? summaryValue(summary?.balances?.powderAdvanceOutstandingAmd) : "••••••"}</strong>
                    </div>
                  )}
                  <button
                    type="button"
                    className={styles.balanceToggle}
                    onClick={() => void toggleBalanceVisibility()}
                    aria-label={t(isBalanceVisible ? "agentPortal.hideBalance" : "agentPortal.showBalance")}
                    aria-pressed={isBalanceVisible}
                    aria-busy={isBalanceRefreshing}
                    disabled={summaryLoading || isBalanceRefreshing}
                  >
                    {isBalanceVisible ? <EyeOff size={17} aria-hidden="true" /> : isBalanceRefreshing ? <RefreshCw size={17} className={styles.balanceRefreshSpinner} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
                {balanceRefreshError && <span className={styles.balanceError} role="alert">{balanceRefreshError}</span>}
              </div>
            ) : (
              <div className={styles.balanceSummaryActions}>
                {headerRefreshButton}
                {showBalanceToggle && headerBalanceToggleButton}
              </div>
            )}
          </div>}
        </div>
      </header>

      <div className={`${styles.portalLayout} ${isSidebarCollapsed ? styles.portalLayoutCollapsed : styles.portalLayoutExpanded}`}>
        <aside className={`${styles.sidebar} ${isSidebarCollapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <div className={styles.sidebarHeader}>
            <span className={styles.sidebarLabel}>{t("agentPortal.navigation")}</span>
            <button
              type="button"
              className={styles.sidebarToggle}
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={t(isSidebarCollapsed ? "agentPortal.expandNavigation" : "agentPortal.collapseNavigation")}
              aria-expanded={!isSidebarCollapsed}
            >
              {isSidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          </div>
          <nav className={styles.navigation} aria-label={t("agentPortal.navigation")}>
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={section === id ? styles.navActive : ""}
                onClick={() => navigateToSection(id)}
                aria-current={section === id ? "page" : undefined}
                aria-label={label}
                title={isSidebarCollapsed ? label : undefined}
              >
                <Icon size={17} aria-hidden="true" /><span>{label}</span>
              </button>
            ))}
            {canSwitchPortal && (
              <button type="button" onClick={switchPortal} aria-label={switchPortalLabel} title={isSidebarCollapsed ? switchPortalLabel : undefined}>
                <ArrowLeftRight size={17} aria-hidden="true" /><span>{switchPortalLabel}</span>
              </button>
            )}
          </nav>
        </aside>

        <div className={styles.portalContent}>
          {sectionError && (
            <div className={styles.error} role="alert">
              <span>{sectionError}</span>
              <Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)}>{t("agentPortal.retry")}</Button>
            </div>
          )}

      {section === "overview" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>{t("agentPortal.overview")}</span>
              <h2>{t("agentPortal.financialSummary")}</h2>
              {(summary?.agentFullName || summary?.agentCode) && (
                <p className={styles.summaryAgent}>
                  {summary.agentFullName || "—"}{summary.agentCode ? ` · ${t("agentPortal.agentCode")}: ${summary.agentCode}` : ""}
                </p>
              )}
              {summaryLoadedAt && <span className={styles.summaryUpdated}>{t("agentPortal.financialDashboard.lastUpdated", {
                time: new Intl.DateTimeFormat(
                  i18n.resolvedLanguage?.startsWith("am") ? "hy-AM" : i18n.resolvedLanguage || undefined,
                  { dateStyle: "short", timeStyle: "short" },
                ).format(summaryLoadedAt),
              })}</span>}
            </div>
            <Button variant="secondary" size="small" className={styles.summaryRefreshButton} onClick={() => void loadFinancialSummary()} disabled={summaryLoading}>
              <RefreshCw size={15} aria-hidden="true" /> {summaryLoading ? t("agentPortal.loading") : t("agentPortal.refresh")}
            </Button>
          </div>
            {summary && (
              <div className={styles.mobileQuickSummary} aria-label={t("agentPortal.financialSummary")}>
                <article>
                  <span>{t("agentPortal.productCreditBalance")}</span>
                  <strong>{summaryValue(summary.balances?.productCreditAvailableAmd)}</strong>
                </article>
                <article>
                  <span>{t("agentPortal.powderAdvanceBalance")}</span>
                  <strong>{summaryValue(summary.balances?.powderAdvanceOutstandingAmd)}</strong>
                </article>
                <article>
                  <span>{t("agentPortal.contracts")}</span>
                  <strong>{financialContracts.length}</strong>
                </article>
              </div>
            )}
          {summaryError && <div className={styles.error} role="alert"><span>{summaryError}</span><Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)}>{t("agentPortal.retry")}</Button></div>}
          {profileError && <div className={styles.error} role="alert"><span>{profileError}</span><Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)}>{t("agentPortal.retry")}</Button></div>}
          {summaryLoading && !summary ? <PrpServiceLoader ariaLabel={t("agentPortal.loading")} /> : summary && (
            <>
              {financialContracts.length === 0 ? (
                <EmptyState text={t("agentPortal.noContracts")} />
              ) : (
                <div className={styles.financialContractSections}>
                  {dustContracts.length > 0 && (
                    <section className={styles.financialContractSection}>
                      <div className={styles.financialSectionHeading}>
                        <h3>{t("agentPortal.financialDashboard.contractTypes.Dust")}</h3>
                        <span>{dustContracts.length}</span>
                      </div>
                      <div className={styles.typeBalanceGrid}>
                        <article className={styles.financialKpiNegative}><span>{t("agentPortal.powderAdvanceBalance")}</span><strong>{summaryValue(summary.balances?.powderAdvanceOutstandingAmd)}</strong></article>
                      </div>
                      {renderContractChart(dustContracts)}
                      <div className={styles.summaryContractList}>
                        {dustContracts.map((contract) => renderFinancialContract(contract, "Dust"))}
                      </div>
                    </section>
                  )}
                  {productCreditFinancialContracts.length > 0 && (
                    <section className={styles.financialContractSection}>
                      <div className={styles.financialSectionHeading}>
                        <h3>{t("agentPortal.financialDashboard.contractTypes.ProductCredit")}</h3>
                        <span>{productCreditFinancialContracts.length}</span>
                      </div>
                      <div className={styles.typeBalanceGrid}>
                        <article className={styles.financialKpiNeutral}><span>{t("agentPortal.productCreditLimit")}</span><strong>{summaryValue(summary.balances?.productCreditLimitAmd)}</strong></article>
                        <article className={styles.financialKpiNegative}><span>{t("agentPortal.financialDashboard.productCreditOutstanding")}</span><strong>{summaryValue(summary.balances?.productCreditOutstandingAmd)}</strong></article>
                        <article className={styles.financialKpiBalance}><span>{t("agentPortal.productCreditBalance")}</span><strong>{summaryValue(summary.balances?.productCreditAvailableAmd)}</strong></article>
                      </div>
                      {renderProductCreditBalanceChart()}
                      {renderContractChart(productCreditFinancialContracts)}
                      <div className={styles.summaryContractList}>
                        {productCreditFinancialContracts.map((contract) => renderFinancialContract(contract, "ProductCredit"))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {isProgrammerAgent && section === "ecu" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>{t("agentPortal.programmerAgent.ecuWorkspace")}</span>
              <h2>{t("agentPortal.ecuProgramming")}</h2>
            </div>
            <Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)} disabled={ecuPricingLoading}>
              <RefreshCw size={15} aria-hidden="true" /> {ecuPricingLoading ? t("agentPortal.loading") : t("agentPortal.refresh")}
            </Button>
          </div>
          <div className={styles.ecuCatalogFilters}>
            <div className={styles.ecuCatalogSearch}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={ecuPricingSearch}
                onChange={(event) => setEcuPricingSearch(event.target.value)}
                placeholder={t("agentPortal.programmerAgent.searchEcuPlaceholder")}
                aria-label={t("agentPortal.programmerAgent.searchEcu")}
              />
              {ecuPricingSearch && <button type="button" onClick={() => setEcuPricingSearch("")} aria-label={t("agentPortal.programmerAgent.clearSearch")}><X size={15} /></button>}
            </div>
            <span className={styles.ecuCatalogResultCount}>{filteredEcuPricing.length} / {ecuPricing.length}</span>
          </div>
          {ecuPricingError && <div className={styles.error} role="alert">{ecuPricingError}</div>}
          {ecuPricingLoading ? <PrpServiceLoader ariaLabel={t("agentPortal.loading")} /> : filteredEcuPricing.length ? (
            <div className={styles.cardList}>
              {filteredEcuPricing.map((item) => {
                const agentPriceKey = `${item.programmerUserId}:${item.vehicleEcuServiceId}`;
                const configuredAgentPrice = ecuAgentPrices[agentPriceKey];
                const agentPriceDraft = ecuAgentPriceDrafts[agentPriceKey] ?? (configuredAgentPrice?.sellingPrice == null ? "" : String(configuredAgentPrice.sellingPrice));
                const isProgrammerPriceRevealed = revealedProgrammerPriceKeys.has(agentPriceKey);
                return (
                  <article className={`${styles.dataCard} ${styles.ecuOrderCard}`} key={item.id}>
                    <div className={styles.cardTitle}>
                      <strong>{item.ecuManufacturer} {item.ecuModel}</strong>
                    </div>
                    <dl className={styles.contractTerms}>
                      <div><dt>{t("agentPortal.ecuVehicle")}</dt><dd>{item.vehicleName || "—"}</dd></div>
                      <div><dt>{t("agentPortal.ecuService")}</dt><dd>{item.serviceName}</dd></div>
                      <div><dt>{t("agentPortal.ecuHardware", { defaultValue: "Hardware" })}</dt><dd>{item.hardwareNumber || "—"}</dd></div>
                      <div><dt>{t("agentPortal.programmer")}</dt><dd>{item.programmerUsername}</dd></div>
                       <div><dt>{t("programmerServiceOrders.programmerPrice", { defaultValue: "Programmer price" })}</dt><dd className={styles.privatePriceValue}>
                         <span>{isProgrammerPriceRevealed ? formatAmd(item.programmerPrice) : "••••••"}</span>
                         <button type="button" onClick={() => setRevealedProgrammerPriceKeys((current) => { const next = new Set(current); if (next.has(agentPriceKey)) next.delete(agentPriceKey); else next.add(agentPriceKey); return next; })} aria-label={isProgrammerPriceRevealed ? t("agentPortal.programmerAgent.hideProgrammerPrice") : t("agentPortal.programmerAgent.showProgrammerPrice")} title={isProgrammerPriceRevealed ? t("agentPortal.programmerAgent.hideProgrammerPrice") : t("agentPortal.programmerAgent.showProgrammerPrice")}>
                           {isProgrammerPriceRevealed ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                         </button>
                       </dd></div>
                    </dl>
                     <div className={styles.agentSellingPriceSummary}>
                       <div><span>{t("agentPortal.programmerAgent.mySellingPrice")}</span><strong>{configuredAgentPrice?.sellingPrice == null ? t("agentPortal.programmerAgent.notConfigured") : formatAmd(configuredAgentPrice.sellingPrice)}</strong></div>
                       <button type="button" className={styles.agentSellingPriceEditButton} onClick={() => setEditingEcuAgentPriceKey((current) => current === agentPriceKey ? null : agentPriceKey)} aria-label={t("agentPortal.programmerAgent.editSellingPrice")} title={t("agentPortal.programmerAgent.editSellingPrice")}>
                         <Pencil size={15} aria-hidden="true" />
                       </button>
                     </div>
                     {editingEcuAgentPriceKey === agentPriceKey && <div className={styles.agentSellingPriceEditor}>
                       <label htmlFor={`agent-selling-price-${item.id}`}>{t("agentPortal.programmerAgent.setSellingPrice")}</label>
                       <div>
                         <input id={`agent-selling-price-${item.id}`} type="number" min="0" step="0.01" value={agentPriceDraft} onChange={(event) => setEcuAgentPriceDrafts((current) => ({ ...current, [agentPriceKey]: event.target.value }))} placeholder={t("agentPortal.programmerAgent.sellingPricePlaceholder")} />
                         <Button variant="secondary" size="small" onClick={() => void saveEcuAgentPrice(item)} disabled={savingEcuAgentPriceKey === agentPriceKey}>
                           {savingEcuAgentPriceKey === agentPriceKey ? t("agentPortal.loading") : t("agentPortal.programmerAgent.saveSellingPrice")}
                         </Button>
                       </div>
                     </div>}
                    {item.rejectionReason && <p>{item.rejectionReason}</p>}
                    {item.status === 1 && item.isActive && (
                       <div className={styles.ecuOrderCreationControls}>
                         <TextField
                           label={t("programmerServiceOrders.vinCode", { defaultValue: "VIN code" })}
                           value={ecuOrderVinDrafts[item.id] ?? ""}
                           onChange={(event) => setEcuOrderVinDrafts((current) => ({ ...current, [item.id]: event.target.value.toUpperCase() }))}
                           placeholder={t("programmerServiceOrders.vinPlaceholder", { defaultValue: "Enter VIN code" })}
                         />
                         <Button
                           variant="primary"
                           size="small"
                           onClick={() => void createEcuOrder(item)}
                           disabled={creatingEcuOrderId !== null}
                         >
                           {creatingEcuOrderId === item.id ? t("agentPortal.loading") : configuredAgentPrice?.sellingPrice == null ? t("agentPortal.programmerAgent.setPriceFirst") : t("programmerServiceOrders.createOrder", { defaultValue: "Create order" })}
                         </Button>
                       </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : !ecuPricingError && <EmptyState text={ecuPricing.length ? t("agentPortal.programmerAgent.noEcuFilterResults") : t("agentPortal.noEcuProgrammingRequests")} />}
        </section>
      )}

      {isProgrammerAgent && section === "ecuPrices" && (
        <section className={`${styles.section} ${styles.publicEcuPricesSection}`}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>{t("agentPortal.programmerAgent.ecuWorkspace")}</span>
              <h2>{t("agentPortal.programmerAgent.myServicesTitle")}</h2>
              <p className={styles.sectionDescription}>{t("agentPortal.programmerAgent.myServicesDescription")}</p>
            </div>
            <span className={styles.publicEcuPricesCount}>{filteredMyEcuPricedServices.length} / {myEcuPricedServices.length}</span>
          </div>
          <div className={styles.ecuCatalogFilters}>
            <div className={styles.ecuCatalogSearch}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={publicEcuPricesSearch}
                onChange={(event) => setPublicEcuPricesSearch(event.target.value)}
                placeholder={t("agentPortal.programmerAgent.searchEcuPlaceholder")}
                aria-label={t("agentPortal.programmerAgent.searchEcu")}
              />
              {publicEcuPricesSearch && <button type="button" onClick={() => setPublicEcuPricesSearch("")} aria-label={t("agentPortal.programmerAgent.clearSearch")}><X size={15} /></button>}
            </div>
          </div>
          {filteredMyEcuPricedServices.length ? <div className={styles.publicEcuPricesGrid}>{filteredMyEcuPricedServices.map((item) => {
            const price = ecuAgentPrices[`${item.programmerUserId}:${item.vehicleEcuServiceId}`]?.sellingPrice ?? 0;
            return <article className={styles.publicEcuPriceCard} key={item.id}>
              <div className={styles.publicEcuPriceIcon}><Cpu size={18} aria-hidden="true" /></div>
              <div className={styles.publicEcuPriceBody}>
                <span>{item.vehicleName || "—"}</span>
                <strong>{item.ecuManufacturer} {item.ecuModel}</strong>
                <small>{item.serviceName}</small>
              </div>
              <strong className={styles.publicEcuPriceValue}>{formatAmd(price)}</strong>
            </article>;
          })}</div> : <EmptyState text={myEcuPricedServices.length ? t("agentPortal.programmerAgent.noEcuFilterResults") : t("agentPortal.programmerAgent.noConfiguredServices")} />}
        </section>
      )}

      {isProgrammerAgent && section === "ecuOrders" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.programmerAgent.ecuWorkspace")}</span><h2>{t("programmerServiceOrders.menu.orders", { defaultValue: "My ECU orders" })}</h2></div></div>
          <ProgrammerServiceOrders mode="agent" view="orders" pricingCatalog={ecuPricing} initialOrderId={ecuNotificationOrderId} notificationRefreshKey={ecuOrderRefreshKey} />
        </section>
      )}

      {isProgrammerAgent && section === "ecuPayments" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.programmerAgent.ecuWorkspace")}</span><h2>{t("programmerServiceOrders.menu.payments", { defaultValue: "Payments to Programmer" })}</h2></div></div>
          <ProgrammerServiceOrders mode="agent" view="payments" initialPaymentId={ecuNotificationPaymentId} notificationRefreshKey={ecuOrderRefreshKey} />
        </section>
      )}

      {isProgrammerAgent && section === "ecuEarnings" && (
        <section className={`${styles.section} ${styles.earningsSection}`}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>{t("agentPortal.programmerAgent.ecuWorkspace")}</span>
              <h2>{t("agentPortal.programmerAgent.earningsTitle")}</h2>
              <p className={styles.sectionDescription}>{t("agentPortal.programmerAgent.earningsDescription")}</p>
            </div>
            <Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)} disabled={ecuEarningsLoading}>
              <RefreshCw size={15} aria-hidden="true" /> {ecuEarningsLoading ? t("agentPortal.loading") : t("agentPortal.refresh")}
            </Button>
          </div>
          {ecuEarningsError && <div className={styles.error} role="alert">{ecuEarningsError}</div>}
          {ecuEarningsLoading ? <PrpServiceLoader ariaLabel={t("agentPortal.loading")} /> : (
            <>
              <div className={styles.earningsHero}>
                <div className={styles.earningsHeroIcon}><TrendingUp size={25} aria-hidden="true" /></div>
                <div><span>{t("agentPortal.programmerAgent.completedEarnings")}</span><strong>{formatAmd(ecuEarnings?.grossEarnings ?? 0)}</strong><small>{t("agentPortal.programmerAgent.completedEarningsHint")}</small></div>
              </div>
              <div className={styles.earningsKpiGrid}>
                <article><span>{t("agentPortal.programmerAgent.completedOrders")}</span><strong>{completedEcuOrders.length}</strong></article>
                <article><span>{t("agentPortal.programmerAgent.received")}</span><strong>{formatAmd(ecuReceived)}</strong></article>
                <article><span>{t("agentPortal.programmerAgent.outstanding")}</span><strong>{formatAmd(ecuOutstanding)}</strong></article>
                <article><span>{t("agentPortal.programmerAgent.inProgress")}</span><strong>{pendingEcuOrders.length}</strong></article>
              </div>
              <div className={styles.earningsOrdersPanel}>
                <div className={styles.earningsOrdersHeader}><h3>{t("agentPortal.programmerAgent.completedOrderList")}</h3><span>{completedEcuOrders.length}</span></div>
                {completedEcuOrders.length ? <div className={styles.earningsOrderList}>{completedEcuOrders.slice(0, 12).map((order) => {
                  const profit = (order.sellingPriceSnapshot ?? 0) - (order.programmerPriceSnapshot ?? 0);
                  return <article key={order.id}>
                    <div><strong>{order.vehicleName || order.ecuName || t("agentPortal.ecuProgramming")}</strong><span>{order.serviceName || "—"} · {formatDate(order.completedAt || order.createdAt)}</span></div>
                    <strong className={profit >= 0 ? styles.earningsPositive : styles.earningsNegative}>{formatAmd(profit)}</strong>
                  </article>;
                })}</div> : <EmptyState text={t("agentPortal.programmerAgent.noCompletedOrders")} />}
              </div>
            </>
          )}
        </section>
      )}

      {section === "profile" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.agentDetails")}</span><h2>{t("agentPortal.profile")}</h2></div></div>
          {profileError && <div className={styles.error} role="alert"><span>{profileError}</span><Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)}>{t("agentPortal.retry")}</Button></div>}
          {profileLoading ? <PrpServiceLoader ariaLabel={t("agentPortal.loading")} /> : profile ? (
            <>
              <div className={styles.profileCard}>
                <dl>
                  <div><dt>{t("agentPortal.name")}</dt><dd>{getFullName(profile) || "—"}</dd></div>
                  <div><dt>{t("agentPortal.agentCode")}</dt><dd>{profile.code}</dd></div>
                  <div><dt>{t("agentPortal.phone")}</dt><dd>{profile.phone || profile.customer?.phone || "—"}</dd></div>
                  <div><dt>{t("agentPortal.email")}</dt><dd>{profile.email || profile.customer?.email || "—"}</dd></div>
                  <div><dt>{t("agentPortal.address")}</dt><dd>{profile.address || "—"}</dd></div>
                  <div><dt>{t("agentPortal.registrationDate")}</dt><dd>{formatDate(profile.registrationDate)}</dd></div>
                  <div><dt>{t("agentPortal.status")}</dt><dd>{getStatusText(profile.status, t)}</dd></div>
                  <div><dt>{t("agentPortal.agentType")}</dt><dd>{profile.agentType?.name || "—"}</dd></div>
                </dl>
              </div>
              {!isProgrammerAgent && <CallingHistory />}
              <h3 className={styles.subheading}>{t("agentPortal.typeHistory")}</h3>
              {typeHistory.length ? <div className={styles.cardList}>{typeHistory.map((item) => <article className={styles.dataCard} key={item.id}><strong>{item.newType?.name || "—"}</strong><span>{formatDate(item.changedAt)}</span></article>)}</div> : <EmptyState text={t("agentPortal.noHistory")} />}
            </>
          ) : null}
        </section>
      )}

      {section === "contracts" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.finances")}</span><h2>{t("agentPortal.contracts")}</h2></div></div>
          {contracts?.results.length ? (
            <div className={styles.cardList}>{contracts.results.map((contract) => <article className={styles.dataCard} key={contract.id}>
              <div className={styles.cardTitle}><strong>{contract.contractNumber}</strong><span className={`${styles.statusBadge} ${getStatusToneClass(contract.status)}`}>{getRecordStatus(contract.status, t)}</span></div>
              <dl className={styles.contractTerms}>
                <div>
                  <dt>{t("agentPortal.productCreditEnabled")}</dt>
                  <dd>{contract.allowsProductAdvance === true ? t("common.yes") : t("common.no")}</dd>
                </div>
                <div>
                  <dt>{t("agentPortal.contractSigningDate")}</dt>
                  <dd>{formatDate(contract.contractDate)}</dd>
                </div>
                {contract.allowsProductAdvance === true && (
                  <>
                    <div>
                      <dt>{t("agentPortal.productCreditDiscount")}</dt>
                      <dd>{contract.productCreditDiscountPercent != null && Number.isFinite(contract.productCreditDiscountPercent)
                        ? `${formatNumber(contract.productCreditDiscountPercent)}%`
                        : t("common.notSpecified")}</dd>
                    </div>
                    <div>
                      <dt>{t("agentPortal.productCreditLimit")}</dt>
                      <dd>{contract.productCreditLimitAmd != null && Number.isFinite(contract.productCreditLimitAmd) && contract.productCreditLimitAmd > 0
                        ? formatAmd(contract.productCreditLimitAmd)
                        : t("common.notSpecified")}</dd>
                    </div>
                    <div>
                      <dt>{t("agentPortal.productCreditDeadline")}</dt>
                      <dd>{contract.productCreditDeadline ? formatDate(contract.productCreditDeadline) : t("common.notSpecified")}</dd>
                    </div>
                  </>
                )}
              </dl>
              <div className={styles.cardMetrics}><span>{t("agentPortal.totalAdvanced")}: {formatAmd(contract.totalAdvancedAmount)}</span><span>{t("agentPortal.totalRepaid")}: {formatAmd(contract.totalRepaidAmount)}</span><strong>{t("agentPortal.balance")}: {formatAmd(contract.outstandingAmount)}</strong></div>
            </article>)}</div>
          ) : !sectionLoading && !sectionError && <EmptyState text={t("agentPortal.noContracts")} />}
          <Pager page={contracts} onChange={setContractsPage} disabled={sectionLoading} />
        </section>
      )}

      {section === "advances" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.finances")}</span><h2>{t("agentPortal.advances")}</h2></div></div>
          {advances?.results.length ? (
            <div className={styles.cardList}>{advances.results.map((advance) => <article className={styles.dataCard} key={advance.id}>
              <div className={styles.cardTitle}><strong>{advance.advanceNumber}</strong><span className={`${styles.statusBadge} ${getStatusToneClass(advance.status)}`}>{getRecordStatus(advance.status, t)}</span></div>
              <p>{formatDate(advance.advanceDate)} · {advance.agent?.code || ""}</p>
              <div className={styles.cardMetrics}><strong>{formatAmd(advance.advancedAmount)}</strong>{advance.repaymentDeadline && <span>{t("agentPortal.dueDate")}: {formatDate(advance.repaymentDeadline)}</span>}</div>
            </article>)}</div>
          ) : !sectionLoading && !sectionError && <EmptyState text={t("agentPortal.noAdvances")} />}
          <Pager page={advances} onChange={setAdvancesPage} disabled={sectionLoading} />
        </section>
      )}

      {section === "deliveries" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.finances")}</span><h2>{t("agentPortal.deliveries")}</h2></div></div>
          <div className={styles.deliveryFilters}>
            <AgentPortalDropdown
              label={t("agentPortal.filterStatus")}
              value={deliveryStatus}
              options={[
                { value: "", label: t("agentPortal.allStatuses") },
                ...(["Draft", "Valuated", "Confirmed", "Cancelled"] as const).map((status) => ({
                  value: status,
                  label: t(`agentPortal.recordStatuses.${status}`),
                })),
              ]}
              onChange={(value) => { setDeliveryStatus(value); setDeliveriesPage(1); }}
            />
            <label>{t("agentPortal.dateFrom")}<input type="date" value={deliveryDateFrom} onChange={(event) => { setDeliveryDateFrom(event.target.value); setDeliveriesPage(1); }} /></label>
            <label>{t("agentPortal.dateTo")}<input type="date" value={deliveryDateTo} onChange={(event) => { setDeliveryDateTo(event.target.value); setDeliveriesPage(1); }} /></label>
          </div>
          {deliveries?.results.length ? (
            <div className={styles.cardList}>{deliveries.results.map((delivery) => <article className={styles.dataCard} key={delivery.id}>
              <div className={styles.cardTitle}><strong>{delivery.deliveryNumber}</strong><span className={`${styles.statusBadge} ${getStatusToneClass(delivery.status, RECORD_STATUS_BY_VALUE)}`}>{getRecordStatus(delivery.status, t)}</span></div>
              <p>{formatDate(delivery.deliveryDate)} · {delivery.netWeightKg} kg</p>
              <div className={styles.cardMetrics}><strong>{formatAmd(delivery.totalValueAmd)}</strong><span>{delivery.contract?.contractNumber || ""}</span></div>
              <button
                type="button"
                className={styles.deliveryDetailsToggle}
                onClick={() => void toggleDeliveryDetails(delivery.id)}
                aria-expanded={expandedDeliveryId === delivery.id}
              >
                {expandedDeliveryId === delivery.id ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
                {t("agentPortal.deliveryDetails")}
              </button>
              {expandedDeliveryId === delivery.id && (
                <div className={styles.deliveryDetails}>
                  {loadingDeliveryId === delivery.id ? (
                    <PrpServiceLoader ariaLabel={t("agentPortal.loading")} />
                  ) : deliveryDetailErrors[delivery.id] ? (
                    <div className={styles.error} role="alert">
                      <span>{deliveryDetailErrors[delivery.id]}</span>
                      <Button variant="secondary" size="small" onClick={() => void loadDeliveryDetails(delivery.id)}>
                        {t("agentPortal.retry")}
                      </Button>
                    </div>
                  ) : deliveryDetails[delivery.id] ? (
                    <>
                      <strong>{t("agentPortal.metalDetails")}</strong>
                      <div className={styles.metalDetailsGrid}>
                        {([
                          { key: "pt", weight: deliveryDetails[delivery.id].ptGrams, value: deliveryDetails[delivery.id].ptValueUsd, price: deliveryDetails[delivery.id].priceSnapshot?.ptPriceUsdPerGram },
                          { key: "pd", weight: deliveryDetails[delivery.id].pdGrams, value: deliveryDetails[delivery.id].pdValueUsd, price: deliveryDetails[delivery.id].priceSnapshot?.pdPriceUsdPerGram },
                          { key: "rh", weight: deliveryDetails[delivery.id].rhGrams, value: deliveryDetails[delivery.id].rhValueUsd, price: deliveryDetails[delivery.id].priceSnapshot?.rhPriceUsdPerGram },
                        ] as const).map((metal) => (
                          <div className={styles.metalDetailsCard} key={metal.key}>
                            <strong>{t(`agentPortal.metals.${metal.key}`)}</strong>
                            <span>{t("agentPortal.metalWeight")}: {formatNumber(metal.weight)} g</span>
                            <span>{t("agentPortal.metalValue")}: {formatNumber(metal.value)} USD</span>
                            <span>{t("agentPortal.metalPrice")}: {formatNumber(metal.price)} USD/g</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>
              )}
            </article>)}</div>
          ) : !sectionLoading && !sectionError && <EmptyState text={t("agentPortal.noDeliveries")} />}
          <Pager page={deliveries} onChange={setDeliveriesPage} disabled={sectionLoading} />
        </section>
      )}

      {section === "debt" && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>{t("agentPortal.productDebt")}</span><h2>{t("agentPortal.debtOverview")}</h2></div></div>
          <div className={styles.debtContractDropdown}>
            <AgentPortalDropdown
              label={t("agentPortal.contract")}
              value={debtContract}
              options={[
                { value: "", label: t("agentPortal.selectProductContract") },
                ...productCreditContracts.map((contract) => ({
                  value: contract.id,
                  label: contract.contractNumber,
                })),
              ]}
              onChange={(value) => { setDebtContract(value); setSalesPage(1); }}
            />
          </div>
          {!sectionLoading && productCreditContracts.length === 0 && <EmptyState text={t("agentPortal.noContracts")} />}
          {!sectionLoading && productCreditContracts.length > 0 && !debtContract && (
            <p className={styles.notice}>{t("agentPortal.selectContractPrompt")}</p>
          )}
          {productDebt && (
            <div className={`${styles.metrics} ${styles.debtMetrics}`}>
              <article><span>{t("agentPortal.contractNumber")}</span><strong>{productCreditContracts.find((contract) => contract.id === debtContract)?.contractNumber ?? "—"}</strong></article>
              <article><span>{t("agentPortal.totalAdvanced")}</span><strong>{formatAmd(productDebt.totalAdvancedAmountAmd)}</strong></article>
              <article><span>{t("agentPortal.totalRepaid")}</span><strong>{formatAmd(productDebt.totalPaidAmountAmd)}</strong></article>
              <article><span>{t("agentPortal.productDebtBalance")}</span><strong>{formatAmd(productDebt.outstandingAmountAmd)}</strong></article>
            </div>
          )}
          {debtContract && <div className={styles.debtLists}>
            <section className={styles.debtListPanel}>
              <div className={styles.debtPanelHeading}>
                <span className={styles.debtPanelIcon}><ShoppingCart size={18} aria-hidden="true" /></span>
                <h3>{t("agentPortal.creditPurchases")}</h3>
                <span className={styles.debtPanelCount}>{selectedCreditSales.length}</span>
              </div>
              <div className={styles.debtPanelContent}>
                {selectedCreditSales.length ? (
                  <div className={styles.cardList}>{selectedCreditSales.map((sale) => <article className={styles.dataCard} key={sale.saleId}>
                    <div className={styles.cardTitle}><strong>#{sale.saleId}</strong><span className={`${styles.statusBadge} ${getStatusToneClass(sale.status)}`}>{sale.status}</span></div>
                    <p>{formatDate(sale.saleDate)}</p>
                    <p>{t("agentPortal.contractNumber")}: {productCreditContracts.find((contract) => contract.id === sale.contractId)?.contractNumber ?? sale.contractId}</p>
                    <div className={styles.cardMetrics}><span>{t("agentPortal.total")}: {formatAmd(sale.totalAmount)}</span><span>{t("agentPortal.paid")}: {formatAmd(sale.paidAmount)}</span><strong>{t("agentPortal.balance")}: {formatAmd(sale.outstandingAmount)}</strong></div>
                    {sale.items.map((item, index) => <small key={`${item.productId}-${index}`}>{item.productCode || item.productSku || `#${item.productId}`} · {item.quantity}</small>)}
                  </article>)}</div>
                ) : !sectionLoading && <EmptyState text={t("agentPortal.noSales")} />}
                <Pager page={creditSales} onChange={setSalesPage} disabled={sectionLoading} />
              </div>
            </section>
            <section className={styles.debtListPanel}>
              <div className={styles.debtPanelHeading}>
                <span className={styles.debtPanelIcon}><CreditCard size={18} aria-hidden="true" /></span>
                <h3>{t("agentPortal.debtPayments")}</h3>
                <span className={styles.debtPanelCount}>{selectedDebtPayments.length}</span>
              </div>
              <div className={styles.debtPanelContent}>
                {selectedDebtPayments.length ? (
                  <div className={styles.cardList}>{selectedDebtPayments.map((payment) => <article className={styles.dataCard} key={payment.id}>
                    <div className={styles.cardTitle}><strong>{formatAmd(payment.amountAmd)}</strong><span>{formatDate(payment.paymentDate)}</span></div>
                    <p>{t("agentPortal.contractNumber")}: {productCreditContracts.find((contract) => contract.id === payment.agentContractId)?.contractNumber ?? payment.agentContractId}</p>
                  </article>)}</div>
                ) : !sectionLoading && <EmptyState text={t("agentPortal.noPayments")} />}
                <p className={styles.notice}>{t("agentPortal.noPaymentAction")}</p>
              </div>
            </section>
          </div>}
        </section>
      )}

      {section === "orders" && (
        <section className={styles.section}>
          <div className={`${styles.sectionHeading} ${styles.orderSectionHeading}`}>
            <div>
              <span className={styles.eyebrow}>{t("agentPortal.orders")}</span>
              <h2 className={styles.orderSectionTitle}>
                {productDetailRoute ? null : <FilePlus2 size={21} aria-hidden="true" />}
                {productDetailRoute
                  ? t("agentPortal.productDetails")
                  : t("agentPortal.createOrder")}
              </h2>
            </div>
            {productDetailRoute ? (
              <button
                type="button"
                className={styles.productDetailsBackButton}
                onClick={() => navigate("/agent-portal")}
              >
                <ChevronLeft size={17} aria-hidden="true" />
                {t("agentPortal.backToCatalog")}
              </button>
            ) : (
              <details className={styles.orderInfo}>
                <summary aria-label={t("agentPortal.orderInfo")} title={t("agentPortal.orderInfo")}>
                  <Info size={18} aria-hidden="true" />
                </summary>
                <div className={styles.orderInfoPopover} role="note">
                  <p>{t("agentPortal.pricePreviewNotice")}</p>
                  {shopProductCreditContracts.map((contract) => (
                    <p key={contract.id}>
                      {t("agentPortal.contractPreviewTerms", {
                        contract: contract.contractNumber,
                        percent: contract.productCreditDiscountPercent ?? 0,
                        limit: formatAmd(contract.productCreditLimitAmd),
                      })}
                    </p>
                  ))}
                </div>
              </details>
            )}
          </div>
          {orderSuccess && <div className={styles.success} role="status">{orderSuccess}</div>}
          {shopError && <div className={styles.error} role="alert">
            <span>{shopError}</span>
            <Button variant="secondary" size="small" onClick={() => { setShopsLoaded(false); setRetry((current) => current + 1); }}>{t("agentPortal.retry")}</Button>
          </div>}
          {catalogError && <div className={styles.error} role="alert">
            <span>{catalogError}</span>
            <Button variant="secondary" size="small" onClick={() => { setCatalogLoaded(false); setCatalogShopId(null); setRetry((current) => current + 1); }}>{t("agentPortal.retry")}</Button>
          </div>}
          {shopProductCreditContractsError && <div className={styles.error} role="alert">
            <span>{shopProductCreditContractsError}</span>
            <Button variant="secondary" size="small" onClick={() => setRetry((current) => current + 1)}>{t("agentPortal.retry")}</Button>
          </div>}
          {shopProductCreditContractsLoading && <p className={styles.notice} role="status">{t("agentPortal.productCreditContractsLoading")}</p>}
          {!shopProductCreditContractsLoading && !shopProductCreditContractsError && selectedShopId && shopProductCreditBlockReason && (
            <p className={styles.notice} role="status">{t(`agentPortal.productCreditBlockReasons.${shopProductCreditBlockReason}`)}</p>
          )}
          <div className={styles.orderBuilder}>
            {productDetailRoute ? (
              <div className={styles.productDetailsPage}>
                {shopLoading || catalogLoading || !shopsLoaded || !catalogLoaded || !productDirectoryLoaded ? (
                  <PrpServiceLoader ariaLabel={t("agentPortal.loading")} />
                ) : productDetailsItem?.product ? (() => {
                  const detailProduct = productDetailsItem.product;
                  const available = Math.max(0, productDetailsItem.quantity);
                  const quantity = selectedItems[detailsProductId] ?? 0;
                  const productFacts = [
                    { label: t("agentPortal.productBrand"), value: detailProduct.brandName },
                    { label: t("agentPortal.productCategory"), value: detailProduct.categoryName },
                    { label: t("agentPortal.productSku"), value: detailProduct.sku },
                    { label: t("agentPortal.productBoxSize"), value: detailProduct.boxSizeName },
                    { label: t("agentPortal.productUnitType"), value: detailProduct.unitTypeName },
                  ].filter((fact) => fact.value);
                  return (
                    <>
                      <div className={styles.productDetailHero}>
                        <ProductImage
                          productId={detailsProductId}
                          imageUrl={detailProduct.imageUrl}
                          alt={t("productImages.alt", { product: detailProduct.code })}
                          className={styles.productDetailImage}
                        />
                        <div className={styles.productDetailInfo}>
                          <h3>{detailProduct.code}</h3>
                          <div className={styles.productDetailPrice}>
                            <small>{t("agentPortal.salePrice")}</small>
                            <strong>
                              {formatAmdPrice(Math.round(productDetailsItem.salePrice * 100))}
                              {detailProduct.unitTypeName ? ` / ${detailProduct.unitTypeName}` : ""}
                            </strong>
                          </div>
                          <span className={`${styles.stockBadge} ${available > 0 ? styles.inStockBadge : styles.outOfStockBadge}`}>
                            {available > 0
                              ? t("agentPortal.inStock", { count: available })
                              : t("agentPortal.outOfStock")}
                          </span>
                          {quantity ? (
                            <div className={styles.productDetailQuantity}>
                              <button
                                type="button"
                                aria-label={t("agentPortal.decreaseQuantity")}
                                onClick={() => setSelectedItems((items) =>
                                  quantity <= 1
                                    ? Object.fromEntries(Object.entries(items).filter(([id]) => Number(id) !== detailsProductId))
                                    : { ...items, [detailsProductId]: quantity - 1 },
                                )}
                              >
                                <Minus size={16} aria-hidden="true" />
                              </button>
                              <strong>{quantity}</strong>
                              <button
                                type="button"
                                aria-label={t("agentPortal.increaseQuantity")}
                                disabled={quantity >= available}
                                onClick={() => setSelectedItems((items) => ({
                                  ...items,
                                  [detailsProductId]: Math.min(quantity + 1, available),
                                }))}
                              >
                                <Plus size={16} aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <Button
                              variant="primary"
                              size="medium"
                              className={styles.productDetailAddButton}
                              disabled={selectedCount >= 50 || available < 1}
                              onClick={(event) => addProductToCart(detailsProductId, event.currentTarget)}
                            >
                              <Plus size={18} aria-hidden="true" />
                              {t("agentPortal.add")}
                            </Button>
                          )}
                        </div>
                      </div>
                      {productFacts.length > 0 && (
                        <dl className={styles.productDetailFacts}>
                          {productFacts.map((fact) => (
                            <div key={fact.label}>
                              <dt>{fact.label}</dt>
                              <dd>{fact.value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {shopProductCreditContracts.map((contract) => (
                        <div className={styles.productDetailCreditPrice} key={contract.id}>
                          <span>{t("agentPortal.agentPriceEstimate", {
                            percent: contract.productCreditDiscountPercent ?? 0,
                            contract: contract.contractNumber,
                          })}</span>
                          <strong>
                            {formatAmdPrice(getDiscountedPriceInCents(
                              productDetailsItem.salePrice,
                              contract.productCreditDiscountPercent ?? 0,
                            ))}
                            {detailProduct.unitTypeName ? ` / ${detailProduct.unitTypeName}` : ""}
                          </strong>
                        </div>
                      ))}
                    </>
                  );
                })() : (
                  <EmptyState text={t("agentPortal.productDetailsUnavailable")} />
                )}
              </div>
            ) : <>
            <div className={styles.orderToolbar}>
              <AgentPortalDropdown
                label={t("agentPortal.selectShop")}
                value={selectedShopId?.toString() ?? ""}
                options={shops.map((shop) => ({ value: shop.id.toString(), label: shop.code }))}
                onChange={(value) => {
                  const nextShopId = Number(value);
                  setSelectedShopId(nextShopId);
                  setProducts([]);
                  setSelectedItems({});
                  setSelectedCategoryId(null);
                  setExpandedCategoryIds(null);
                  setSelectedBrands([]);
                  setMinimumPrice("");
                  setMaximumPrice("");
                  setOrderStep("catalog");
                  setProductSearch("");
                  setCatalogLoaded(false);
                  setCatalogShopId(null);
                  setCatalogError("");
                }}
                className={styles.shopSelect}
                leadingIcon={<Store size={16} className={styles.shopSelectIcon} aria-hidden="true" />}
                showLabel={false}
                disabled={shopLoading || !shops.length}
              />
              <button
                type="button"
                ref={cartButtonRef}
                className={styles.cartButton}
                aria-current={orderStep === "cart" ? "step" : undefined}
                onClick={() => setOrderStep("cart")}
                disabled={!selectedCount}
              >
                <span key={cartAnimationKey} className={cartAnimationKey ? styles.cartIconPulse : ""}>
                  <ShoppingCart size={18} aria-hidden="true" />
                </span>
                <span>{t("agentPortal.cart")}</span>
                <strong key={`cart-count-${cartAnimationKey}`} className={cartAnimationKey ? styles.cartCountPulse : ""}>{selectedQuantity}</strong>
              </button>
            </div>

            {shopLoading ? <PrpServiceLoader ariaLabel={t("agentPortal.shopLoading")} /> : null}
            {!shopLoading && !shops.length && !shopError && <EmptyState text={t("agentPortal.noLinkedShops")} />}

            {orderStep === "catalog" && selectedShop && (
              <>
                <div className={styles.catalogHeading}>
                  <div className={styles.catalogControls}>
                    <div className={styles.catalogSearchPanel}>
                      <Search size={19} className={styles.catalogSearchIcon} aria-hidden="true" />
                      <TextField
                        ref={productSearchInputRef}
                        id="agent-product-search-input"
                        type="search"
                        aria-label={t("agentPortal.searchProducts")}
                        placeholder={t("agentPortal.searchProducts")}
                        value={productSearch}
                        className={styles.catalogSearchField}
                        containerClassName={styles.catalogSearchInputWrap}
                        inputClassName={styles.catalogSearchInput}
                        onChange={(event) => setProductSearch(event.target.value)}
                      />
                      {productSearch && (
                        <button
                          type="button"
                          className={styles.clearProductSearch}
                          aria-label={t("agentPortal.clearSearch")}
                          onClick={() => {
                            setProductSearch("");
                            productSearchInputRef.current?.focus();
                          }}
                        >
                          <X size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div className={styles.catalogActions} ref={catalogActionsRef}>
                      <button
                        type="button"
                        ref={filterButtonRef}
                        className={styles.catalogFilterButton}
                        aria-label={t("agentPortal.filters")}
                        aria-expanded={isCatalogFilterOpen}
                        aria-controls="agent-catalog-filter-sheet"
                        onClick={() => {
                          setIsCatalogSortOpen(false);
                          setIsCatalogFilterOpen(true);
                        }}
                      >
                        <SlidersHorizontal size={18} aria-hidden="true" />
                        <span>{t("agentPortal.filters")}</span>
                        {activeCatalogFilterCount > 0 && (
                          <span className={styles.filterCount}>{activeCatalogFilterCount}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        ref={sortTriggerRef}
                        className={styles.sortControl}
                        aria-label={`${t("agentPortal.sortBy")}: ${selectedSortLabel}`}
                        aria-expanded={isCatalogSortOpen}
                        aria-controls="agent-catalog-sort-options"
                        onClick={() => setIsCatalogSortOpen((open) => !open)}
                      >
                        <ArrowUpDown size={17} aria-hidden="true" />
                        <span className={styles.sortLabel}>{t("agentPortal.sortBy")}</span>
                        <span className={styles.sortValue} aria-hidden="true">
                          {selectedSortLabel}
                        </span>
                        <span className={styles.sortCompactValue} aria-hidden="true">
                          {catalogSort === "featured"
                            ? t("agentPortal.sortRecommended")
                            : catalogSort === "priceAsc"
                              ? t("agentPortal.sortPriceAscendingCompact")
                              : catalogSort === "priceDesc"
                                ? t("agentPortal.sortPriceDescendingCompact")
                                : t("agentPortal.sortName")}
                        </span>
                        <ChevronDown size={15} aria-hidden="true" />
                      </button>
                      <div
                        id="agent-catalog-sort-options"
                        className={styles.sortMenu}
                        role="group"
                        aria-label={t("agentPortal.sortBy")}
                        hidden={!isCatalogSortOpen}
                      >
                        {catalogSortOptions.map((option) => {
                          const isSelected = catalogSort === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              className={`${styles.sortOption} ${isSelected ? styles.sortOptionSelected : ""}`}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setCatalogSort(option.value);
                                setIsCatalogSortOpen(false);
                                sortTriggerRef.current?.focus();
                              }}
                            >
                              <span>{option.label}</span>
                              {isSelected && <Check size={16} aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  {activeCatalogFilterCount > 0 && (
                    <div className={styles.selectedFilters} aria-label={t("agentPortal.activeFilters")}>
                      {selectedCategoryId !== null && (
                        <button
                          type="button"
                          className={styles.selectedFilterChip}
                          aria-label={t("agentPortal.removeFilter", { filter: productCategories.find((category) => category.id === selectedCategoryId)?.name ?? t("agentPortal.categoryFilter") })}
                          onClick={() => setSelectedCategoryId(null)}
                        >
                          <span>{productCategories.find((category) => category.id === selectedCategoryId)?.name ?? t("agentPortal.categoryFilter")}</span>
                          <X size={14} aria-hidden="true" />
                        </button>
                      )}
                      {selectedBrands.map((brand) => (
                        <button
                          key={brand}
                          type="button"
                          className={styles.selectedFilterChip}
                          aria-label={t("agentPortal.removeFilter", { filter: brand })}
                          onClick={() => setSelectedBrands((brands) => brands.filter((value) => value !== brand))}
                        >
                          <span>{brand}</span>
                          <X size={14} aria-hidden="true" />
                        </button>
                      ))}
                      {(minimumPrice || maximumPrice) && (
                        <button
                          type="button"
                          className={styles.selectedFilterChip}
                          aria-label={t("agentPortal.removeFilter", { filter: t("agentPortal.priceFilter") })}
                          onClick={() => {
                            setMinimumPrice("");
                            setMaximumPrice("");
                          }}
                        >
                          <span>{minimumPrice || "0"} – {maximumPrice || "∞"} AMD</span>
                          <X size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                  {categoryTreeLoading && (
                    <span className={styles.categoryTreeLoading} role="status">
                      {t("agentPortal.loadingCategories")}
                    </span>
                  )}
                </div>
                {productDirectoryError && <div className={styles.error} role="alert">
                  <span>{productDirectoryError}</span>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setProductDirectoryLoaded(false);
                      setRetry((current) => current + 1);
                    }}
                  >
                    {t("agentPortal.retry")}
                  </Button>
                </div>}
                {categoryTreeError && <div className={styles.error} role="alert">
                  <span>{categoryTreeError}</span>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => setCategoryTreeLoadedLanguage(null)}
                  >
                    {t("agentPortal.retry")}
                  </Button>
                </div>}
                {catalogLoading ? <PrpServiceLoader ariaLabel={t("agentPortal.loading")} /> : (
                  <>
                  <p className={styles.catalogResultCount}>
                    {t("agentPortal.productResultCount", { count: visibleProducts.length })}
                  </p>
                  <div className={styles.productList}>
                    {visibleProducts.map((item) => {
                      const product = item.product;
                      const productId = item.productId ?? product?.id;
                      if (productId == null || !product) return null;
                      const toneKey = product.categoryId ?? product.brandId ?? 0;
                      const cardTone = PRODUCT_CARD_TONES[Math.abs(toneKey) % PRODUCT_CARD_TONES.length];
                      const quantity = selectedItems[productId] ?? 0;
                      const available = Math.max(0, item.quantity);
                      return <article
                        ref={(node) => {
                          if (node) productCardRefs.current.set(productId, node);
                          else productCardRefs.current.delete(productId);
                        }}
                        className={`${styles.productRow} ${lastAddedProductId === productId ? styles.productJustAdded : ""}`}
                        key={`${productId}-${lastAddedProductId === productId ? addAnimationKey : 0}`}
                        style={{
                          "--product-card-accent": cardTone.accent,
                          "--product-card-surface": cardTone.surface,
                        } as CSSProperties & {
                          "--product-card-accent": string;
                          "--product-card-surface": string;
                        }}
                      >
                        <button
                          type="button"
                          className={styles.productCardLink}
                          aria-label={t(
                            "agentPortal.viewProductDetails",
                            { product: product.name?.trim() || product.code },
                          )}
                          onClick={() => {
                            pendingProductScrollId.current = productId;
                            navigate(`/agent-portal/shops/${selectedShop.id}/products/${productId}`);
                          }}
                        >
                          <ProductImage
                            productId={productId}
                            imageUrl={product.imageUrl}
                            alt={t("productImages.alt", { product: product.name?.trim() || product.code })}
                            className={styles.agentCatalogImage}
                          />
                          <span className={styles.productInfo}>
                            <strong>{product.name?.trim() || product.code}</strong>
                            {product.name?.trim() && (
                              <span className={styles.productCode}>{product.code}</span>
                            )}
                            <span className={styles.productPrimaryFacts}>
                              <span className={styles.priceLine}>
                                <small>{t("agentPortal.catalogPrice")}</small>
                                <b>
                                  {formatAmdPrice(Math.round(item.salePrice * 100))}
                                </b>
                              </span>
                            </span>
                            <span className={`${styles.stockBadge} ${available > 0 ? styles.inStockBadge : styles.outOfStockBadge}`}>
                              {available > 0
                                ? t("agentPortal.inStock", { count: available })
                                : t("agentPortal.outOfStock")}
                            </span>
                          </span>
                        </button>
                        {quantity ? <div className={styles.quantityControl}>
                          <button type="button" aria-label={t("agentPortal.decreaseQuantity")} onClick={() => setSelectedItems((items) => quantity <= 1 ? Object.fromEntries(Object.entries(items).filter(([id]) => Number(id) !== productId)) : { ...items, [productId]: quantity - 1 })}><Minus size={14} aria-hidden="true" /></button>
                          <strong>{quantity}</strong>
                          <button type="button" aria-label={t("agentPortal.increaseQuantity")} disabled={quantity >= available} onClick={() => setSelectedItems((items) => ({ ...items, [productId]: Math.min(quantity + 1, available) }))}><Plus size={14} aria-hidden="true" /></button>
                        </div> : <button
                          type="button"
                          className={styles.addProductButton}
                          aria-label={t("agentPortal.add")}
                          title={t("agentPortal.add")}
                          disabled={selectedCount >= 50 || available < 1}
                          onClick={(event) => addProductToCart(productId, event.currentTarget)}
                        >
                          <Plus size={20} strokeWidth={3.5} aria-hidden="true" />
                        </button>}
                      </article>;
                    })}
                    {!visibleProducts.length && <EmptyState text={products.length ? t("agentPortal.noProductsFound") : t("agentPortal.noProducts")} />}
                  </div>
                  </>
                )}
              </>
            )}

            {orderStep === "cart" && (
              <div className={styles.cartReview}>
                <div className={styles.cartHeading}>
                  <div><h3>{t("agentPortal.cart")}</h3><span>{selectedShop?.code} · {t("agentPortal.checkoutHint")}</span></div>
                  <button type="button" className={styles.continueShoppingButton} onClick={() => setOrderStep("catalog")}>{t("agentPortal.continueShopping")}</button>
                </div>
                {selectedProductSummary.length ? (
                  <>
                    <div className={styles.cartItems}>
                      {selectedProductSummary.map(({ id, item, quantity }) => {
                        const product = item?.product;
                        const productId = Number(id);
                        return <article className={styles.cartItem} key={id}>
                          <ProductImage
                            productId={productId}
                            imageUrl={product?.imageUrl}
                            alt={t("productImages.alt", { product: product?.code ?? id })}
                            className={styles.agentCartImage}
                          />
                          <div className={styles.cartProduct}>
                            <strong>{product?.code || `#${id}`}</strong>
                            <span>{[product?.brandName, product?.categoryName, product?.unitTypeName].filter(Boolean).join(" · ")}</span>
                            {item && <span className={styles.priceLine}>
                              <small>{t("agentPortal.salePrice")}</small>
                              <b>{formatAmdPrice(Math.round(item.salePrice * 100))} × {quantity} = {formatAmdPrice(Math.round(item.salePrice * 100) * quantity)}</b>
                            </span>}
                            {item && contractCartTotals.map(({ contract }) => {
                              const discountedUnitPrice = getDiscountedPriceInCents(item.salePrice, contract.productCreditDiscountPercent ?? 0);
                              return <span className={styles.priceLine} key={contract.id}>
                                <small>{t("agentPortal.agentPriceEstimate", {
                                  percent: contract.productCreditDiscountPercent ?? 0,
                                  contract: contract.contractNumber,
                                })}</small>
                                <b className={styles.discountedPrice}>{formatAmdPrice(discountedUnitPrice)} × {quantity} = {formatAmdPrice(discountedUnitPrice * quantity)}</b>
                              </span>;
                            })}
                          </div>
                          <div className={styles.quantityControl}>
                            <button type="button" aria-label={t("agentPortal.decreaseQuantity")} onClick={() => setSelectedItems((items) => quantity <= 1 ? Object.fromEntries(Object.entries(items).filter(([entryId]) => Number(entryId) !== productId)) : { ...items, [productId]: quantity - 1 })}><Minus size={14} aria-hidden="true" /></button>
                            <strong>{quantity}</strong>
                            <button type="button" aria-label={t("agentPortal.increaseQuantity")} disabled={!item || quantity >= item.quantity} onClick={() => setSelectedItems((items) => ({ ...items, [productId]: Math.min(quantity + 1, item?.quantity ?? quantity) }))}><Plus size={14} aria-hidden="true" /></button>
                          </div>
                          <button type="button" className={styles.removeCartItem} onClick={() => setSelectedItems((items) => Object.fromEntries(Object.entries(items).filter(([entryId]) => Number(entryId) !== productId)))}>{t("agentPortal.remove")}</button>
                        </article>;
                      })}
                    </div>
                    {contractCartTotals.map(({ contract, totalInCents }) => (
                      <div className={styles.cartTotal} key={contract.id}>
                        <span>{t("agentPortal.estimatedTotalForContract", {
                          contract: contract.contractNumber,
                          percent: contract.productCreditDiscountPercent ?? 0,
                        })} · {t("agentPortal.selectedItems", { count: selectedCount })}</span>
                        <strong>{formatAmdPrice(totalInCents)}</strong>
                      </div>
                    ))}
                    <div className={styles.orderFooter}>
                      <Button
                        variant="primary"
                        size="medium"
                        className={styles.submitOrderButton}
                        disabled={isSubmittingOrder || shopProductCreditContractsLoading || !!shopProductCreditContractsError || !shopProductCreditContracts.length || !selectedCount || !selectedShopId}
                        onClick={() => void submitOrder()}
                      >
                        {isSubmittingOrder
                          ? <LoaderCircle size={17} className={styles.submitOrderSpinner} aria-hidden="true" />
                          : <Send size={17} aria-hidden="true" />}
                        {isSubmittingOrder ? t("agentPortal.submitting") : t("agentPortal.submitOrder")}
                      </Button>
                    </div>
                  </>
                ) : <EmptyState text={t("agentPortal.emptyCart")} />}
              </div>
            )}
            </>}
          </div>
          {flyingProduct && createPortal(
            <span
              key={`${flyingProduct.productId}-${addAnimationKey}`}
              className={styles.flyingProduct}
              style={{
                left: flyingProduct.fromX,
                top: flyingProduct.fromY,
                "--fly-x": `${flyingProduct.deltaX}px`,
                "--fly-y": `${flyingProduct.deltaY}px`,
              } as CSSProperties & { "--fly-x": string; "--fly-y": string }}
              aria-hidden="true"
              onAnimationEnd={() => setFlyingProduct(null)}
            >
              +1
            </span>,
            document.body,
          )}
        </section>
      )}

      {section === "myRequests" && (
        <section className={styles.section}>
          <div className={`${styles.sectionHeading} ${styles.requestPageHeading}`}>
            <div><span className={styles.eyebrow}>{t("agentPortal.orders")}</span><h2>{t("agentPortal.myRequests")}</h2></div>
            <div className={styles.requestHeadingActions}>
              <AgentPortalDropdown
                label={t("agentPortal.filterStatus")}
                value={orderFilter}
                options={[
                  { value: "", label: t("agentPortal.allStatuses") },
                  ...(["Pending", "Approved", "Rejected"] as const).map((status) => ({
                    value: status,
                    label: t(`agentPortal.statuses.${status}`),
                  })),
                ]}
                onChange={(value) => { setOrderFilter(value as AgentOrderRequestStatus | ""); setOrdersPage(1); }}
              />
              <Button variant="primary" size="small" onClick={() => navigateToSection("orders")}>
                <ShoppingCart size={15} aria-hidden="true" /> {t("agentPortal.createOrder")}
              </Button>
            </div>
          </div>
          {orderSuccess && <div className={styles.success} role="status">{orderSuccess}</div>}
          {productDirectoryError && <div className={styles.error} role="alert">
            <span>{productDirectoryError}</span>
            <Button variant="secondary" size="small" onClick={() => { setProductDirectoryLoaded(false); setRetry((current) => current + 1); }}>{t("agentPortal.retry")}</Button>
          </div>}
          {orders?.results.length ? (
            <div className={styles.cardList}>{orders.results.map((order) => {
              const status = getRequestStatus(order.status);
              const requestShopId = order.shopId ?? orderDetails[order.id]?.shopId;
              return <article className={styles.dataCard} key={order.id}>
                <div className={`${styles.cardTitle} ${styles.requestCardTitle}`}>
                  <div className={styles.requestIdentity}><strong>{formatDate(order.requestedAt)}</strong><span>#{order.id.slice(0, 8)}</span></div>
                  <span className={`${styles.statusBadge} ${getStatusToneClass(status, REQUEST_STATUS_BY_VALUE)}`}>{t(`agentPortal.statuses.${status}`)}</span>
                </div>
                <div className={styles.requestCardMeta}>
                  <span>{t("agentPortal.itemCount", { count: order.items.length })}</span>
                  {requestShopId != null
                    ? <span>{t("agentPortal.requestedShop")}: {shops.find((shop) => shop.id === requestShopId)?.code ?? `#${requestShopId}`}</span>
                    : <span>{t("agentPortal.shopNotRecorded")}</span>}
                  {status === "Approved" && order.approvedShopId != null && <span>{t("agentPortal.approvedShopId", { id: order.approvedShopId })}</span>}
                  {status === "Approved" && order.posSaleId && <span>{t("agentPortal.saleReference", { id: order.posSaleId })}</span>}
                </div>
                {status === "Rejected" && order.decisionNote && <p className={styles.decisionNote}>{order.decisionNote}</p>}
                <Button
                  variant="secondary"
                  size="small"
                  className={styles.orderDetailsToggle}
                  aria-expanded={expandedOrderId === order.id}
                  aria-controls={`order-details-${order.id}`}
                  onClick={async () => {
                    if (expandedOrderId === order.id) {
                      setExpandedOrderId(null);
                      return;
                    }
                    setExpandedOrderId(order.id);
                    if (orderDetails[order.id]) return;
                    try {
                      const details = await agentPortalService.getOrderRequest(order.id);
                      setOrderDetails((current) => ({ ...current, [order.id]: details }));
                    } catch (error: unknown) {
                      setExpandedOrderId((current) => current === order.id ? null : current);
                      setSectionError(error instanceof Error ? error.message : t("agentPortal.loadError"));
                    }
                  }}
                >
                  {expandedOrderId === order.id
                    ? <ChevronUp size={16} aria-hidden="true" />
                    : <ChevronDown size={16} aria-hidden="true" />}
                  {expandedOrderId === order.id ? t("agentPortal.hideDetails") : t("agentPortal.viewDetails")}
                </Button>
                {expandedOrderId === order.id && <div className={styles.orderDetail} id={`order-details-${order.id}`}>
                  {orderDetails[order.id] ? orderDetails[order.id].items.map((item, index) => {
                    const product = productDirectory.find((entry) => entry.id === item.productId);
                    const name = item.productName?.trim() || product?.code || item.productCode || t("agentPortal.productNameUnavailable");
                    const description = [
                      product?.brandName,
                      product?.categoryName,
                      product?.sku ? `${t("agentPortal.sku")}: ${product.sku}` : null,
                    ].filter(Boolean).join(" · ");
                    return <div className={styles.orderDetailItem} key={`${item.productId}-${index}`}>
                      <ProductImage
                        productId={item.productId}
                        imageUrl={product?.imageUrl}
                        alt={t("productImages.alt", { product: name })}
                        className={styles.orderRequestProductImage}
                      />
                      <span>
                        <strong>{name}</strong>
                        {description && <small>{description}</small>}
                      </span>
                      <b>× {item.quantity}</b>
                    </div>;
                  }) : <span className={styles.orderDetailLoading}>{t("agentPortal.loading")}</span>}
                  {orderDetails[order.id]?.notes && <p>{orderDetails[order.id].notes}</p>}
                </div>}
              </article>;
            })}</div>
          ) : !sectionLoading && !sectionError && <EmptyState text={t("agentPortal.noRequests")} />}
          <Pager page={orders} onChange={setOrdersPage} disabled={sectionLoading} />
        </section>
      )}

        </div>
        <nav className={styles.mobileNavigation} aria-label={t("agentPortal.navigation")}>
          {primaryMobileSections.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={[
                section === id ? styles.mobileNavActive : "",
                id === "orders" ? styles.mobileNavCart : "",
              ].filter(Boolean).join(" ")}
              onClick={() => navigateToSection(id)}
              aria-current={section === id ? "page" : undefined}
              aria-label={t(`agentPortal.mobile.${id}`)}
              title={t(`agentPortal.mobile.${id}`)}
            >
              <Icon size={19} aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            ref={moreButtonRef}
            aria-controls="agent-portal-more-menu"
            className={isMoreOpen || moreMobileSections.some(({ id }) => id === section) ? styles.mobileNavActive : ""}
            onClick={openMoreMenu}
            aria-expanded={isMoreOpen}
            aria-current={isMoreOpen || moreMobileSections.some(({ id }) => id === section) ? "page" : undefined}
            aria-label={t("agentPortal.mobile.more")}
            title={t("agentPortal.mobile.more")}
          >
            <MoreHorizontal size={20} aria-hidden="true" />
          </button>
        </nav>
        {isMoreOpen && (
          <div className={styles.moreOverlay}>
            <button
              type="button"
              className={styles.moreBackdrop}
              aria-label={t("common.close")}
              onClick={closeMoreMenu}
            />
            <section
              id="agent-portal-more-menu"
              ref={moreSheetRef}
              className={styles.moreSheet}
              role="dialog"
              aria-modal="true"
              aria-label={t("agentPortal.mobile.more")}
              onTouchStart={(event) => {
                moreTouchStartY.current = event.touches[0]?.clientY ?? null;
              }}
              onTouchEnd={(event) => {
                const startY = moreTouchStartY.current;
                const endY = event.changedTouches[0]?.clientY ?? startY;
                moreTouchStartY.current = null;
                if (startY !== null && endY !== null && endY - startY > 70) {
                  closeMoreMenu();
                }
              }}
            >
              <div className={styles.moreSheetHeading}>
                <h2>{t("agentPortal.mobile.more")}</h2>
                <button type="button" onClick={closeMoreMenu} aria-label={t("common.close")}>
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <nav className={styles.moreLinks} aria-label={t("agentPortal.navigation")}>
                {moreMobileSections.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={section === id ? styles.moreLinkActive : ""}
                    style={{
                      "--nav-accent": mobileNavAccent[id],
                      "--nav-accent-surface": mobileNavAccentSurface[id],
                    } as CSSProperties}
                    onClick={() => {
                      navigateToSection(id);
                    }}
                    aria-current={section === id ? "page" : undefined}
                  >
                    <span className={styles.moreLinkIcon}>
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span>{label}</span>
                    <ChevronRight className={styles.moreLinkChevron} size={18} aria-hidden="true" />
                  </button>
                ))}
                {canSwitchPortal && (
                  <button
                    type="button"
                    onClick={switchPortal}
                    style={{
                      "--nav-accent": isProgrammerAgent ? mobileNavAccent.overview : mobileNavAccent.ecu,
                      "--nav-accent-surface": isProgrammerAgent ? mobileNavAccentSurface.overview : mobileNavAccentSurface.ecu,
                    } as CSSProperties}
                  >
                    <span className={styles.moreLinkIcon}><ArrowLeftRight size={20} aria-hidden="true" /></span>
                    <span>{switchPortalLabel}</span>
                    <ChevronRight className={styles.moreLinkChevron} size={18} aria-hidden="true" />
                  </button>
                )}
              </nav>
            </section>
          </div>
        )}
        {isCatalogFilterOpen && (
          <div className={styles.catalogFilterOverlay}>
            <button
              type="button"
              className={styles.catalogFilterBackdrop}
              aria-label={t("common.close")}
              onClick={() => setIsCatalogFilterOpen(false)}
            />
            <section
              id="agent-catalog-filter-sheet"
              ref={filterSheetRef}
              className={styles.catalogFilterSheet}
              role="dialog"
              aria-modal="true"
              aria-labelledby="agent-catalog-filter-title"
            >
              <div className={styles.filterSheetHeader}>
                <h2 id="agent-catalog-filter-title">{t("agentPortal.filters")}</h2>
                <button
                  type="button"
                  className={styles.filterSheetClose}
                  aria-label={t("common.close")}
                  onClick={() => setIsCatalogFilterOpen(false)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className={styles.filterSheetBody}>
                {categoryFilterTree.length > 0 && (
                  <fieldset className={styles.filterSection}>
                    <legend>{t("agentPortal.categoryFilter")}</legend>
                    <div className={styles.categoryTreeRow}>
                      <label
                        className={`${styles.categoryChoice} ${styles.allCategoriesChoice}`}
                        data-selected={selectedCategoryId === null}
                      >
                        <input
                          className={styles.categoryInput}
                          type="radio"
                          name="agent-catalog-category"
                          checked={selectedCategoryId === null}
                          onChange={() => setSelectedCategoryId(null)}
                        />
                        <span className={styles.categoryCheckbox} aria-hidden="true" />
                        <span className={styles.categoryChoiceText}>
                          {t("agentPortal.allCategories")}
                        </span>
                      </label>
                    </div>
                    <CategoryFilterTree
                      categories={categoryFilterTree}
                      expandedCategoryIds={visibleExpandedCategoryIds}
                      selectedCategoryId={selectedCategoryId}
                      onSelect={setSelectedCategoryId}
                      onToggle={(categoryId) => {
                        const category = productCategories.find((option) => option.id === categoryId);
                        const siblingIds = category
                          ? productCategories
                            .filter((option) => option.parentCategoryId === category.parentCategoryId)
                            .map((option) => option.id)
                          : [];
                        setExpandedCategoryIds((current) => {
                          const next = new Set(current ?? defaultExpandedCategoryIds);
                          if (next.has(categoryId)) {
                            next.delete(categoryId);
                          } else {
                            siblingIds.forEach((siblingId) => {
                              if (!selectedCategoryAncestors.has(siblingId)) next.delete(siblingId);
                            });
                            next.add(categoryId);
                          }
                          return next;
                        });
                      }}
                    />
                  </fieldset>
                )}
                {brandOptions.length > 0 && (
                  <fieldset className={styles.filterSection}>
                    <legend>{t("agentPortal.brandFilter")}</legend>
                    {brandOptions.map((brand) => (
                      <label className={styles.filterOption} key={brand}>
                        <input
                          type="checkbox"
                          checked={selectedBrands.includes(brand)}
                          onChange={(event) => setSelectedBrands((brands) =>
                            event.target.checked
                              ? [...brands, brand]
                              : brands.filter((value) => value !== brand),
                          )}
                        />
                        <span>{brand}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
                <fieldset className={styles.filterSection}>
                  <legend>{t("agentPortal.priceFilter")}</legend>
                  <div className={styles.priceRangeFields}>
                    <label>
                      <span>{t("agentPortal.minimumPrice")}</span>
                      <div className={styles.priceInputWrap}>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="decimal"
                          value={minimumPrice}
                          onChange={(event) => setMinimumPrice(event.target.value)}
                        />
                        <span>AMD</span>
                      </div>
                    </label>
                    <label>
                      <span>{t("agentPortal.maximumPrice")}</span>
                      <div className={styles.priceInputWrap}>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="decimal"
                          value={maximumPrice}
                          onChange={(event) => setMaximumPrice(event.target.value)}
                        />
                        <span>AMD</span>
                      </div>
                    </label>
                  </div>
                </fieldset>
              </div>
              <div className={styles.filterSheetFooter}>
                <button
                  type="button"
                  className={styles.clearAllFilters}
                  onClick={() => {
                    setSelectedCategoryId(null);
                    setSelectedBrands([]);
                    setMinimumPrice("");
                    setMaximumPrice("");
                  }}
                >
                  {t("agentPortal.clearFilters")}
                </button>
                <button
                  type="button"
                  className={styles.applyCatalogFilters}
                  onClick={() => setIsCatalogFilterOpen(false)}
                >
                  {t("agentPortal.showProducts", { count: visibleProducts.length })}
                </button>
              </div>
            </section>
          </div>
        )}
        <ConfirmationModal
          open={isLogoutConfirmOpen}
          onOpenChange={setIsLogoutConfirmOpen}
          title={t("header.logout")}
          description={t("agentPortal.confirmLogout")}
          confirmText={t("header.logout")}
          confirmIcon={<LogOut size={16} aria-hidden="true" />}
          cancelText={t("common.cancel")}
          onConfirm={() => void handleLogout()}
          onCancel={() => setIsLogoutConfirmOpen(false)}
          className={styles.logoutConfirmCard}
          bodyClassName={styles.logoutConfirmBody}
        />
      </div>
    </main>
  );
};
