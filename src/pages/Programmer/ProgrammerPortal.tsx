import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import {
  BarChart3,
  BriefcaseBusiness,
  CarFront,
  CreditCard,
  CheckCircle2,
  Check,
  ChevronDown,
  CircleDollarSign,
  CircleMinus,
  CalendarDays,
  Cpu,
  Info,
  Link2,
  LayoutDashboard,
  LogOut,
  Languages,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Send,
  Clock3,
  XCircle,
  Users,
  UserPlus,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import { logout } from "@/store/slices/authSlice";
import { Dropdown } from "@/ui-kit/components/Dropdown";
import { Button, ConfirmationModal, MultiSelect, Select, TextField } from "@/ui-kit";
import {
  getMyEcuPricing,
  getMyEcus,
  getMyVehicleEcuLinks,
  getApprovedVehicleEcuLinks,
  getVehicleEcuLinks,
  getVehicleEcuServices,
  getEcuVersions,
  getVehicleEcuVersions,
  createEcuVersion,
  linkVehicleEcuVersion,
  createEcu,
  linkVehicleEcu,
  linkVehicleEcuService,
  searchEcus,
  submitEcuProgrammerPricing,
  updateEcuPricingStatus,
} from "@/services/ecu";
import {
  getMyProgrammingPricing,
  getProgrammingServices,
  getFilteredVehicleDefinitionLookups,
  getVehicleDefinitionLookups,
  searchVehicleDefinitions,
} from "@/services/settings/programmingPricing";
import type { EcuDto, EcuProgrammerPricingDto, EcuVersionDto, VehicleEcuDto, VehicleEcuServiceDto, VehicleEcuVersionDto } from "@/types/ecu";
import { getShops } from "@/services/settings/shop";
import { programmerAgentAssignmentsService, type ProgrammerAgentAssignment } from "@/services/programmerAgentAssignments";
import { programmerAgentTypesService, type ProgrammerAgentType, type ProgrammerAgentTypePrice } from "@/services/programmerAgentTypes";
import type { AgentOrderRequest, AgentOrderRequestStatus } from "@/types/agentPortal";
import type { Shop } from "@/types/settings";
import type { ShopProductItem } from "@/types/warehouses/warehouseProduct";
import type {
  ProgrammingPricingEntry,
  ProgrammingServiceItem,
  VehicleDefinitionLookups,
  VehicleDefinitionSearchItem,
} from "@/types/settings";
import { mapApiCodeToI18nCode, mapI18nCodeToApiCode } from "@/utils/languageMapping";
import { fetchLanguages } from "@/store/slices/languagesSlice";
import { getUserLanguagePreference, setUserLanguagePreference } from "@/services/userLanguage";
import styles from "./ProgrammerPortal.module.css";
import { ProgrammerNotifications } from "./ProgrammerNotifications";
import { ProgrammerFinancialReport } from "./ProgrammerFinancialReport";
import { ProgrammerOverview } from "./sections/ProgrammerOverview";
import { ProgrammerServicePricesSection } from "./sections/ProgrammerServicePricesSection";
import { ProgrammerEcuWorkspaceTabs } from "./sections/ProgrammerEcuWorkspaceTabs";
import { ProgrammerEcuWorkflowProgress } from "./sections/ProgrammerEcuWorkflowProgress";
import { ProgrammerAgentsSection } from "./sections/ProgrammerAgentsSection";
import { ProgrammerSubmissionsSection } from "./sections/ProgrammerSubmissionsSection";
import { ProgrammerAgentOrdersSection } from "./sections/ProgrammerAgentOrdersSection";
import { ProgrammerServicePaymentsSection } from "./sections/ProgrammerServicePaymentsSection";
import { ProgrammerShopOrdersSection } from "./sections/ProgrammerShopOrdersSection";
import { ProgrammerCustomerOrdersSection } from "./sections/ProgrammerCustomerOrdersSection";
import type { ProgrammerNotification } from "@/services/programmerServiceOrders";
import { ProgrammerEcuVehicleStep } from "./sections/ProgrammerEcuVehicleStep";
import { ProgrammerEcuSelectionStep } from "./sections/ProgrammerEcuSelectionStep";

type ProgrammerSection = "overview" | "ecu" | "pricing" | "agents" | "agentTypes" | "agentOrders" | "customerOrders" | "servicePayments" | "shopOrders" | "submissions" | "report";
const programmerSectionPaths: Record<ProgrammerSection, string> = {
  overview: "overview",
  ecu: "ecu",
  pricing: "prices",
  agents: "agents",
  agentTypes: "agent-types",
  agentOrders: "orders",
  customerOrders: "customer-orders",
  servicePayments: "payments",
  shopOrders: "shop-orders",
  submissions: "submissions",
  report: "reports",
};

type NewEcuDraft = { id: string; manufacturer: string; model: string };

const createNewEcuDraft = (): NewEcuDraft => ({ id: `${Date.now()}-${Math.random()}`, manufacturer: "", model: "" });

const getProgrammerSection = (pathname: string): ProgrammerSection => {
  const sectionPath = pathname.replace(/^\/programmer\/?/, "").split("/")[0];
  if (sectionPath === "settings") return "ecu";
  const section = (Object.entries(programmerSectionPaths) as Array<[ProgrammerSection, string]>)
    .find(([, path]) => path === sectionPath)?.[0];

  return section ?? "overview";
};

const getEcuWorkspaceTab = (pathname: string): "workflow" | "myEcus" | "vehicleLinks" => {
  const lastSegment = pathname.split("/").filter(Boolean).at(-1);
  if (lastSegment === "my-ecus" || lastSegment === "requests") return "myEcus";
  if (lastSegment === "vehicle-links" || lastSegment === "approved") return "vehicleLinks";
  return "workflow";
};

type VehicleServicePriceDraft = {
  programmerPrice: string;
  sellingPrice: string;
  notes: string;
};

const statusClass = (status: number) => {
  if (status === 1) return styles.statusApproved;
  if (status === 2) return styles.statusRejected;
  if (status === 0) return styles.statusPending;
  return styles.statusInactive;
};

const ecuStatusLabel = (status: number, t: (key: string) => string) => {
  if (status === 0) return t("programmerPortal.ecu.statusPending");
  if (status === 1) return t("programmerPortal.ecu.statusApproved");
  if (status === 2) return t("programmerPortal.ecu.statusRejected");
  return t("programmerPortal.ecu.statusInactive");
};

const StatusIcon = ({ status }: { status: number }) => {
  const Icon = status === 1 ? CheckCircle2 : status === 2 ? XCircle : status === 3 ? CircleMinus : Clock3;
  return <Icon size={14} strokeWidth={2.2} aria-hidden="true" />;
};

const formatMoney = (value: number | null | undefined) =>
  value == null ? "—" : `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AMD`;

export const ProgrammerPortal = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.token);
  const languagesState = useAppSelector((state) => state.languages);

  const [focusedOrderId, setFocusedOrderId] = useState<string | undefined>();
  const [focusedPaymentId, setFocusedPaymentId] = useState<string | undefined>();
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [openHeaderDropdown, setOpenHeaderDropdown] = useState<"language" | "account" | null>(null);
  const [isLanguageLoading, setIsLanguageLoading] = useState(false);
  const [selectedLanguageCode, setSelectedLanguageCode] = useState(i18n.resolvedLanguage || i18n.language);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const languageRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingVehicleLinks, setIsLoadingVehicleLinks] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [requestTab, setRequestTab] = useState<"ecu" | "vehicle" | "service">("ecu");
  const [pricingWorkspaceTab, setPricingWorkspaceTab] = useState<"programmer" | "agentTypes">("programmer");

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const enabledLanguages = useMemo(() => {
    const builtinLanguages = [
      { id: -1, code: "en", name: "English" },
      { id: -2, code: "ru", name: "Русский" },
      { id: -3, code: "am", name: "Հայերեն" },
    ];
    const languageMap = new Map<string, { id: number; code: string; name: string }>();

    languagesState.languages
      .filter((language) => language.isEnabled)
      .forEach((language) => {
        const code = mapApiCodeToI18nCode(language.code);
        if (!languageMap.has(code)) languageMap.set(code, { ...language, code });
      });

    builtinLanguages.forEach((language) => {
      if (!languageMap.has(language.code)) languageMap.set(language.code, language);
    });

    return Array.from(languageMap.values());
  }, [languagesState.languages]);

  const activeSection = getProgrammerSection(location.pathname);
  const ecuWorkspaceTab = getEcuWorkspaceTab(location.pathname);
  const navigateToSection = (section: ProgrammerSection) => {
    navigate(`/programmer/${programmerSectionPaths[section]}`);
  };
  const navigateToEcuWorkspaceTab = (tab: "workflow" | "myEcus" | "vehicleLinks") => {
    const path = tab === "workflow" ? "" : `/${tab === "myEcus" ? "requests" : "approved"}`;
    navigate(`/programmer/ecu${path}`);
  };
  useEffect(() => {
    if (location.pathname === "/programmer" || location.pathname === "/programmer/") {
      navigate("/programmer/overview", { replace: true });
    } else if (location.pathname === "/programmer/settings" || location.pathname === "/programmer/settings/") {
      navigate("/programmer/ecu", { replace: true });
    } else if (location.pathname.startsWith("/programmer/settings/ecu")) {
      navigate(location.pathname.replace("/programmer/settings/ecu", "/programmer/ecu") || "/programmer/ecu", { replace: true });
    } else if (location.pathname === "/programmer/settings/prices") {
      navigate("/programmer/prices", { replace: true });
    } else if (location.pathname === "/programmer/settings/agent-types") {
      navigate("/programmer/agent-types", { replace: true });
    } else if (location.pathname === "/programmer/ecu/new-ecu") {
      setIsNewEcuDrawerOpen(true);
      navigate("/programmer/ecu", { replace: true });
    }
  }, [location.pathname, navigate]);

  const [lookups, setLookups] = useState<VehicleDefinitionLookups>({ brands: [], models: [], trimNames: [], fuelTypes: [], engines: [], markets: [], driveTypes: [], years: [] });
  const [services, setServices] = useState<ProgrammingServiceItem[]>([]);
  const [legacyEntries, setLegacyEntries] = useState<ProgrammingPricingEntry[]>([]);
  const [ecuEntries, setEcuEntries] = useState<EcuProgrammerPricingDto[]>([]);
  const [myEcus, setMyEcus] = useState<EcuDto[]>([]);
  const [myVehicleEcuLinks, setMyVehicleEcuLinks] = useState<VehicleEcuDto[]>([]);
  const [approvedVehicleEcuLinks, setApprovedVehicleEcuLinks] = useState<VehicleEcuDto[]>([]);
  const [myVehicleServices, setMyVehicleServices] = useState<VehicleEcuServiceDto[]>([]);
  const [serviceSelectionByLink, setServiceSelectionByLink] = useState<Record<number, string>>({});
  const [serviceVersionSelectionByLink, setServiceVersionSelectionByLink] = useState<Record<number, string>>({});
  const [vehicleServicePriceDrafts, setVehicleServicePriceDrafts] = useState<Record<number, VehicleServicePriceDraft>>({});
  const [isLoadingMyVehicleServices, setIsLoadingMyVehicleServices] = useState(false);
  const [ecus, setEcus] = useState<EcuDto[]>([]);

  const [selectedVehicles, setSelectedVehicles] = useState<VehicleDefinitionSearchItem[]>([]);
  const selectedVehicleIds = selectedVehicles.map((vehicle) => vehicle.id);
  const [vehicleSearchMessage, setVehicleSearchMessage] = useState("");
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [modelIds, setModelIds] = useState<string[]>([]);
  const [trimNameIds, setTrimNameIds] = useState<string[]>([]);
  const [fuelTypeIds, setFuelTypeIds] = useState<string[]>([]);
  const [engineIds, setEngineIds] = useState<string[]>([]);
  const [marketIds, setMarketIds] = useState<string[]>([]);
  const [driveTypeIds, setDriveTypeIds] = useState<string[]>([]);
  const [hpMin, setHpMin] = useState("");
  const [hpMax, setHpMax] = useState("");
  const [selectedYears, setSelectedYears] = useState<string[]>([]);
  const [areVehicleFiltersOpen, setAreVehicleFiltersOpen] = useState(false);
  const [vehicleSearchText, setVehicleSearchText] = useState("");
  const [vehicleResults, setVehicleResults] = useState<VehicleDefinitionSearchItem[]>([]);
  const [vehicleResultPage, setVehicleResultPage] = useState(0);
  const [vehicleTotalItems, setVehicleTotalItems] = useState(0);
  const [isVehicleSearching, setIsVehicleSearching] = useState(false);
  const [isVehicleLookupLoading, setIsVehicleLookupLoading] = useState(false);
  const lookupRequestId = useRef(0);

  const [ecuStep, setEcuStep] = useState<1 | 2>(1);
  const [selectedEcuId, setSelectedEcuId] = useState("");
  const [newEcuDrafts, setNewEcuDrafts] = useState<NewEcuDraft[]>([createNewEcuDraft()]);
  const [isNewEcuDrawerOpen, setIsNewEcuDrawerOpen] = useState(false);

  const [vehicleLinks, setVehicleLinks] = useState<VehicleEcuDto[]>([]);
  const [ecuVersionsByEcu, setEcuVersionsByEcu] = useState<Record<number, EcuVersionDto[]>>({});
  const [vehicleVersionsByLink, setVehicleVersionsByLink] = useState<Record<number, VehicleEcuVersionDto[]>>({});
  const [expandedVersionLinkId, setExpandedVersionLinkId] = useState<number | null>(null);
  const [newVersionHardware, setNewVersionHardware] = useState("");
  const [newVersionSoftware, setNewVersionSoftware] = useState("");
  const [selectedVersionByLink, setSelectedVersionByLink] = useState<Record<number, string>>({});
  const [isVersionLoading, setIsVersionLoading] = useState(false);

  const [ecuAgents, setEcuAgents] = useState<ProgrammerAgentAssignment[]>([]);
  const [programmerAgentTypes, setProgrammerAgentTypes] = useState<ProgrammerAgentType[]>([]);
  const [selectedProgrammerAgentTypeId, setSelectedProgrammerAgentTypeId] = useState("");
  const [editingProgrammerAgentTypeId, setEditingProgrammerAgentTypeId] = useState("");
  const [editProgrammerAgentTypeName, setEditProgrammerAgentTypeName] = useState("");
  const [editProgrammerAgentTypeDescription, setEditProgrammerAgentTypeDescription] = useState("");
  const [newProgrammerAgentTypeName, setNewProgrammerAgentTypeName] = useState("");
  const [newProgrammerAgentTypeDescription, setNewProgrammerAgentTypeDescription] = useState("");
  const [typeServiceIds, setTypeServiceIds] = useState<string[]>([]);
  const [typeProgrammerPrice, setTypeProgrammerPrice] = useState("");
  const [typePrices, setTypePrices] = useState<ProgrammerAgentTypePrice[]>([]);
  const [agentTypePricePage, setAgentTypePricePage] = useState(1);
  const [agentTypePriceSearch, setAgentTypePriceSearch] = useState("");
  const [isAgentTypeCreateOpen, setIsAgentTypeCreateOpen] = useState(false);
  const [isAgentTypePriceOpen, setIsAgentTypePriceOpen] = useState(false);
  const [isProgrammerPriceOpen, setIsProgrammerPriceOpen] = useState(false);
  const [programmerPriceServiceId, setProgrammerPriceServiceId] = useState("");
  const [programmerPriceSearch, setProgrammerPriceSearch] = useState("");
  const [isAgentCreateOpen, setIsAgentCreateOpen] = useState(false);
  const [editingEcuAgent, setEditingEcuAgent] = useState<ProgrammerAgentAssignment | null>(null);
  const [editEcuAgentFirstName, setEditEcuAgentFirstName] = useState("");
  const [editEcuAgentLastName, setEditEcuAgentLastName] = useState("");
  const [editEcuAgentPhone, setEditEcuAgentPhone] = useState("");
  const [editEcuAgentEmail, setEditEcuAgentEmail] = useState("");
  const [editEcuAgentTypeId, setEditEcuAgentTypeId] = useState("");
  const [ecuAgentSearch, setEcuAgentSearch] = useState("");
  const [ecuAgentName, setEcuAgentName] = useState("");
  const [ecuAgentPhone, setEcuAgentPhone] = useState("");
  const [ecuAgentEmail, setEcuAgentEmail] = useState("");
  const [agentOrderStatus, setAgentOrderStatus] = useState<"All" | AgentOrderRequestStatus>("All");
  const [orderAgentId, setOrderAgentId] = useState("");
  const [orderShops, setOrderShops] = useState<Shop[]>([]);
  const [orderShopId, setOrderShopId] = useState("");
  const [orderShopProducts, setOrderShopProducts] = useState<ShopProductItem[]>([]);
  const [orderProductId, setOrderProductId] = useState("");
  const [orderCart, setOrderCart] = useState<Record<number, number>>({});
  const [orderRequests, setOrderRequests] = useState<AgentOrderRequest[]>([]);
  const [orderRequestTotalItems, setOrderRequestTotalItems] = useState(0);
  const [orderRequestPage, setOrderRequestPage] = useState(1);
  const [orderRequestCounts, setOrderRequestCounts] = useState<Record<AgentOrderRequestStatus, number>>({ Pending: 0, Approved: 0, Rejected: 0 });
  const [orderRequestCountsRefresh, setOrderRequestCountsRefresh] = useState(0);
  const [isLoadingOrderRequests, setIsLoadingOrderRequests] = useState(false);
  const [isLoadingOrderShops, setIsLoadingOrderShops] = useState(false);
  const [isLoadingOrderProducts, setIsLoadingOrderProducts] = useState(false);
  const [isOrderComposerOpen, setIsOrderComposerOpen] = useState(false);

  const currentApiLanguage = mapI18nCodeToApiCode(i18n.language);
  const yearOptions = useMemo(() => {
    if (lookups.years !== undefined) return lookups.years.map(String);
    const current = new Date().getFullYear();
    return Array.from({ length: current - 1885 }, (_, index) => String(current - index));
  }, [lookups.years]);

  const modelOptions = useMemo(() => lookups.models, [lookups.models]);
  const selectableEcuCount = ecus.filter((ecu) => ecu.approvalStatus === 1 && ecu.isActive).length;
  const pendingEcuCount = ecus.filter((ecu) => ecu.approvalStatus === 0).length;
  const activeVehicleFilterCount =
    brandIds.length + modelIds.length + trimNameIds.length + fuelTypeIds.length +
    engineIds.length + marketIds.length + driveTypeIds.length + selectedYears.length +
    [hpMin, hpMax].filter(Boolean).length;

  const loadPageData = async () => {
    setIsLoading(true);
    try {
      const [serviceData, legacyData, ecuData, ecuPricingData, myEcuData, myVehicleLinkData] = await Promise.all([
        getProgrammingServices(),
        getMyProgrammingPricing(),
        searchEcus(),
        getMyEcuPricing(),
        getMyEcus(),
        getMyVehicleEcuLinks(),
      ]);
      setServices(serviceData);
      setLegacyEntries(legacyData);
      setEcus(ecuData);
      setEcuEntries(ecuPricingData);
      setMyEcus(myEcuData);
      setMyVehicleEcuLinks(myVehicleLinkData);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenVersionManager = async (link: VehicleEcuDto) => {
    if (expandedVersionLinkId === link.id) {
      setExpandedVersionLinkId(null);
      return;
    }
    setExpandedVersionLinkId(link.id);
    setIsVersionLoading(true);
    try {
      const [versions, compatible] = await Promise.all([
        ecuVersionsByEcu[link.ecuId] ? Promise.resolve(ecuVersionsByEcu[link.ecuId]) : getEcuVersions(link.ecuId),
        getVehicleEcuVersions(link.id),
      ]);
      setEcuVersionsByEcu((previous) => ({ ...previous, [link.ecuId]: versions }));
      setVehicleVersionsByLink((previous) => ({ ...previous, [link.id]: compatible }));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.versionsLoadFailed"));
    } finally {
      setIsVersionLoading(false);
    }
  };

  const handleCreateVersion = async (link: VehicleEcuDto) => {
    if (!newVersionHardware.trim() && !newVersionSoftware.trim()) {
      toast.error(t("programmerPortal.ecu.versionRequired"));
      return;
    }
    setIsSaving(true);
    try {
      const version = await createEcuVersion({
        ecuId: link.ecuId,
        hardwareNumber: newVersionHardware.trim().toUpperCase() || undefined,
        softwareNumber: newVersionSoftware.trim().toUpperCase() || undefined,
      });
      setEcuVersionsByEcu((previous) => ({ ...previous, [link.ecuId]: [...(previous[link.ecuId] ?? []), version] }));
      setNewVersionHardware("");
      setNewVersionSoftware("");
      toast.success(t("programmerPortal.ecu.versionAdded"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.versionAddFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLinkVersion = async (link: VehicleEcuDto) => {
    const versionId = Number(selectedVersionByLink[link.id]);
    if (!versionId) return;
    setIsSaving(true);
    try {
      const compatibility = await linkVehicleEcuVersion({ vehicleEcuId: link.id, ecuVersionId: versionId });
      setVehicleVersionsByLink((previous) => ({ ...previous, [link.id]: [...(previous[link.id] ?? []), compatibility] }));
      setSelectedVersionByLink((previous) => ({ ...previous, [link.id]: "" }));
      toast.success(t("programmerPortal.ecu.versionLinked"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.versionLinkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    void loadPageData();
  }, [currentApiLanguage]);

  useEffect(() => {
    if (activeSection !== "ecu" || ecuWorkspaceTab !== "workflow") {
      lookupRequestId.current += 1;
      setIsVehicleLookupLoading(false);
      return;
    }

    const requestId = ++lookupRequestId.current;
    const hasVehicleFilters = Boolean(
      brandIds.length || modelIds.length || trimNameIds.length || fuelTypeIds.length || engineIds.length || marketIds.length ||
      driveTypeIds.length || selectedYears.length || hpMin || hpMax,
    );
    const lookupRequest = hasVehicleFilters
      ? getFilteredVehicleDefinitionLookups({
          ...(brandIds.length ? { brandIds: brandIds.map(Number) } : {}),
          ...(modelIds.length ? { modelIds: modelIds.map(Number) } : {}),
          ...(trimNameIds.length ? { trimNameIds: trimNameIds.map(Number) } : {}),
          ...(fuelTypeIds.length ? { fuelTypeIds: fuelTypeIds.map(Number) } : {}),
          ...(engineIds.length ? { engineIds: engineIds.map(Number) } : {}),
          ...(marketIds.length ? { marketIds: marketIds.map(Number) } : {}),
          ...(driveTypeIds.length ? { driveTypeIds: driveTypeIds.map(Number) } : {}),
          ...(selectedYears.length ? { years: selectedYears.map(Number) } : {}),
          ...(hpMin ? { hpMin: Number(hpMin) } : {}),
          ...(hpMax ? { hpMax: Number(hpMax) } : {}),
          lang: currentApiLanguage,
        })
         : getVehicleDefinitionLookups(currentApiLanguage);
      let loadingDelay: ReturnType<typeof setTimeout> | undefined;
      if (!hasVehicleFilters) {
        setIsVehicleLookupLoading(true);
      } else {
        setIsVehicleLookupLoading(false);
        loadingDelay = setTimeout(() => {
          if (requestId === lookupRequestId.current) setIsVehicleLookupLoading(true);
        }, 250);
      }
      void lookupRequest.then((data) => {
        if (requestId === lookupRequestId.current) setLookups(data);
      }).catch((error: unknown) => {
        if (requestId === lookupRequestId.current)
          toast.error(error instanceof Error ? error.message : t("programmerPortal.vehicle.searchFailed"));
      }).finally(() => {
        if (requestId === lookupRequestId.current) setIsVehicleLookupLoading(false);
        if (loadingDelay !== undefined) clearTimeout(loadingDelay);
      });
      return () => {
        if (loadingDelay !== undefined) clearTimeout(loadingDelay);
        lookupRequestId.current += 1;
      };
  }, [activeSection, ecuWorkspaceTab, brandIds, modelIds, trimNameIds, fuelTypeIds, engineIds, marketIds, driveTypeIds, selectedYears, hpMin, hpMax, currentApiLanguage, t]);

  const handleSearchVehicles = async (requestedPage = 1) => {
    setIsVehicleSearching(true);
    if (requestedPage === 1) {
      setAreVehicleFiltersOpen(false);
      setVehicleResults([]);
      setVehicleResultPage(0);
      setVehicleTotalItems(0);
    }
    try {
      const normalizedQuery = vehicleSearchText.toLocaleLowerCase().trim();
      const lookupGroups = [lookups.brands, lookups.models, lookups.trimNames, lookups.fuelTypes, lookups.engines, lookups.markets, lookups.driveTypes];
      const matchedItems = lookupGroups.flatMap((items) => items.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())));
      const inferredEngineIds = lookups.engines.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const inferredYears = [...new Set(normalizedQuery.match(/\b(?:19|20)\d{2}\b/g) ?? [])];
      let remainingSearch = normalizedQuery;
      for (const item of [...matchedItems].sort((a, b) => b.name.length - a.name.length)) {
        remainingSearch = remainingSearch.replace(new RegExp(item.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ");
      }
      remainingSearch = remainingSearch.replace(/\b(?:19|20)\d{2}\b/g, " ").replace(/\s+/g, " ").trim();
      const selectedEngineIds = engineIds.length ? engineIds.map(Number) : inferredEngineIds;
      const selectedYearValues = selectedYears.length ? selectedYears.map(Number) : inferredYears.map(Number);
      const inferredBrandIds = lookups.brands.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const inferredModelIds = lookups.models.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const inferredTrimNameIds = lookups.trimNames.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const inferredFuelTypeIds = lookups.fuelTypes.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const inferredMarketIds = lookups.markets.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const inferredDriveTypeIds = lookups.driveTypes.filter((item) => item.name && normalizedQuery.includes(item.name.toLocaleLowerCase())).map((item) => item.id);
      const result = await searchVehicleDefinitions({
        ...(brandIds.length ? { brandIds: brandIds.map(Number) } : inferredBrandIds.length ? { brandIds: inferredBrandIds } : {}),
        ...(modelIds.length ? { modelIds: modelIds.map(Number) } : inferredModelIds.length ? { modelIds: inferredModelIds } : {}),
        ...(trimNameIds.length ? { trimNameIds: trimNameIds.map(Number) } : inferredTrimNameIds.length ? { trimNameIds: inferredTrimNameIds } : {}),
        ...(fuelTypeIds.length ? { fuelTypeIds: fuelTypeIds.map(Number) } : inferredFuelTypeIds.length ? { fuelTypeIds: inferredFuelTypeIds } : {}),
        ...(selectedEngineIds.length ? { engineIds: selectedEngineIds } : {}),
        ...(marketIds.length ? { marketIds: marketIds.map(Number) } : inferredMarketIds.length ? { marketIds: inferredMarketIds } : {}),
        ...(driveTypeIds.length ? { driveTypeIds: driveTypeIds.map(Number) } : inferredDriveTypeIds.length ? { driveTypeIds: inferredDriveTypeIds } : {}),
        ...(selectedYearValues.length ? { years: selectedYearValues } : {}),
        ...(remainingSearch ? { search: remainingSearch } : {}),
        ...(hpMin ? { hpMin: Number(hpMin) } : {}),
        ...(hpMax ? { hpMax: Number(hpMax) } : {}),
        page: requestedPage,
        pageSize: 200,
        lang: currentApiLanguage,
      });

      setVehicleResults((previous) => requestedPage === 1 ? result.results : [...previous, ...result.results]);
      setVehicleResultPage(requestedPage);
      setVehicleTotalItems(result.totalItems);
      setVehicleSearchMessage(result.results.length || result.totalItems > requestedPage * 200
        ? ""
        : t("programmerPortal.vehicle.noMatch"));
    } catch {
      setVehicleResults([]);
      setVehicleSearchMessage(t("programmerPortal.vehicle.searchFailed"));
    } finally {
      setIsVehicleSearching(false);
    }
  };

  useEffect(() => {
    if (selectedVehicleIds.length === 0) {
      setVehicleLinks([]);
      setIsLoadingVehicleLinks(false);
      return;
    }
    setIsLoadingVehicleLinks(true);
    void Promise.all(selectedVehicleIds.map(async (id) => {
      const links = await getVehicleEcuLinks(id);
      return links;
    }))
      .then((items) => {
        setVehicleLinks(items.flat());
      })
      .catch((error: unknown) => {
        setVehicleLinks([]);
        toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.loadVehicleLinksFailed"));
      }).finally(() => setIsLoadingVehicleLinks(false));
  }, [selectedVehicleIds.join(",")]);

  const pendingCount = ecuEntries.filter((entry) => entry.status === 0).length;
  const approvedCount = ecuEntries.filter((entry) => entry.status === 1).length;
  const rejectedCount = ecuEntries.filter((entry) => entry.status === 2).length;
  const vehicleLinkRequests = myVehicleEcuLinks.filter((link) => !link.isActive || link.approvalStatus !== 1);
  const serviceLinkRequests = myVehicleServices.filter((mapping) => !mapping.isActive || mapping.approvalStatus !== 1);
  const activeVehicleEcuLinks = approvedVehicleEcuLinks.filter((link) => link.isActive && link.approvalStatus === 1);
  const pendingEcuRequestCount = myEcus.filter((ecu) => ecu.approvalStatus === 0).length +
    vehicleLinkRequests.filter((link) => link.approvalStatus === 0).length +
    serviceLinkRequests.filter((mapping) => mapping.approvalStatus === 0).length;
  const selectedEcuApprovedLinkCount = selectedVehicleIds.filter((id) => vehicleLinks.some((item) => item.vehicleDefinitionId === id && item.ecuId === Number(selectedEcuId) && item.isActive && item.approvalStatus === 1)).length;
  const loadVehicleServicesForLinks = async (links: VehicleEcuDto[]) => {
    const vehicleIds = [...new Set(links.map((link) => link.vehicleDefinitionId))];
    const serviceGroups = await Promise.all(vehicleIds.map((id) => getVehicleEcuServices(id)));
    const linkIds = new Set(links.map((link) => link.id));
    return serviceGroups.flat().filter((mapping) => linkIds.has(mapping.vehicleEcuId) && mapping.isActive && mapping.approvalStatus === 1);
  };

  const handleRefreshEcuLists = async () => {
    setIsLoadingMyVehicleServices(true);
    try {
      const [ecuProposals, myLinks, catalogLinks] = await Promise.all([getMyEcus(), getMyVehicleEcuLinks(), getApprovedVehicleEcuLinks()]);
      const serviceMappings = await loadVehicleServicesForLinks(catalogLinks);
      setMyEcus(ecuProposals);
      setMyVehicleEcuLinks(myLinks);
      setApprovedVehicleEcuLinks(catalogLinks);
      setMyVehicleServices(serviceMappings);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    } finally {
      setIsLoadingMyVehicleServices(false);
    }
  };

  useEffect(() => {
    if ((activeSection === "ecu" && (ecuWorkspaceTab === "myEcus" || ecuWorkspaceTab === "vehicleLinks")) || activeSection === "agentOrders") {
      void handleRefreshEcuLists();
    }
  }, [activeSection, ecuWorkspaceTab]);

  const handleSubmitBulkEcus = async () => {
    const validDrafts = newEcuDrafts.filter((draft) => draft.manufacturer.trim() && draft.model.trim());
    if (validDrafts.length === 0 || validDrafts.length !== newEcuDrafts.length) {
      toast.error(t("programmerPortal.ecu.required"));
      return;
    }
    setIsSaving(true);
    try {
      const results = await Promise.allSettled(validDrafts.map((draft) => createEcu({ manufacturer: draft.manufacturer.trim(), model: draft.model.trim() })));
      const created = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      const failedCount = results.length - created.length;
      setEcus((previous) => [...created.filter((item) => !previous.some((existing) => existing.id === item.id)), ...previous]);
      setMyEcus((previous) => [...created.filter((item) => !previous.some((existing) => existing.id === item.id)), ...previous]);
      if (failedCount > 0) {
        toast.error(t("programmerPortal.ecu.bulkPartial", { count: failedCount }));
        setNewEcuDrafts(validDrafts.filter((_, index) => results[index]?.status === "rejected"));
      } else {
        setNewEcuDrafts([createNewEcuDraft()]);
        setIsNewEcuDrawerOpen(false);
        toast.success(t("programmerPortal.ecu.bulkSubmitted", { count: created.length }));
        navigateToEcuWorkspaceTab("myEcus");
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.failed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLinkEcu = async () => {
    const ecuId = Number(selectedEcuId);
    if (selectedVehicleIds.length === 0 || !ecuId) {
      toast.error(t("programmerPortal.ecu.selectVehicleAndEcu"));
      return;
    }

    setIsSaving(true);
    try {
      let linkedCount = 0;
      let alreadyLinkedCount = 0;
      const failures: string[] = [];
      for (const id of selectedVehicleIds) {
        if (vehicleLinks.some((link) => link.vehicleDefinitionId === id && link.ecuId === ecuId)) {
          alreadyLinkedCount += 1;
          continue;
        }
        try {
          await linkVehicleEcu(id, ecuId);
          linkedCount += 1;
        } catch (error: unknown) {
          failures.push(error instanceof Error ? error.message : `Vehicle #${id}`);
        }
      }
      const [refreshed, myLinks, catalogLinks] = await Promise.all([
        Promise.all(selectedVehicleIds.map((id) => getVehicleEcuLinks(id))),
        getMyVehicleEcuLinks(),
        getApprovedVehicleEcuLinks(),
      ]);
      setVehicleLinks(refreshed.flat());
      setMyVehicleEcuLinks(myLinks);
      setApprovedVehicleEcuLinks(catalogLinks);
      setMyVehicleServices(await loadVehicleServicesForLinks(catalogLinks));
      if (failures.length) {
        toast.error(t("programmerPortal.ecu.bulkLinkPartial", { linked: linkedCount, already: alreadyLinkedCount, failed: failures.length }));
      } else {
        toast.success(t("programmerPortal.ecu.bulkLinkSubmitted", { linked: linkedCount, already: alreadyLinkedCount }));
        setEcuStep(1);
        navigateToEcuWorkspaceTab("vehicleLinks");
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.linkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddServiceToVehicleLink = async (link: VehicleEcuDto) => {
    const serviceId = Number(serviceSelectionByLink[link.id]);
    const versionId = Number(serviceVersionSelectionByLink[link.id]) || undefined;
    if (!serviceId || link.approvalStatus !== 1 || !link.isActive) return;

    setIsSaving(true);
    try {
      await linkVehicleEcuService(link.id, serviceId, versionId);
      await handleRefreshEcuLists();
      setServiceSelectionByLink((previous) => ({ ...previous, [link.id]: "" }));
      setServiceVersionSelectionByLink((previous) => ({ ...previous, [link.id]: "" }));
      toast.success(t("programmerPortal.ecu.serviceLinked"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.serviceLinkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitVehicleServicePricing = async (mapping: VehicleEcuServiceDto): Promise<boolean> => {
    const draft = vehicleServicePriceDrafts[mapping.id];
    const programmerPriceValue = Number(draft?.programmerPrice);
    const sellingPriceValue = Number(draft?.sellingPrice);
    if (!mapping.isActive || mapping.approvalStatus !== 1 || !Number.isFinite(programmerPriceValue) || !Number.isFinite(sellingPriceValue) || programmerPriceValue < 0 || sellingPriceValue < 0) {
      toast.error(t("programmerPortal.ecu.invalidPricing"));
      return false;
    }

    setIsSaving(true);
    try {
      await submitEcuProgrammerPricing({
        vehicleEcuServiceId: mapping.id,
        programmerPrice: programmerPriceValue,
        sellingPrice: sellingPriceValue,
        notes: draft.notes.trim() || undefined,
      });
      setEcuEntries(await getMyEcuPricing());
      setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { programmerPrice: "", sellingPrice: "", notes: "" } }));
      toast.success(t("programmerPortal.pricing.submitted"));
      return true;
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.pricing.failed"));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const openProgrammerPriceDrawer = () => {
    setProgrammerPriceServiceId("");
    setProgrammerPriceSearch("");
    setIsProgrammerPriceOpen(true);
  };

  const saveProgrammerPriceFromCatalog = async () => {
    const mapping = myVehicleServices.find((item) => item.id === Number(programmerPriceServiceId));
    if (!mapping) return;
    const saved = await handleSubmitVehicleServicePricing(mapping);
    if (saved) setIsProgrammerPriceOpen(false);
  };

  const handleToggleProgrammerPrice = async (entry: EcuProgrammerPricingDto) => {
    setIsSaving(true);
    try {
      const updated = await updateEcuPricingStatus(entry.id, !entry.isActive);
      setEcuEntries((entries) => entries.map((item) => item.id === updated.id ? updated : item));
      toast.success(t(updated.isActive ? "programmerPortal.servicePrices.activated" : "programmerPortal.servicePrices.deactivated"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.pricing.failed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAgentTypePrice = async (price: ProgrammerAgentTypePrice) => {
    if (!selectedProgrammerAgentTypeId) return;
    setIsSaving(true);
    try {
      const updated = await programmerAgentTypesService.savePrice(selectedProgrammerAgentTypeId, {
        vehicleEcuServiceId: price.vehicleEcuServiceId,
        programmerPrice: price.programmerPrice,
        isActive: !price.isActive,
      });
      setTypePrices((prices) => prices.map((item) => item.id === updated.id ? updated : item));
      toast.success(t(updated.isActive ? "programmerPortal.servicePrices.activated" : "programmerPortal.servicePrices.deactivated"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentTypes.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditVehicleServicePricing = (mapping: VehicleEcuServiceDto, latestPrice?: EcuProgrammerPricingDto) => {
    setVehicleServicePriceDrafts((previous) => ({
      ...previous,
      [mapping.id]: {
        programmerPrice: latestPrice ? String(latestPrice.programmerPrice) : "",
        sellingPrice: latestPrice ? String(latestPrice.sellingPrice) : "",
        notes: latestPrice?.notes ?? "",
      },
    }));
  };

  const loadProgrammerAgents = async () => {
    try {
      const assignments = await programmerAgentAssignmentsService.getMine();
      setEcuAgents(assignments);
      setOrderAgentId((current) => current && assignments.some((assignment) => assignment.agentId === current)
        ? current
        : assignments[0]?.agentId ?? "");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    }
  };

  const handleCreateProgrammerAgentType = async () => {
    if (!newProgrammerAgentTypeName.trim()) return;
    setIsSaving(true);
    try {
      const created = await programmerAgentTypesService.create(newProgrammerAgentTypeName.trim(), newProgrammerAgentTypeDescription.trim() || undefined);
      const seededPrices = await programmerAgentTypesService.getPrices(created.id);
      setProgrammerAgentTypes((types) => [...types, created]);
      setTypePrices(seededPrices);
      setNewProgrammerAgentTypeName("");
      setNewProgrammerAgentTypeDescription("");
      setSelectedProgrammerAgentTypeId(created.id);
      setIsAgentTypeCreateOpen(false);
      toast.success(t("programmerPortal.agentTypes.created", { defaultValue: "Agent type created." }));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentTypes.saveFailed", { defaultValue: "Could not save agent type." }));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProgrammerAgentType = async (type: ProgrammerAgentType) => {
    if (!editProgrammerAgentTypeName.trim()) {
      toast.error(t("programmerPortal.agentTypes.nameRequired", { defaultValue: "Type name is required." }));
      return;
    }
    setIsSaving(true);
    try {
      const updated = await programmerAgentTypesService.update({
        ...type,
        name: editProgrammerAgentTypeName.trim(),
        description: editProgrammerAgentTypeDescription.trim() || null,
      });
      setProgrammerAgentTypes((types) => types.map((item) => item.id === updated.id ? updated : item));
      setEditingProgrammerAgentTypeId("");
      toast.success(t("programmerPortal.agentTypes.updated", { defaultValue: "Agent type updated." }));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentTypes.saveFailed", { defaultValue: "Could not save agent type." }));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleProgrammerAgentType = async (type: ProgrammerAgentType) => {
    setIsSaving(true);
    try {
      const updated = await programmerAgentTypesService.update({ ...type, isActive: !type.isActive });
      setProgrammerAgentTypes((types) => types.map((item) => item.id === updated.id ? updated : item));
      if (!updated.isActive && selectedProgrammerAgentTypeId === updated.id) {
        setSelectedProgrammerAgentTypeId(programmerAgentTypes.find((item) => item.isActive && item.id !== updated.id)?.id ?? "");
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentTypes.saveFailed", { defaultValue: "Could not save agent type." }));
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditProgrammerAgentTypePrice = (price: ProgrammerAgentTypePrice) => {
    setTypeServiceIds([price.vehicleEcuServiceId.toString()]);
    setTypeProgrammerPrice(price.programmerPrice.toString());
    setIsAgentTypePriceOpen(true);
  };

  const handleSaveProgrammerAgentTypePrice = async () => {
    const programmerPrice = Number(typeProgrammerPrice);
    const serviceIds = [...new Set(typeServiceIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
    if (!selectedProgrammerAgentTypeId || serviceIds.length === 0 || !Number.isFinite(programmerPrice) || programmerPrice < 0) {
      toast.error(t("programmerPortal.agentTypes.invalidPrice", { defaultValue: "Choose at least one service and enter valid prices." }));
      return;
    }
    setIsSaving(true);
    try {
      const results = await Promise.allSettled(serviceIds.map((vehicleEcuServiceId) => programmerAgentTypesService.savePrice(selectedProgrammerAgentTypeId, {
        vehicleEcuServiceId,
        programmerPrice,
        isActive: true,
      })));
      const savedPrices = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      const failedCount = results.length - savedPrices.length;
      if (savedPrices.length) {
        setTypePrices((prices) => {
          const next = new Map(prices.map((price) => [price.vehicleEcuServiceId, price]));
          savedPrices.forEach((price) => next.set(price.vehicleEcuServiceId, price));
          return [...next.values()];
        });
      }
      if (failedCount) {
        toast.error(t("programmerPortal.agentTypes.bulkPricePartial", { defaultValue: "Saved {{saved}} of {{total}} service prices. Please retry the failed ones.", saved: savedPrices.length, total: results.length }));
      } else {
        toast.success(t("programmerPortal.agentTypes.bulkPriceSaved", { defaultValue: "Prices saved for {{count}} services.", count: savedPrices.length }));
      }
      setIsAgentTypePriceOpen(false);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentTypes.saveFailed", { defaultValue: "Could not save price." }));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!selectedProgrammerAgentTypeId || (activeSection !== "agentTypes" && activeSection !== "pricing")) {
      setTypePrices([]);
      return;
    }
    let active = true;
    void programmerAgentTypesService.getPrices(selectedProgrammerAgentTypeId)
      .then((prices) => { if (active) setTypePrices(prices); })
      .catch((error: unknown) => { if (active) toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed")); });
    return () => { active = false; };
  }, [selectedProgrammerAgentTypeId, activeSection]);

  useEffect(() => {
    if (activeSection === "agents") {
      void loadProgrammerAgents();
      void programmerAgentTypesService.getMine().then(setProgrammerAgentTypes).catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      });
    }
    if (activeSection === "agentTypes") {
      void programmerAgentTypesService.getMine().then((types) => {
        setProgrammerAgentTypes(types);
        setSelectedProgrammerAgentTypeId((current) => current || types.find((type) => type.isActive)?.id || "");
      }).catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      });
    }
    if (activeSection === "pricing") {
      void Promise.all([
        programmerAgentTypesService.getMine(),
        getMyVehicleEcuLinks(),
      ]).then(async ([types, links]) => {
        setProgrammerAgentTypes(types);
        setSelectedProgrammerAgentTypeId((current) => current || types.find((type) => type.isActive)?.id || "");
        const vehicleIds = [...new Set(links.filter((link) => link.isActive && link.approvalStatus === 1).map((link) => link.vehicleDefinitionId))];
        const mappings = (await Promise.all(vehicleIds.map((id) => getVehicleEcuServices(id)))).flat();
        setMyVehicleServices(mappings.filter((mapping) => mapping.isActive && mapping.approvalStatus === 1));
      }).catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      });
    }
  }, [activeSection, t]);

  useEffect(() => {
    if (!isAgentCreateOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) setIsAgentCreateOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAgentCreateOpen, isSaving]);

  useEffect(() => {
    if (!isAgentTypeCreateOpen && !isAgentTypePriceOpen && !isProgrammerPriceOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) {
        setIsAgentTypeCreateOpen(false);
        setIsAgentTypePriceOpen(false);
        setIsProgrammerPriceOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAgentTypeCreateOpen, isAgentTypePriceOpen, isProgrammerPriceOpen, isSaving]);

  useEffect(() => {
    if (activeSection !== "shopOrders") return;
    let active = true;
    setIsLoadingOrderShops(true);
    void Promise.all([programmerAgentAssignmentsService.getMine(), getShops()])
      .then(([assignments, shops]) => {
        if (!active) return;
        setEcuAgents(assignments);
        setOrderShops(shops);
        setOrderAgentId((current) => current && assignments.some((assignment) => assignment.agentId === current)
          ? current
          : assignments[0]?.agentId ?? "");
        setOrderShopId((current) => current || shops[0]?.id.toString() || "");
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      })
      .finally(() => {
        if (active) setIsLoadingOrderShops(false);
      });
    return () => { active = false; };
  }, [activeSection]);

  useEffect(() => {
    if (activeSection !== "shopOrders" || !orderAgentId) {
      setOrderRequests([]);
      setOrderRequestTotalItems(0);
      return;
    }
    let active = true;
    setIsLoadingOrderRequests(true);
    void programmerAgentAssignmentsService.getOrderRequests(
      orderAgentId,
      agentOrderStatus === "All" ? undefined : agentOrderStatus,
      orderRequestPage,
      50,
    )
      .then((response) => {
        if (!active) return;
        setOrderRequests(response.results);
        setOrderRequestTotalItems(response.totalItems);
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : t("programmerPortal.agentOrders.loadFailed"));
      })
      .finally(() => { if (active) setIsLoadingOrderRequests(false); });
    return () => { active = false; };
  }, [activeSection, orderAgentId, agentOrderStatus, orderRequestPage]);

  useEffect(() => {
    if (activeSection !== "shopOrders" || !orderAgentId) {
      setOrderRequestCounts({ Pending: 0, Approved: 0, Rejected: 0 });
      return;
    }
    let active = true;
    setOrderRequestCounts({ Pending: 0, Approved: 0, Rejected: 0 });
    void Promise.all(([
      "Pending",
      "Approved",
      "Rejected",
    ] as AgentOrderRequestStatus[]).map((status) =>
      programmerAgentAssignmentsService.getOrderRequests(orderAgentId, status, 1, 1),
    ))
      .then(([pending, approved, rejected]) => {
        if (active) setOrderRequestCounts({
          Pending: pending.totalItems,
          Approved: approved.totalItems,
          Rejected: rejected.totalItems,
        });
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : t("programmerPortal.agentOrders.loadFailed"));
      });
    return () => { active = false; };
  }, [activeSection, orderAgentId, orderRequestCountsRefresh]);

  useEffect(() => {
    const shopId = Number(orderShopId);
    if (activeSection !== "shopOrders" || !Number.isInteger(shopId) || shopId <= 0) {
      setOrderShopProducts([]);
      return;
    }
    let active = true;
    setIsLoadingOrderProducts(true);
    void programmerAgentAssignmentsService.getShopProducts(shopId)
      .then((products) => { if (active) setOrderShopProducts(products); })
      .catch((error: unknown) => {
        if (active) {
          setOrderShopProducts([]);
          toast.error(error instanceof Error ? error.message : t("programmerPortal.agentOrders.productsLoadFailed"));
        }
      })
      .finally(() => { if (active) setIsLoadingOrderProducts(false); });
    return () => { active = false; };
  }, [activeSection, orderShopId]);

  const handleAddOrderProduct = () => {
    const productId = Number(orderProductId);
    const item = orderShopProducts.find((product) => (product.productId ?? product.product?.id) === productId);
    if (!item || item.quantity <= 0) return;
    setOrderCart((cart) => ({ ...cart, [productId]: Math.min((cart[productId] ?? 0) + 1, item.quantity) }));
    setOrderProductId("");
  };

  const handleCreateAgentOrder = async () => {
    const shopId = Number(orderShopId);
    const items = Object.entries(orderCart).map(([productId, quantity]) => ({ productId: Number(productId), quantity }));
    if (!orderAgentId || !Number.isInteger(shopId) || shopId <= 0 || !items.length || items.length > 50) {
      toast.error(t("programmerPortal.agentOrders.orderRequired"));
      return;
    }

    setIsSaving(true);
    try {
      await programmerAgentAssignmentsService.createOrderRequest(orderAgentId, { shopId, items });
      const refreshed = await programmerAgentAssignmentsService.getOrderRequests(orderAgentId, "Pending", 1, 50);
      setOrderRequests(refreshed.results);
      setOrderRequestTotalItems(refreshed.totalItems);
      setOrderRequestPage(1);
      setOrderRequestCountsRefresh((version) => version + 1);
      setOrderCart({});
      setIsOrderComposerOpen(false);
      setAgentOrderStatus("Pending");
      toast.success(t("programmerPortal.agentOrders.orderSubmitted"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentOrders.submitFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateEcuAgent = async () => {
    const nameParts = ecuAgentName.trim().split(/\s+/);
    if (nameParts.length < 2 || !ecuAgentPhone.trim() || !ecuAgentEmail.trim() || !selectedProgrammerAgentTypeId) {
      toast.error(t("programmerPortal.agents.required"));
      return;
    }

    setIsSaving(true);
    try {
      const assignment = await programmerAgentAssignmentsService.createMine({
        firstName: nameParts[0],
        lastName: nameParts.slice(1).join(" "),
        phone: ecuAgentPhone.trim(),
        email: ecuAgentEmail.trim(),
        programmerAgentTypeId: selectedProgrammerAgentTypeId,
      });
      setEcuAgents((previous) => [assignment, ...previous.filter((item) => item.id !== assignment.id)]);
      setEcuAgentName("");
      setEcuAgentPhone("");
      setEcuAgentEmail("");
      setIsAgentCreateOpen(false);
      toast.success(t("programmerPortal.agents.created"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateEcuAgent = async () => {
    if (!editingEcuAgent || !editEcuAgentFirstName.trim() || !editEcuAgentLastName.trim() || !editEcuAgentPhone.trim() || !editEcuAgentEmail.trim() || !editEcuAgentTypeId) {
      toast.error(t("programmerPortal.agents.required"));
      return;
    }

    setIsSaving(true);
    try {
      const updated = await programmerAgentAssignmentsService.updateMine(editingEcuAgent.id, {
        firstName: editEcuAgentFirstName.trim(),
        lastName: editEcuAgentLastName.trim(),
        phone: editEcuAgentPhone.trim(),
        email: editEcuAgentEmail.trim(),
        programmerAgentTypeId: editEcuAgentTypeId,
      });
      setEcuAgents((previous) => previous.map((item) => item.id === updated.id ? updated : item));
      setEditingEcuAgent(null);
      toast.success(t("programmerPortal.agents.updated", { defaultValue: "Agent details updated." }));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!languagesState.isLoading && languagesState.languages.length === 0) {
      void dispatch(fetchLanguages());
    }
  }, [dispatch, languagesState.isLoading, languagesState.languages.length]);

  useEffect(() => {
    setSelectedLanguageCode(i18n.resolvedLanguage || i18n.language);
  }, [i18n.language, i18n.resolvedLanguage]);

  useEffect(() => {
    if (openHeaderDropdown !== "language") return;

    const loadLanguagePreference = async () => {
      setIsLanguageLoading(true);
      try {
        const preference = await getUserLanguagePreference();
        if (preference.language) {
          setSelectedLanguageCode(mapApiCodeToI18nCode(preference.language));
        }
      } catch (error) {
        console.error("Failed to load user language preference", error);
      } finally {
        setIsLanguageLoading(false);
      }
    };

    void loadLanguagePreference();
  }, [openHeaderDropdown]);

  const handleLogout = async () => {
    await dispatch(logout());
    navigate("/login", { replace: true });
  };

  const handleSetLanguage = async (languageCode: string) => {
    try {
      setIsLanguageLoading(true);
      const apiLanguageCode = mapI18nCodeToApiCode(languageCode);
      const response = await setUserLanguagePreference(apiLanguageCode);
      const i18nCode = mapApiCodeToI18nCode(response.language || apiLanguageCode);
      await i18n.changeLanguage(i18nCode);
      localStorage.setItem("i18nextLng", i18nCode);
      setSelectedLanguageCode(i18nCode);
      setOpenHeaderDropdown(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    } finally {
      setIsLanguageLoading(false);
    }
  };

  const handleOpenProgrammerNotification = (notification: ProgrammerNotification) => {
    if (notification.type === "EcuServicePaymentSubmitted") {
      setFocusedPaymentId(notification.relatedEntityId ?? undefined);
      navigateToSection("servicePayments");
      return;
    }
    setFocusedOrderId(notification.relatedEntityId ?? undefined);
    navigateToSection("agentOrders");
  };

  const navItems: Array<{ id: ProgrammerSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: "overview", label: t("programmerPortal.nav.overview"), icon: LayoutDashboard },
    { id: "ecu", label: t("programmerPortal.nav.ecu"), icon: Cpu },
    { id: "pricing", label: t("programmerPortal.nav.pricing"), icon: CircleDollarSign },
    { id: "agents", label: t("programmerPortal.nav.agents"), icon: Users },
    { id: "agentTypes", label: t("programmerPortal.nav.agentTypes"), icon: BriefcaseBusiness },
    { id: "agentOrders", label: t("programmerServiceOrders.title", { defaultValue: "ECU service orders" }), icon: ShoppingCart },
    { id: "customerOrders", label: t("programmerPortal.nav.customerOrders", { defaultValue: "My customer orders" }), icon: UserPlus },
    { id: "servicePayments", label: t("programmerPortal.nav.servicePayments", { defaultValue: "Agent payments" }), icon: CreditCard },
    { id: "submissions", label: t("programmerPortal.nav.submissions"), icon: BriefcaseBusiness },
    { id: "report", label: t("programmerPortal.nav.report"), icon: BarChart3 },
  ];
  const mobileNavItems = navItems.filter(({ id }) => ["overview", "ecu", "pricing", "customerOrders", "agentOrders"].includes(id));

  const activeAgentTypePrices = typePrices.filter((price) => price.isActive);
  const agentTypePricesForDisplay = typePrices;
  const selectedAgentType = programmerAgentTypes.find((type) => type.id === selectedProgrammerAgentTypeId);
  const normalizedAgentTypePriceSearch = agentTypePriceSearch.trim().toLocaleLowerCase();
  const filteredAgentTypePrices = normalizedAgentTypePriceSearch
    ? agentTypePricesForDisplay.filter((price) => {
      const mapping = myVehicleServices.find((item) => item.id === price.vehicleEcuServiceId);
      return `${mapping?.vehicleName ?? ""} ${mapping?.ecuManufacturer ?? ""} ${mapping?.ecuModel ?? ""} ${mapping?.serviceName ?? ""}`.toLocaleLowerCase().includes(normalizedAgentTypePriceSearch);
    })
    : agentTypePricesForDisplay;
  const agentTypePriceGroups = Array.from(filteredAgentTypePrices.reduce((groups, price) => {
    const mapping = myVehicleServices.find((item) => item.id === price.vehicleEcuServiceId);
    const key = `${mapping?.vehicleName ?? ""}|${mapping?.ecuManufacturer ?? ""}|${mapping?.ecuModel ?? ""}`;
    const group = groups.get(key) ?? { key, vehicleName: mapping?.vehicleName ?? "", ecuManufacturer: mapping?.ecuManufacturer ?? "", ecuModel: mapping?.ecuModel ?? "", prices: [] as Array<{ price: ProgrammerAgentTypePrice; mapping: VehicleEcuServiceDto | undefined }> };
    group.prices.push({ price, mapping });
    groups.set(key, group);
    return groups;
  }, new Map<string, { key: string; vehicleName: string; ecuManufacturer: string; ecuModel: string; prices: Array<{ price: ProgrammerAgentTypePrice; mapping: VehicleEcuServiceDto | undefined }> }>()).values());
  const agentTypePricePageSize = 50;
  const agentTypePriceTotalPages = Math.max(1, Math.ceil(agentTypePriceGroups.length / agentTypePricePageSize));
  const visibleAgentTypePriceGroups = agentTypePriceGroups.slice((agentTypePricePage - 1) * agentTypePricePageSize, agentTypePricePage * agentTypePricePageSize);
  const getAgentTypePriceToneClass = (key: string) => {
    const hash = key.split("").reduce((total, character) => total + character.charCodeAt(0), 0);
    return [styles.priceToneCyan, styles.priceToneGold, styles.priceToneViolet, styles.priceToneGreen][hash % 4];
  };
  const pricedServiceIds = new Set(activeAgentTypePrices.map((price) => price.vehicleEcuServiceId));
  const availableAgentTypeServices = myVehicleServices.filter((mapping) =>
    !pricedServiceIds.has(mapping.id) || typeServiceIds.includes(mapping.id.toString()),
  );
  const latestProgrammerPrices = new Map<number, EcuProgrammerPricingDto>();
  ecuEntries.forEach((entry) => {
    const current = latestProgrammerPrices.get(entry.vehicleEcuServiceId);
    if (!current || entry.version > current.version) latestProgrammerPrices.set(entry.vehicleEcuServiceId, entry);
  });
  const normalizedProgrammerPriceSearch = programmerPriceSearch.trim().toLocaleLowerCase();
  const availableProgrammerPriceServices = myVehicleServices.filter((mapping) => {
    if (!mapping.isActive || mapping.approvalStatus !== 1) return false;
    const latestPrice = latestProgrammerPrices.get(mapping.id);
    if (latestPrice && latestPrice.status !== 2 && mapping.id !== Number(programmerPriceServiceId)) return false;
    if (!normalizedProgrammerPriceSearch) return true;
    return `${mapping.vehicleName} ${mapping.ecuManufacturer} ${mapping.ecuModel} ${mapping.serviceName}`.toLocaleLowerCase().includes(normalizedProgrammerPriceSearch);
  });

  const currentNavItem = navItems.find((item) => item.id === activeSection);
  const currentTitle = currentNavItem?.label ?? "";
  const CurrentSectionIcon = currentNavItem?.icon;
  const dateLocale = selectedLanguageCode === "am" ? "hy-AM" : selectedLanguageCode === "ru" ? "ru-RU" : "en-US";
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
           <span className={styles.logoMark} role="img" aria-label="PRP Service">
             <span className={styles.logoBrand}><span className={styles.logoPrp}>PRP</span><span className={styles.logoService}>Service</span></span>
           </span>
          <div>
            <span className={styles.eyebrow}>{activeSection === "ecu" ? t("programmerPortal.ecu.pageEyebrow") : t("programmerPortal.eyebrow")}</span>
            <h1>{activeSection === "ecu" ? t("programmerPortal.nav.ecu") : t("programmerPortal.title")}</h1>
            <p>{authUser?.username ? `${t("programmerPortal.loggedAs")}: ${authUser.username}` : ""}</p>
          </div>
        </div>
        <div className={styles.headerProgrammingVisual} aria-label={t("programmerPortal.header.ecuProgramming")}>
          <div className={styles.headerCircuitLine} aria-hidden="true"><span /><span /><span /></div>
          <div className={styles.headerProgrammingChip} aria-hidden="true"><Cpu size={18} /></div>
          <div className={styles.headerProgrammingCopy}>
            <strong>{t("programmerPortal.header.ecuProgramming")}</strong>
            <div className={styles.headerServiceViewport} aria-hidden="true">
              <div className={styles.headerServiceTrack}>
                <span>EURO2</span><span>STAGE 1</span><span>DPF</span><span>EGR</span><span>AdBlue</span><span>IMMO OFF</span><span>POP&amp;BANG</span><span>LAUNCH CONTROL</span>
                <span>EURO2</span><span>STAGE 1</span><span>DPF</span><span>EGR</span><span>AdBlue</span><span>IMMO OFF</span><span>POP&amp;BANG</span><span>LAUNCH CONTROL</span>
              </div>
            </div>
          </div>
          <div className={styles.headerProgrammingPulse} aria-hidden="true" />
        </div>
        <div className={styles.headerActions}>
          <div className={styles.timeInfo}>
            <CalendarDays size={15} aria-hidden="true" />
            <span className={styles.timeLabel}>{t("header.today")}</span>
            <span className={styles.timeValue}>
              {new Intl.DateTimeFormat(dateLocale, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }).format(currentTime)}
            </span>
          </div>
          <ProgrammerNotifications
            accessToken={accessToken}
            onOpenNotification={handleOpenProgrammerNotification}
            onNotificationReceived={() => setNotificationRefreshKey((key) => key + 1)}
          />
          <div className={styles.languageControl} ref={languageRef}>
            <button
              type="button"
              className={styles.languageButton}
              onClick={() => setOpenHeaderDropdown((current) => current === "language" ? null : "language")}
              aria-label={t("header.language")}
              aria-haspopup="menu"
              aria-expanded={openHeaderDropdown === "language"}
            >
              <Languages size={15} aria-hidden="true" />
              <span>{selectedLanguageCode.toUpperCase()}</span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            <Dropdown
              open={openHeaderDropdown === "language"}
              onOpenChange={(open) => setOpenHeaderDropdown(open ? "language" : null)}
              anchorRef={languageRef}
              align="end"
              side="bottom"
              title={t("header.language")}
              contentWidth={260}
              contentClassName={styles.languageDropdown}
            >
              {isLanguageLoading ? (
                <div className={styles.languageLoading}>{t("header.languageLoading")}</div>
              ) : (
                enabledLanguages.map((language) => {
                  const languageCode = mapApiCodeToI18nCode(language.code);
                  const isSelected = selectedLanguageCode === languageCode;
                  return (
                    <button
                      key={language.id}
                      type="button"
                      className={`${styles.languageOption} ${isSelected ? styles.languageOptionSelected : ""}`}
                      onClick={() => void handleSetLanguage(languageCode)}
                      aria-pressed={isSelected}
                    >
                      <span className={styles.languageCode}>{languageCode.toUpperCase()}</span>
                      <span>{language.name}</span>
                      {isSelected && <Check size={17} aria-hidden="true" />}
                    </button>
                  );
                })
              )}
            </Dropdown>
          </div>
          <div className={styles.accountControl} ref={accountRef}>
            <button
              type="button"
              className={styles.accountButton}
              onClick={() => setOpenHeaderDropdown((current) => current === "account" ? null : "account")}
              aria-label={t("header.userMenu")}
              aria-haspopup="menu"
              aria-expanded={openHeaderDropdown === "account"}
              title={authUser?.username || t("header.userMenu")}
            >
              <LogOut size={16} aria-hidden="true" />
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            <Dropdown
              open={openHeaderDropdown === "account"}
              onOpenChange={(open) => setOpenHeaderDropdown(open ? "account" : null)}
              anchorRef={accountRef}
              align="end"
              side="bottom"
              contentWidth={220}
              contentClassName={styles.accountDropdown}
            >
              {authUser?.username && <div className={styles.profileSummary}>{authUser.username}</div>}
              <button
                type="button"
                className={styles.accountDropdownItem}
                onClick={() => {
                  setOpenHeaderDropdown(null);
                  setIsLogoutOpen(true);
                }}
              >
                <LogOut size={16} aria-hidden="true" />
                <span>{t("header.logout")}</span>
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      <div className={`${styles.layout} ${isSidebarCollapsed ? styles.layoutCollapsed : ""}`}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            {!isSidebarCollapsed && <span>{t("programmerPortal.navigation")}</span>}
            <button type="button" onClick={() => setIsSidebarCollapsed((value) => !value)}>
              {isSidebarCollapsed ? "›" : "‹"}
            </button>
          </div>
          <nav>
            {navItems.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" className={activeSection === id ? styles.navActive : ""} onClick={() => navigateToSection(id)}>
                <Icon size={18} />
                {!isSidebarCollapsed && <span>{label}</span>}
              </button>
            ))}
          </nav>
        </aside>

        <section className={styles.content}>
          <div className={styles.sectionHeading}>
            <div className={styles.sectionHeadingIdentity}>
              <span className={styles.eyebrow}>{activeSection === "ecu" ? t("programmerPortal.ecu.pageEyebrow") : t("programmerPortal.workspace")}</span>
              <div className={styles.sectionTitleRow}>
                <span className={styles.sectionTitleIcon} aria-hidden="true">
                  {CurrentSectionIcon && <CurrentSectionIcon size={20} />}
                </span>
                <h2 className={styles.sectionPageHeading}>{currentTitle}</h2>
                <span className={styles.sectionTitleAccent} aria-hidden="true" />
              </div>
            </div>
            <Button variant="secondary" size="small" onClick={() => void loadPageData()} disabled={isLoading}>
              <RefreshCw size={15} />
              {t("common.refresh")}
            </Button>
          </div>

          {isLoading ? (
            <div className={styles.loadingCard}><PrpServiceLoader ariaLabel={t("common.loading")} /></div>
          ) : activeSection === "overview" ? (
            <ProgrammerOverview
              pendingCount={pendingCount}
              approvedCount={approvedCount}
              rejectedCount={rejectedCount}
              ecuEntries={ecuEntries}
              legacyEntryCount={legacyEntries.length}
              formatMoney={formatMoney}
              getStatusClass={statusClass}
              navigateToSection={navigateToSection}
            />
          ) : activeSection === "ecu" ? (
            <div className={styles.ecuWizard}>
               <div className={styles.ecuWorkspaceToolbar}><div className={styles.ecuWorkspaceTabs}>
                  <ProgrammerEcuWorkspaceTabs activeTab={ecuWorkspaceTab} pendingRequestCount={pendingEcuRequestCount} activeVehicleLinkCount={activeVehicleEcuLinks.length} onChange={navigateToEcuWorkspaceTab} />
               </div><Button variant="primary" className={styles.newEcuActionButton} onClick={() => setIsNewEcuDrawerOpen(true)}><Plus size={16} />{t("programmerPortal.ecu.newEcuAction")}</Button></div>
              <div className={styles.ecuWorkspaceIntro}>
                <strong>{t(`programmerPortal.ecu.${ecuWorkspaceTab}IntroTitle`)}</strong>
                <p>{t(`programmerPortal.ecu.${ecuWorkspaceTab}Intro`)}</p>
              </div>
              {ecuWorkspaceTab === "workflow" ? (
              <div className={styles.ecuWizard}>
               <ProgrammerEcuWorkflowProgress activeStep={ecuStep} onChange={setEcuStep} />

              {ecuStep === 1 && (
                 <ProgrammerEcuVehicleStep
                   lookups={lookups}
                   modelOptions={modelOptions}
                   yearOptions={yearOptions}
                   searchText={vehicleSearchText}
                   filtersOpen={areVehicleFiltersOpen}
                   filterCount={activeVehicleFilterCount}
                   brandIds={brandIds}
                   modelIds={modelIds}
                   trimNameIds={trimNameIds}
                   fuelTypeIds={fuelTypeIds}
                   engineIds={engineIds}
                   marketIds={marketIds}
                   driveTypeIds={driveTypeIds}
                   selectedYears={selectedYears}
                   hpMin={hpMin}
                   hpMax={hpMax}
                   results={vehicleResults}
                   selectedVehicles={selectedVehicles}
                   resultPage={vehicleResultPage}
                   totalItems={vehicleTotalItems}
                   searchMessage={vehicleSearchMessage}
                   isSearching={isVehicleSearching}
                   isLookupLoading={isVehicleLookupLoading}
                   onSearchTextChange={setVehicleSearchText}
                   onFiltersToggle={() => setAreVehicleFiltersOpen((open) => !open)}
                   onFilterChange={(filter, values) => {
                     const resetDependentFilters = () => { setTrimNameIds([]); setFuelTypeIds([]); setEngineIds([]); setMarketIds([]); setDriveTypeIds([]); setSelectedYears([]); setHpMin(""); setHpMax(""); };
                     if (filter === "brand") { setBrandIds(values); setModelIds([]); resetDependentFilters(); }
                     else if (filter === "model") { setModelIds(values); resetDependentFilters(); }
                     else if (filter === "year") setSelectedYears(values);
                     else if (filter === "trim") setTrimNameIds(values);
                     else if (filter === "fuel") setFuelTypeIds(values);
                     else if (filter === "engine") setEngineIds(values);
                     else if (filter === "market") setMarketIds(values);
                     else if (filter === "drive") setDriveTypeIds(values);
                   }}
                   onHpChange={(field, value) => field === "min" ? setHpMin(value) : setHpMax(value)}
                   onClear={() => { setVehicleSearchText(""); setBrandIds([]); setModelIds([]); setTrimNameIds([]); setFuelTypeIds([]); setEngineIds([]); setMarketIds([]); setDriveTypeIds([]); setHpMin(""); setHpMax(""); setSelectedYears([]); setVehicleResults([]); setVehicleResultPage(0); setVehicleTotalItems(0); setSelectedVehicles([]); setVehicleSearchMessage(""); }}
                   onSearch={(page) => void handleSearchVehicles(page)}
                   onToggleVehicle={(vehicle) => { setSelectedVehicles((previous) => previous.some((item) => item.id === vehicle.id) ? previous.filter((item) => item.id !== vehicle.id) : [...previous, vehicle]); setVehicleSearchMessage(""); }}
                   onRemoveVehicle={(vehicleId) => setSelectedVehicles((previous) => previous.filter((item) => item.id !== vehicleId))}
                   onNext={() => setEcuStep(2)}
                 />
               )}

                {ecuStep === 2 && (
                  <ProgrammerEcuSelectionStep isLoading={isLoadingVehicleLinks} ecus={ecus} selectedEcuId={selectedEcuId} selectableCount={selectableEcuCount} pendingCount={pendingEcuCount} selectedVehicleCount={selectedVehicleIds.length} approvedLinkCount={selectedEcuApprovedLinkCount} isSaving={isSaving} onEcuChange={setSelectedEcuId} onLink={() => void handleLinkEcu()} onPrevious={() => setEcuStep(1)} />
                )}

                {isSaving && <div className={styles.operationLoader}><PrpServiceLoader ariaLabel={t("common.saving")} /></div>}
              </div>
               ) : ecuWorkspaceTab === "myEcus" ? (
                <div className={styles.ecuRequestWorkspace}>
                   <div className={styles.requestWorkspaceHeader}>
                     <div><span className={styles.eyebrow}>{t("programmerPortal.ecu.myProposals")}</span><h3>{t("programmerPortal.ecu.requestsOverviewTitle", { defaultValue: "Request status overview" })}</h3><p>{t("programmerPortal.ecu.requestsOverview", { defaultValue: "Track everything you submitted for Admin review in one place." })}</p></div>
                     <button type="button" className={styles.requestRefreshButton} onClick={() => void handleRefreshEcuLists()}><RefreshCw size={15} />{t("common.refresh")}</button>
                   </div>
                    <div className={styles.requestSummaryGrid} role="tablist" aria-label={t("programmerPortal.ecu.myProposals")}>
                       <button type="button" role="tab" aria-selected={requestTab === "ecu"} className={`${styles.requestActionCard} ${requestTab === "ecu" ? styles.requestActionCardActive : ""}`} onClick={() => setRequestTab("ecu")}><span className={styles.requestActionIcon}><Cpu size={17} /></span><span className={styles.requestActionBody}><strong>{t("programmerPortal.ecu.ecuRequestsTitle")}</strong><span>{t("programmerPortal.ecu.requestEcuHint", { defaultValue: "ECU proposals sent for review" })}</span></span><span className={styles.requestActionMeta}><strong>{myEcus.length}</strong><span>{t("programmerPortal.ecu.requestCountLabel")}</span></span></button>
                       <button type="button" role="tab" aria-selected={requestTab === "vehicle"} className={`${styles.requestActionCard} ${requestTab === "vehicle" ? styles.requestActionCardActive : ""}`} onClick={() => setRequestTab("vehicle")}><span className={styles.requestActionIcon}><Link2 size={17} /></span><span className={styles.requestActionBody}><strong>{t("programmerPortal.ecu.vehicleLinkRequestsTitle")}</strong><span>{t("programmerPortal.ecu.requestVehicleHint", { defaultValue: "Vehicle–ECU links sent for review" })}</span></span><span className={styles.requestActionMeta}><strong>{vehicleLinkRequests.length}</strong><span>{t("programmerPortal.ecu.requestCountLabel")}</span></span></button>
                       <button type="button" role="tab" aria-selected={requestTab === "service"} className={`${styles.requestActionCard} ${requestTab === "service" ? styles.requestActionCardActive : ""}`} onClick={() => setRequestTab("service")}><span className={styles.requestActionIcon}><BriefcaseBusiness size={17} /></span><span className={styles.requestActionBody}><strong>{t("programmerPortal.ecu.serviceLinkRequestsTitle")}</strong><span>{t("programmerPortal.ecu.requestServiceHint", { defaultValue: "Services sent for approval" })}</span></span><span className={styles.requestActionMeta}><strong>{serviceLinkRequests.length}</strong><span>{t("programmerPortal.ecu.requestCountLabel")}</span></span></button>
                   </div>
                   {requestTab === "ecu" && <article className={`${styles.panel} ${styles.submissionAccent} ${styles.requestPanel}`}>
                      <div className={styles.requestPanelHeader}><div><h3>{t("programmerPortal.ecu.ecuRequestsTitle")}</h3><span>{t("programmerPortal.ecu.requestCountLabel")}</span></div><strong>{myEcus.length}</strong></div>
                    {myEcus.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noProposals")}</div> : (
                       <div className={styles.requestEntryList}>
                        {myEcus.map((ecu) => {
                          const ecuStatus = ecu.isActive ? ecu.approvalStatus : 3;
                          return (
                             <div className={styles.requestEntryCard} key={`my-ecu-${ecu.id}`}>
                               <div className={styles.requestEntryIdentity}>
                                 <div className={styles.requestEntryIcon}><Cpu size={18} /></div>
                                 <div className={styles.requestEntryText}><span className={styles.requestEntryEyebrow}>ECU</span><strong>{ecu.manufacturer} {ecu.model}</strong><small>{[ecu.hardwareNumber && `HW ${ecu.hardwareNumber}`, ecu.softwareNumber && `SW ${ecu.softwareNumber}`].filter(Boolean).join(" · ") || ecu.createdAt.slice(0, 10)}</small></div>
                               </div>
                               <span className={statusClass(ecuStatus)}><StatusIcon status={ecuStatus} />{ecuStatusLabel(ecuStatus, t)}</span>
                               {ecu.approvalStatus === 2 && ecu.rejectionReason && <div className={styles.requestEntryRejection}><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{ecu.rejectionReason}</strong></div>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                   </article>}
                   {requestTab === "vehicle" && <article className={`${styles.panel} ${styles.submissionAccent} ${styles.requestPanel}`}>
                     <div className={styles.requestPanelHeader}><div><h3>{t("programmerPortal.ecu.vehicleLinkRequestsTitle")}</h3><span>{t("programmerPortal.ecu.requestCountLabel")}</span></div><strong>{vehicleLinkRequests.length}</strong></div>
                    {vehicleLinkRequests.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noVehicleLinkRequests")}</div> : (
                       <div className={styles.requestEntryList}>
                        {vehicleLinkRequests.map((link) => {
                          const linkStatus = link.approvalStatus === 1 && !link.isActive ? 3 : link.approvalStatus;
                          return (
                             <div className={styles.requestEntryCard} key={`vehicle-link-request-${link.id}`}>
                               <div className={styles.requestEntryIdentity}>
                                 <div className={styles.requestEntryIcon}><CarFront size={18} /></div>
                                 <div className={styles.requestEntryText}><span className={styles.requestEntryEyebrow}>{link.vehicleName}</span><strong>{link.ecuManufacturer} {link.ecuModel}</strong><small>{[link.hardwareNumber && `HW ${link.hardwareNumber}`, link.softwareNumber && `SW ${link.softwareNumber}`].filter(Boolean).join(" · ") || link.createdAt.slice(0, 10)}</small></div>
                               </div>
                               <span className={statusClass(linkStatus)}><StatusIcon status={linkStatus} />{ecuStatusLabel(linkStatus, t)}</span>
                               {link.approvalStatus === 2 && link.rejectionReason && <div className={styles.requestEntryRejection}><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{link.rejectionReason}</strong></div>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                   </article>}
                   {requestTab === "service" && <article className={`${styles.panel} ${styles.submissionAccent} ${styles.requestPanel}`}>
                     <div className={styles.requestPanelHeader}><div><h3>{t("programmerPortal.ecu.serviceLinkRequestsTitle")}</h3><span>{t("programmerPortal.ecu.requestCountLabel")}</span></div><strong>{serviceLinkRequests.length}</strong></div>
                    {serviceLinkRequests.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noServiceLinkRequests")}</div> : (
                       <div className={styles.requestEntryList}>
                        {serviceLinkRequests.map((mapping) => {
                          const mappingStatus = mapping.approvalStatus === 1 && !mapping.isActive ? 3 : mapping.approvalStatus;
                          return (
                             <div className={styles.requestEntryCard} key={`service-link-request-${mapping.id}`}>
                               <div className={styles.requestEntryIdentity}>
                                 <div className={styles.requestEntryIcon}><BriefcaseBusiness size={18} /></div>
                                 <div className={styles.requestEntryText}><span className={styles.requestEntryEyebrow}>{mapping.vehicleName}</span><strong>{mapping.ecuManufacturer} {mapping.ecuModel}</strong><span className={styles.requestEntryService}>{mapping.serviceName}</span><small>{mapping.createdAt.slice(0, 10)}</small></div>
                               </div>
                               <span className={statusClass(mappingStatus)}><StatusIcon status={mappingStatus} />{ecuStatusLabel(mappingStatus, t)}</span>
                               {mapping.approvalStatus === 2 && mapping.rejectionReason && <div className={styles.requestEntryRejection}><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{mapping.rejectionReason}</strong></div>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                   </article>}
                </div>
              ) : (
                <article className={`${styles.panel} ${styles.submissionAccent}`}>
                  <div className={styles.panelHeader}><h3>{t("programmerPortal.ecu.activeVehicleLinksTitle")}</h3><button type="button" onClick={() => void handleRefreshEcuLists()}><RefreshCw size={15} /> {t("common.refresh")}</button></div>
                  {isLoadingMyVehicleServices ? <div className={styles.lookupLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div> : activeVehicleEcuLinks.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noActiveVehicleLinks")}</div> : (
                    <div className={styles.vehicleLinkList}>
                      {activeVehicleEcuLinks.map((link) => {
                        const allMappings = myVehicleServices.filter((mapping) => mapping.vehicleEcuId === link.id);
                        const mappings = allMappings.filter((mapping) => mapping.isActive && mapping.approvalStatus === 1);
                        const availableServices = services.filter((service) => !allMappings.some((mapping) => mapping.serviceId === service.id));
                        return (
                          <section className={styles.vehicleLinkCard} key={`my-vehicle-ecu-${link.id}`}>
                            <div className={styles.vehicleLinkHeader}>
                               <div className={styles.vehicleLinkIdentity}>
                                 <div className={styles.vehicleLinkVehicleIcon}><CarFront size={18} /></div>
                                 <div className={styles.vehicleLinkIdentityText}>
                                   <span className={styles.vehicleLinkEyebrow}>{t("programmerPortal.ecu.approvedConfiguration", { defaultValue: "Approved configuration" })}</span>
                                   <strong>{link.vehicleName}</strong>
                                   <span className={styles.vehicleLinkEcu}><Cpu size={14} />{link.ecuManufacturer} {link.ecuModel}</span>
                                   <small>{[link.hardwareNumber && `HW ${link.hardwareNumber}`, link.softwareNumber && `SW ${link.softwareNumber}`].filter(Boolean).join(" · ") || link.createdAt.slice(0, 10)}</small>
                                 </div>
                               </div>
                               <div className={styles.vehicleLinkHeaderActions}>
                                 <span className={statusClass(1)}><StatusIcon status={1} />{ecuStatusLabel(1, t)}</span>
                                  <Button className={styles.manageVersionsButton} size="small" variant="secondary" onClick={() => void handleOpenVersionManager(link)}><Cpu size={14} />{t("programmerPortal.ecu.manageVersions")}</Button>
                               </div>
                            </div>
                             {expandedVersionLinkId === link.id && (
                               <div className={styles.vehicleLinkAddServicePanel}>
                                 <div><strong>{t("programmerPortal.ecu.versionsTitle")}</strong><span>{t("programmerPortal.ecu.versionsHint")}</span></div>
                                  {isVersionLoading ? <div className={styles.lookupLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div> : (
                                   <>
                                      {(vehicleVersionsByLink[link.id] ?? []).length === 0 ? <div className={styles.vehicleLinkNotice}>{t("programmerPortal.ecu.noCompatibleVersions")}</div> : <div className={styles.versionList}>{(vehicleVersionsByLink[link.id] ?? []).map((version) => <div className={styles.versionCard} key={version.id}><div><span>{t("programmerPortal.ecu.hardware")}</span><strong>{version.hardwareNumber || "—"}</strong></div><div><span>{t("programmerPortal.ecu.software")}</span><strong>{version.softwareNumber || "—"}</strong></div></div>)}</div>}
                                      <div className={styles.versionAddForm}>
                                        <div className={styles.versionField}><span>{t("programmerPortal.ecu.hardwareHint")}</span><TextField label={t("programmerPortal.ecu.hardware")} value={newVersionHardware} onChange={(event) => setNewVersionHardware(event.target.value)} /></div>
                                        <div className={styles.versionField}><span>{t("programmerPortal.ecu.softwareHint")}</span><TextField label={t("programmerPortal.ecu.software")} value={newVersionSoftware} onChange={(event) => setNewVersionSoftware(event.target.value)} /></div>
                                       <Button variant="secondary" onClick={() => void handleCreateVersion(link)} disabled={isSaving}><Plus size={15} />{t("programmerPortal.ecu.addVersion")}</Button>
                                     </div>
                                     {(ecuVersionsByEcu[link.ecuId] ?? []).length > 0 && (
                                       <div className={styles.vehicleLinkAddService}>
                                         <Select label={t("programmerPortal.ecu.selectVersion")} value={selectedVersionByLink[link.id] ?? ""} onChange={(event) => setSelectedVersionByLink((previous) => ({ ...previous, [link.id]: event.target.value }))}>
                                           <option value="">{t("common.select")}</option>
                                           {(ecuVersionsByEcu[link.ecuId] ?? []).filter((version) => !(vehicleVersionsByLink[link.id] ?? []).some((compatible) => compatible.ecuVersionId === version.id)).map((version) => <option key={version.id} value={version.id}>{[version.hardwareNumber, version.softwareNumber].filter(Boolean).join(" · ")}</option>)}
                                         </Select>
                                         <Button variant="secondary" onClick={() => void handleLinkVersion(link)} disabled={isSaving || !selectedVersionByLink[link.id]}><Link2 size={15} />{t("programmerPortal.ecu.linkVersion")}</Button>
                                       </div>
                                     )}
                                   </>
                                 )}
                               </div>
                             )}
                             <div className={styles.vehicleLinkServices}>
                                <div className={styles.vehicleLinkServicesHeader}>
                                  <div>
                                    <h4>{t("programmerPortal.ecu.linkedServicesTitle", { defaultValue: "Linked services" })}</h4>
                                    <span className={styles.vehicleLinkServicesHint}>{t("programmerPortal.ecu.linkedServicesHint", { defaultValue: "Add or manage the services available for this vehicle and ECU." })}</span>
                                  </div>
                                </div>
                              {mappings.length === 0 && <div className={styles.vehicleLinkNotice}>{t("programmerPortal.ecu.noServicesLinked")}</div>}
                              {mappings.map((mapping) => {
                                return (
                                  <div className={styles.vehicleLinkService} key={mapping.id}>
                                      <div className={styles.vehicleLinkServiceHeader}>
                                        <div><strong>{mapping.serviceName}</strong><small>{mapping.isActive ? t("programmerPortal.servicePrices.active", { defaultValue: "Active" }) : t("programmerPortal.servicePrices.inactive", { defaultValue: "Inactive" })}</small></div>
                                        <span className={`${styles.priceStatusBadge} ${mapping.isActive ? styles.priceStatusActive : styles.priceStatusInactive}`}>{mapping.isActive ? t("programmerPortal.servicePrices.active", { defaultValue: "Active" }) : t("programmerPortal.servicePrices.inactive", { defaultValue: "Inactive" })}</span>
                                      </div>
                                  </div>
                                );
                              })}
                              {availableServices.length > 0 ? (
                                 <div className={styles.vehicleLinkAddServicePanel}>
                                   <div><strong>{t("programmerPortal.ecu.addServiceTitle")}</strong><span>{t("programmerPortal.ecu.addServiceHint")}</span></div>
                                   <div className={styles.vehicleLinkAddService}>
                                      {(vehicleVersionsByLink[link.id] ?? []).length > 0 && <Select label={t("programmerPortal.ecu.selectVersion")} value={serviceVersionSelectionByLink[link.id] ?? ""} onChange={(event) => setServiceVersionSelectionByLink((previous) => ({ ...previous, [link.id]: event.target.value }))}>
                                        <option value="">{t("common.select")}</option>
                                        {(vehicleVersionsByLink[link.id] ?? []).map((version) => <option key={version.ecuVersionId} value={version.ecuVersionId}>{[version.hardwareNumber, version.softwareNumber].filter(Boolean).join(" · ")}</option>)}
                                      </Select>}
                                     <Select label={t("programmerPortal.ecu.selectService")} value={serviceSelectionByLink[link.id] ?? ""} onChange={(event) => setServiceSelectionByLink((previous) => ({ ...previous, [link.id]: event.target.value }))}>
                                       <option value="">{t("common.select")}</option>
                                       {availableServices.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                                     </Select>
                                     <Button variant="secondary" onClick={() => void handleAddServiceToVehicleLink(link)} disabled={isSaving || !serviceSelectionByLink[link.id]}><Plus size={15} />{t("programmerPortal.ecu.proposeService")}</Button>
                                   </div>
                                </div>
                              ) : <div className={styles.vehicleLinkNotice}>{allMappings.length > 0 ? t("programmerPortal.ecu.servicesAlreadyLinked") : t("programmerPortal.ecu.noServicesAvailable")}</div>}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  )}
                </article>
              )}
            </div>
          ) : activeSection === "agents" ? (
            <ProgrammerAgentsSection
              agents={ecuAgents}
              search={ecuAgentSearch}
              onSearchChange={setEcuAgentSearch}
              onCreate={() => setIsAgentCreateOpen(true)}
              onViewOrders={(agent) => { setOrderAgentId(agent.agentId); setOrderRequestPage(1); setIsOrderComposerOpen(false); setAgentOrderStatus("All"); navigateToSection("agentOrders"); }}
              onCreateOrder={(agent) => { setOrderAgentId(agent.agentId); setOrderRequestPage(1); navigateToSection("agentOrders"); }}
              onEdit={(agent) => { setEditingEcuAgent(agent); setEditEcuAgentFirstName(agent.firstName ?? ""); setEditEcuAgentLastName(agent.lastName ?? ""); setEditEcuAgentPhone(agent.phone ?? ""); setEditEcuAgentEmail(agent.email ?? ""); setEditEcuAgentTypeId(agent.programmerAgentTypeId ?? ""); }}
               onViewTypePrices={(agent) => { if (agent.programmerAgentTypeId) { setSelectedProgrammerAgentTypeId(agent.programmerAgentTypeId); setPricingWorkspaceTab("agentTypes"); navigateToSection("pricing"); } }}
            />
            ) : activeSection === "pricing" ? (
              <div className={`${styles.agentsWorkspace} ${styles.agentsAccent} ${styles.servicePricesWorkspace}`}>
                <div className={styles.agentTypeWorkspaceTabs} role="tablist" aria-label={t("programmerPortal.servicePrices.workspaceTabs")}>
                   <button type="button" role="tab" aria-selected={pricingWorkspaceTab === "programmer"} className={pricingWorkspaceTab === "programmer" ? styles.agentTypeWorkspaceTabActive : ""} onClick={() => setPricingWorkspaceTab("programmer")}>
                     <CircleDollarSign className={styles.pricingTabIcon} size={15} />
                    {t("programmerPortal.servicePrices.programmerTab")}
                  </button>
                  <button type="button" role="tab" aria-selected={pricingWorkspaceTab === "agentTypes"} className={pricingWorkspaceTab === "agentTypes" ? styles.agentTypeWorkspaceTabActive : ""} onClick={() => setPricingWorkspaceTab("agentTypes")}>
                     <Users className={styles.pricingTabIcon} size={15} />
                    {t("programmerPortal.servicePrices.agentTypesTab")}
                  </button>
                </div>
                {pricingWorkspaceTab === "programmer" ? (
                   <ProgrammerServicePricesSection pricing={ecuEntries} formatMoney={formatMoney} onAddPrice={openProgrammerPriceDrawer} onEditPrice={(entry) => {
                     const mapping = myVehicleServices.find((item) => item.id === entry.vehicleEcuServiceId);
                     if (mapping) {
                       setProgrammerPriceServiceId(String(mapping.id));
                       handleEditVehicleServicePricing(mapping, entry);
                       setIsProgrammerPriceOpen(true);
                     }
                   }} onTogglePrice={(entry) => void handleToggleProgrammerPrice(entry)} />
                ) : (
                  <article className={`${styles.panel} ${styles.agentTypesPanel}`}>
                    <div className={styles.agentTypeListHeader}>
                      <div className={styles.panelHeader}><h3>{t("programmerPortal.agentTypes.pricesTitle")}</h3><span>{t("programmerPortal.agentTypes.pricesDescription")}</span></div>
                      <Button className={styles.addPriceButton} variant="primary" onClick={() => { setTypeServiceIds([]); setTypeProgrammerPrice(""); setIsAgentTypePriceOpen(true); }} disabled={!selectedProgrammerAgentTypeId}><CircleDollarSign size={16} />{t("programmerPortal.agentTypes.addPrice")}</Button>
                    </div>
                    <div className={styles.priceControlsBar}>
                      <div className={styles.agentTypePriceFilter}>
                        <Select label={t("programmerPortal.agentTypes.selectType", { defaultValue: "Agent type" })} value={selectedProgrammerAgentTypeId} onChange={(event) => { setSelectedProgrammerAgentTypeId(event.target.value); setAgentTypePricePage(1); setTypeServiceIds([]); setTypeProgrammerPrice(""); }}>
                          <option value="">{t("common.select")}</option>
                          {programmerAgentTypes.filter((type) => type.isActive).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                        </Select>
                      </div>
                      <div className={styles.priceSearchRow}>
                        <TextField icon={<Search size={16} />} label={t("programmerPortal.servicePrices.search", { defaultValue: "Search price list" })} value={agentTypePriceSearch} onChange={(event) => { setAgentTypePriceSearch(event.target.value); setAgentTypePricePage(1); }} placeholder={t("programmerPortal.servicePrices.searchPlaceholder", { defaultValue: "Vehicle, ECU or service..." })} />
                      </div>
                       <div className={styles.priceCatalogSummary}>
                         <strong>{agentTypePriceGroups.length}</strong><span>{t("programmerPortal.servicePrices.vehicleGroups", { defaultValue: "vehicle groups" })}</span>
                         <strong>{filteredAgentTypePrices.length}</strong><span>{t("programmerPortal.servicePrices.services", { defaultValue: "services" })}</span>
                       </div>
                    </div>
                    <div className={styles.servicePriceList}>
                       {visibleAgentTypePriceGroups.map((group) => <article className={`${styles.servicePriceGroup} ${getAgentTypePriceToneClass(group.key)}`} key={group.key}>
                        <div className={styles.servicePriceGroupHeader}>
                          <div className={styles.servicePriceIcon}><CarFront size={17} /></div>
                          <div className={styles.servicePriceGroupIdentity}><strong>{group.vehicleName || selectedAgentType?.name}</strong><span><Cpu size={13} />{group.ecuManufacturer} {group.ecuModel}</span></div>
                           <div className={styles.servicePriceGroupStats}><span>{group.prices.length} {t("programmerPortal.servicePrices.services", { defaultValue: "services" })}</span><span>{group.prices.filter(({ price }) => price.isActive).length} {t("programmerPortal.servicePrices.active", { defaultValue: "active" })}</span></div>
                        </div>
                        <div className={styles.servicePriceGroupServices}>
                          {group.prices.map(({ price, mapping }) => <div className={styles.servicePriceServiceRow} key={price.id}>
                             <div className={styles.servicePriceServiceName}><CircleDollarSign size={15} /><strong>{mapping?.serviceName ?? `#${price.vehicleEcuServiceId}`}</strong></div>
                            <div className={styles.servicePriceValues}><div><span>{t("programmerPortal.agentTypes.priceLabel", { defaultValue: "Price" })}</span><strong>{formatMoney(price.programmerPrice)}</strong></div></div>
                             <div className={styles.servicePriceActions}><span className={`${styles.priceStatusBadge} ${price.isActive ? styles.priceStatusActive : styles.priceStatusInactive}`}>{price.isActive ? t("programmerPortal.servicePrices.active") : t("programmerPortal.servicePrices.inactive")}</span><div className={styles.servicePriceActionButtons}><Button className={styles.agentTypePriceEditButton} size="small" variant="primary" onClick={() => handleEditProgrammerAgentTypePrice(price)} disabled={isSaving}><Pencil size={14} />{t("programmerPortal.agentTypes.editPrice", { defaultValue: "Edit price" })}</Button><Button className={styles.agentTypePriceEditButton} size="small" variant="secondary" onClick={() => void handleToggleAgentTypePrice(price)} disabled={isSaving}><Power size={14} />{price.isActive ? t("programmerPortal.servicePrices.deactivate") : t("programmerPortal.servicePrices.activate")}</Button></div></div>
                          </div>)}
                        </div>
                      </article>)}
                       {!agentTypePricesForDisplay.length && <div className={styles.emptyState}>{t("programmerPortal.agentTypes.noPrices", { defaultValue: "No prices configured for this type." })}</div>}
                      {activeAgentTypePrices.length > 0 && !filteredAgentTypePrices.length && <div className={styles.emptyState}>{t("programmerPortal.servicePrices.noSearchResults", { defaultValue: "No prices match your search." })}</div>}
                    </div>
                    {agentTypePriceGroups.length > agentTypePricePageSize && <div className={styles.pricePagination}>
                      <button type="button" onClick={() => setAgentTypePricePage((current) => Math.max(1, current - 1))} disabled={agentTypePricePage === 1}>{t("common.previous", { defaultValue: "Previous" })}</button>
                      <span>{t("common.pageOf", { defaultValue: "Page {{page}} of {{pages}}", page: agentTypePricePage, pages: agentTypePriceTotalPages })}</span>
                      <button type="button" onClick={() => setAgentTypePricePage((current) => Math.min(agentTypePriceTotalPages, current + 1))} disabled={agentTypePricePage === agentTypePriceTotalPages}>{t("common.next", { defaultValue: "Next" })}</button>
                    </div>}
                  </article>
                )}
              </div>
            ) : activeSection === "agentTypes" ? (
             <div className={`${styles.agentsWorkspace} ${styles.agentsAccent} ${styles.agentTypesWorkspace}`}>
               <article className={`${styles.panel} ${styles.agentTypesPanel}`}>
                  <div className={styles.agentTypeListHeader}><div className={styles.panelHeader}><h3>{t("programmerPortal.agentTypes.typesTitle")}</h3><span>{t("programmerPortal.agentTypes.typesDescription")}</span></div><Button variant="primary" onClick={() => setIsAgentTypeCreateOpen(true)}><Plus size={15} />{t("programmerPortal.agentTypes.create", { defaultValue: "Create type" })}</Button></div>
                   <div className={`${styles.agentGrid} ${styles.agentTypeGrid}`}>
                     {programmerAgentTypes.map((type, index) => {
                       const assignedAgentCount = ecuAgents.filter((agent) => agent.programmerAgentTypeId === type.id).length;
                       const toneClass = [styles.agentTypeToneCyan, styles.agentTypeToneGold, styles.agentTypeToneViolet, styles.agentTypeToneGreen][index % 4];
                       return <article className={`${styles.agentCard} ${styles.agentTypeCard} ${toneClass}`} key={type.id}>
                      <div className={`${styles.agentCardHeader} ${styles.agentTypeCardHeader}`}>
                        <div className={styles.agentTypeIdentityBlock}>
                          <div className={styles.agentTypeBadge}><BriefcaseBusiness size={17} /></div>
                          <div className={styles.agentCardIdentity}>
                            <strong>{type.name}</strong>
                            <span>{type.description || t("programmerPortal.agentTypes.noDescription", { defaultValue: "No description" })}</span>
                          </div>
                        </div>
                        <span className={`${styles.agentStatus} ${type.isActive ? styles.agentStatusActive : styles.agentStatusInactive}`}><span />{t(type.isActive ? "common.active" : "common.inactive")}</span>
                      </div>
                      <div className={styles.agentTypeStats}>
                        <div><span>{t("programmerPortal.agentTypes.priceCount", { defaultValue: "Configured prices" })}</span><strong>{type.priceCount}</strong></div>
                        <div><span>{t("programmerPortal.agentTypes.assignedAgents", { defaultValue: "Assigned agents" })}</span><strong>{assignedAgentCount}</strong></div>
                      </div>
                      <div className={styles.agentTypeMeta}>
                        <span>{t("programmerPortal.agentTypes.createdAt", { defaultValue: "Created" })}</span>
                        <strong>{new Date(type.createdAt).toLocaleDateString(i18n.language)}</strong>
                      </div>
                     {editingProgrammerAgentTypeId === type.id ? (
                       <div className={styles.agentTypeEditForm}>
                         <TextField label={t("programmerPortal.agentTypes.name", { defaultValue: "Type name" })} value={editProgrammerAgentTypeName} onChange={(event) => setEditProgrammerAgentTypeName(event.target.value)} />
                         <TextField label={t("programmerPortal.agentTypes.description", { defaultValue: "Description" })} value={editProgrammerAgentTypeDescription} onChange={(event) => setEditProgrammerAgentTypeDescription(event.target.value)} />
                         <div className={styles.agentTypeEditActions}>
                           <Button size="small" variant="secondary" onClick={() => setEditingProgrammerAgentTypeId("")} disabled={isSaving}>{t("common.cancel")}</Button>
                           <Button size="small" variant="primary" onClick={() => void handleSaveProgrammerAgentType(type)} disabled={isSaving || !editProgrammerAgentTypeName.trim()}>{t("common.save", { defaultValue: "Save" })}</Button>
                         </div>
                       </div>
                     ) : (
                        <div className={styles.agentTypeCardActions}>
                          <Button size="small" variant="primary" onClick={() => { setSelectedProgrammerAgentTypeId(type.id); setPricingWorkspaceTab("agentTypes"); navigateToSection("pricing"); }} disabled={!type.isActive}><CircleDollarSign size={14} />{t("programmerPortal.agentTypes.managePrices", { defaultValue: "Manage prices" })}</Button>
                          <div className={styles.agentTypeSecondaryActions}>
                            <Button size="small" variant="secondary" onClick={() => { setEditingProgrammerAgentTypeId(type.id); setEditProgrammerAgentTypeName(type.name); setEditProgrammerAgentTypeDescription(type.description ?? ""); }} disabled={isSaving}>{t("programmerPortal.agentTypes.edit", { defaultValue: "Edit" })}</Button>
                            <Button size="small" variant="secondary" onClick={() => void handleToggleProgrammerAgentType(type)} disabled={isSaving}>{t(type.isActive ? "common.deactivate" : "common.activate", { defaultValue: type.isActive ? "Deactivate" : "Activate" })}</Button>
                          </div>
                       </div>
                     )}
                    </article>;
                     })}
                 </div>
               </article>
             </div>
          ) : activeSection === "agentOrders" ? (
            <ProgrammerAgentOrdersSection
              serviceCatalog={myVehicleServices}
              pricingCatalog={ecuEntries}
              initialAgentId={orderAgentId || undefined}
              initialOrderId={focusedOrderId}
              notificationRefreshKey={notificationRefreshKey}
            />
          ) : activeSection === "customerOrders" ? (
            <ProgrammerCustomerOrdersSection serviceCatalog={myVehicleServices} />
          ) : activeSection === "servicePayments" ? (
            <ProgrammerServicePaymentsSection
              serviceCatalog={myVehicleServices}
              pricingCatalog={ecuEntries}
              initialPaymentId={focusedPaymentId}
              notificationRefreshKey={notificationRefreshKey}
            />
          ) : activeSection === "shopOrders" ? (
            <ProgrammerShopOrdersSection
              agents={ecuAgents}
              isLoadingShops={isLoadingOrderShops}
              isComposerOpen={isOrderComposerOpen}
              agentId={orderAgentId}
              shopId={orderShopId}
              productId={orderProductId}
              shops={orderShops}
              products={orderShopProducts}
              isLoadingProducts={isLoadingOrderProducts}
              cart={orderCart}
              status={agentOrderStatus}
              counts={orderRequestCounts}
              isLoadingRequests={isLoadingOrderRequests}
              requests={orderRequests}
              totalItems={orderRequestTotalItems}
              page={orderRequestPage}
              language={i18n.language}
              onToggleComposer={() => setIsOrderComposerOpen((open) => !open)}
              onAgentChange={(value) => { setOrderAgentId(value); setOrderRequestPage(1); }}
              onShopChange={(value) => { setOrderShopId(value); setOrderProductId(""); setOrderCart({}); }}
              onProductChange={setOrderProductId}
              onAddProduct={handleAddOrderProduct}
              onCartChange={(updater) => setOrderCart(updater)}
              onSubmit={() => void handleCreateAgentOrder()}
              onStatusChange={(value) => { setAgentOrderStatus(value); setOrderRequestPage(1); }}
              onPageChange={setOrderRequestPage}
            />
          ) : activeSection === "submissions" ? (
            <ProgrammerSubmissionsSection
              ecuEntries={ecuEntries}
              legacyEntries={legacyEntries}
              formatMoney={formatMoney}
              getStatusClass={statusClass}
            />
          ) : (
            <ProgrammerFinancialReport />
          )}
        </section>
      </div>

      <nav className={styles.mobileNavigation} aria-label={t("programmerPortal.navigation")}>
        {mobileNavItems.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={activeSection === id ? styles.mobileNavActive : ""} onClick={() => navigateToSection(id)}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
      </nav>

      {isNewEcuDrawerOpen && createPortal(
        <div className={styles.agentDrawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setIsNewEcuDrawerOpen(false); }}>
          <aside className={styles.agentDrawer} role="dialog" aria-modal="true" aria-labelledby="new-ecu-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.agentDrawerHeader}>
              <div className={styles.agentDrawerIcon}><Plus size={20} /></div>
              <div><h2 id="new-ecu-title">{t("programmerPortal.ecu.bulkTitle")}</h2><p>{t("programmerPortal.ecu.bulkDescription")}</p></div>
              <button type="button" className={styles.agentDrawerClose} onClick={() => setIsNewEcuDrawerOpen(false)} disabled={isSaving} aria-label={t("common.close", { defaultValue: "Close" })}><X size={18} /></button>
            </div>
            <div className={styles.agentDrawerBody}>
              <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.newEcuApprovalHint")}</div>
              <div className={styles.newEcuDraftList}>{newEcuDrafts.map((draft, index) => <div className={styles.newEcuDraftRow} key={draft.id}>
                <span className={styles.newEcuDraftNumber}>{index + 1}</span>
                <TextField label={t("programmerPortal.ecu.manufacturer")} value={draft.manufacturer} onChange={(event) => setNewEcuDrafts((previous) => previous.map((item) => item.id === draft.id ? { ...item, manufacturer: event.target.value } : item))} disabled={isSaving} />
                <TextField label={t("programmerPortal.ecu.model")} value={draft.model} onChange={(event) => setNewEcuDrafts((previous) => previous.map((item) => item.id === draft.id ? { ...item, model: event.target.value } : item))} disabled={isSaving} />
                <button type="button" className={styles.newEcuRemoveButton} onClick={() => setNewEcuDrafts((previous) => previous.length > 1 ? previous.filter((item) => item.id !== draft.id) : previous)} disabled={isSaving || newEcuDrafts.length === 1} aria-label={t("programmerPortal.ecu.bulkRemoveRow")}><Trash2 size={16} /></button>
              </div>)}</div>
              <button type="button" className={styles.newEcuAddRowButton} onClick={() => setNewEcuDrafts((previous) => [...previous, createNewEcuDraft()])} disabled={isSaving}><Plus size={16} />{t("programmerPortal.ecu.bulkAddRow")}</button>
              <div className={styles.bulkEcuSubmit}><Button variant="primary" onClick={() => void handleSubmitBulkEcus()} disabled={isSaving || newEcuDrafts.some((draft) => !draft.manufacturer.trim() || !draft.model.trim())}><Send size={16} />{isSaving ? t("common.saving") : t("programmerPortal.ecu.bulkSubmit", { count: newEcuDrafts.length })}</Button></div>
            </div>
          </aside>
        </div>,
        document.body,
      )}

      {isProgrammerPriceOpen && createPortal(
        <div className={styles.agentDrawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setIsProgrammerPriceOpen(false); }}>
          <aside className={styles.agentDrawer} role="dialog" aria-modal="true" aria-labelledby="programmer-price-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.agentDrawerHeader}>
              <div className={styles.agentDrawerIcon}><CircleDollarSign size={20} /></div>
              <div><h2 id="programmer-price-title">{t("programmerPortal.servicePrices.addPriceTitle", { defaultValue: "Add programmer price" })}</h2><p>{t("programmerPortal.servicePrices.addPriceDescription", { defaultValue: "Add a price for an approved vehicle–ECU service." })}</p></div>
              <button type="button" className={styles.agentDrawerClose} onClick={() => setIsProgrammerPriceOpen(false)} disabled={isSaving} aria-label={t("common.close", { defaultValue: "Close" })}><X size={18} /></button>
            </div>
            <div className={styles.agentDrawerBody}>
              <TextField icon={<Search size={16} />} label={t("programmerPortal.servicePrices.search", { defaultValue: "Search price list" })} value={programmerPriceSearch} onChange={(event) => setProgrammerPriceSearch(event.target.value)} placeholder={t("programmerPortal.servicePrices.searchPlaceholder", { defaultValue: "Vehicle, ECU or service..." })} />
              <Select label={t("programmerPortal.servicePrices.selectService", { defaultValue: "Approved vehicle–ECU service" })} value={programmerPriceServiceId} onChange={(event) => { const id = event.target.value; setProgrammerPriceServiceId(id); const mapping = myVehicleServices.find((item) => item.id === Number(id)); if (mapping) handleEditVehicleServicePricing(mapping); }}>
                <option value="">{t("common.select")}</option>
                {availableProgrammerPriceServices.map((mapping) => <option key={mapping.id} value={mapping.id}>{mapping.vehicleName} · {mapping.ecuManufacturer} {mapping.ecuModel} · {mapping.serviceName}</option>)}
              </Select>
              {!availableProgrammerPriceServices.length && <div className={styles.emptyState}>{t("programmerPortal.servicePrices.noAvailableServices", { defaultValue: "All approved services already have a price." })}</div>}
              {programmerPriceServiceId && (
                <div className={styles.vehicleLinkPriceForm}>
                  <TextField label={t("programmerPortal.pricing.programmerPrice")} type="number" min="0" step="0.01" value={vehicleServicePriceDrafts[Number(programmerPriceServiceId)]?.programmerPrice ?? ""} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [Number(programmerPriceServiceId)]: { ...(previous[Number(programmerPriceServiceId)] ?? { programmerPrice: "", sellingPrice: "", notes: "" }), programmerPrice: event.target.value } }))} />
                  <TextField label={t("programmerPortal.pricing.sellingPrice")} type="number" min="0" step="0.01" value={vehicleServicePriceDrafts[Number(programmerPriceServiceId)]?.sellingPrice ?? ""} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [Number(programmerPriceServiceId)]: { ...(previous[Number(programmerPriceServiceId)] ?? { programmerPrice: "", sellingPrice: "", notes: "" }), sellingPrice: event.target.value } }))} />
                  <TextField label={t("programmerPortal.pricing.notes")} value={vehicleServicePriceDrafts[Number(programmerPriceServiceId)]?.notes ?? ""} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [Number(programmerPriceServiceId)]: { ...(previous[Number(programmerPriceServiceId)] ?? { programmerPrice: "", sellingPrice: "", notes: "" }), notes: event.target.value } }))} />
                </div>
              )}
            </div>
            <div className={styles.agentDrawerFooter}>
              <Button variant="secondary" onClick={() => setIsProgrammerPriceOpen(false)} disabled={isSaving}>{t("common.cancel")}</Button>
              <Button variant="primary" onClick={() => void saveProgrammerPriceFromCatalog()} disabled={isSaving || !programmerPriceServiceId || !vehicleServicePriceDrafts[Number(programmerPriceServiceId)]?.programmerPrice.trim() || !vehicleServicePriceDrafts[Number(programmerPriceServiceId)]?.sellingPrice.trim()}><Send size={16} />{t("programmerPortal.servicePrices.savePrice", { defaultValue: "Save price" })}</Button>
            </div>
          </aside>
        </div>,
        document.body,
      )}

      {isAgentTypePriceOpen && createPortal(
        <div className={styles.agentDrawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setIsAgentTypePriceOpen(false); }}>
          <aside className={styles.agentDrawer} role="dialog" aria-modal="true" aria-labelledby="programmer-agent-type-price-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.agentDrawerHeader}>
              <div className={styles.agentDrawerIcon}><CircleDollarSign size={20} /></div>
              <div className={styles.agentDrawerHeading}>
                <span>{t("programmerPortal.agentTypes.pricesTab")}</span>
                <h2 id="programmer-agent-type-price-title">{t("programmerPortal.agentTypes.addPrice")}</h2>
              </div>
              <button type="button" className={styles.agentDrawerClose} onClick={() => setIsAgentTypePriceOpen(false)} disabled={isSaving} aria-label={t("common.close")}><X size={18} /></button>
            </div>
            <div className={styles.agentDrawerBody}>
              <p className={styles.agentDrawerDescription}>{t("programmerPortal.agentTypes.priceDrawerDescription")}</p>
              <Select label={t("programmerPortal.agentTypes.selectType", { defaultValue: "Agent type" })} value={selectedProgrammerAgentTypeId} onChange={(event) => { setSelectedProgrammerAgentTypeId(event.target.value); setTypeServiceIds([]); setTypeProgrammerPrice(""); }}>
                <option value="">{t("common.select")}</option>
                {programmerAgentTypes.filter((type) => type.isActive).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </Select>
              <MultiSelect
                label={t("programmerPortal.agentTypes.selectService", { defaultValue: "Vehicle ECU service" })}
                value={typeServiceIds}
                onChange={setTypeServiceIds}
                options={availableAgentTypeServices.map((mapping) => ({ value: mapping.id.toString(), label: `${mapping.vehicleName} · ${mapping.ecuManufacturer} ${mapping.ecuModel} · ${mapping.serviceName}` }))}
                searchable
                closeOnSelect
                dropdownMaxHeight={480}
                searchPlaceholder={t("programmerPortal.agentTypes.searchServices", { defaultValue: "Search ECU services..." })}
                placeholder={t("programmerPortal.agentTypes.selectServicesPlaceholder", { defaultValue: "Select one or more services" })}
              />
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.pricing.programmerPrice")} type="number" min="0" step="0.01" value={typeProgrammerPrice} onChange={(event) => setTypeProgrammerPrice(event.target.value)} />
            </div>
            <div className={styles.agentDrawerFooter}>
              <Button variant="secondary" onClick={() => setIsAgentTypePriceOpen(false)} disabled={isSaving}>{t("common.cancel")}</Button>
              <Button variant="primary" onClick={() => void handleSaveProgrammerAgentTypePrice()} disabled={isSaving || !selectedProgrammerAgentTypeId || !typeServiceIds.length}><Send size={16} />{t("programmerPortal.agentTypes.savePrice")}</Button>
            </div>
          </aside>
        </div>,
        document.body,
      )}
      {isAgentTypeCreateOpen && createPortal(
        <div className={styles.agentDrawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setIsAgentTypeCreateOpen(false); }}>
          <aside className={styles.agentDrawer} role="dialog" aria-modal="true" aria-labelledby="programmer-agent-type-create-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.agentDrawerHeader}>
              <div className={styles.agentDrawerIcon}><Plus size={20} /></div>
              <div className={styles.agentDrawerHeading}>
                <span>{t("programmerPortal.agentTypes.typesTab")}</span>
                <h2 id="programmer-agent-type-create-title">{t("programmerPortal.agentTypes.create")}</h2>
              </div>
              <button type="button" className={styles.agentDrawerClose} onClick={() => setIsAgentTypeCreateOpen(false)} disabled={isSaving} aria-label={t("common.close")}><X size={18} /></button>
            </div>
            <div className={styles.agentDrawerBody}>
              <p className={styles.agentDrawerDescription}>{t("programmerPortal.agentTypes.createDescription")}</p>
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agentTypes.name", { defaultValue: "Type name" })} value={newProgrammerAgentTypeName} onChange={(event) => setNewProgrammerAgentTypeName(event.target.value)} autoFocus />
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agentTypes.description", { defaultValue: "Description" })} value={newProgrammerAgentTypeDescription} onChange={(event) => setNewProgrammerAgentTypeDescription(event.target.value)} />
            </div>
            <div className={styles.agentDrawerFooter}>
              <Button variant="secondary" onClick={() => setIsAgentTypeCreateOpen(false)} disabled={isSaving}>{t("common.cancel")}</Button>
              <Button variant="primary" onClick={() => void handleCreateProgrammerAgentType()} disabled={isSaving || !newProgrammerAgentTypeName.trim()}><Plus size={16} />{t("programmerPortal.agentTypes.create")}</Button>
            </div>
          </aside>
        </div>,
        document.body,
      )}
      {isAgentCreateOpen && createPortal(
        <div className={styles.agentDrawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setIsAgentCreateOpen(false); }}>
          <aside className={styles.agentDrawer} role="dialog" aria-modal="true" aria-labelledby="programmer-agent-create-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.agentDrawerHeader}>
              <div className={styles.agentDrawerIcon}><UserPlus size={20} /></div>
              <div className={styles.agentDrawerHeading}>
                <span>{t("programmerPortal.nav.agents")}</span>
                <h2 id="programmer-agent-create-title">{t("programmerPortal.agents.create")}</h2>
              </div>
              <button type="button" className={styles.agentDrawerClose} onClick={() => setIsAgentCreateOpen(false)} disabled={isSaving} aria-label={t("common.close")}><X size={18} /></button>
            </div>
            <div className={styles.agentDrawerBody}>
              <p className={styles.agentDrawerDescription}>{t("programmerPortal.agents.createDescription")}</p>
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agents.fullName")} value={ecuAgentName} onChange={(event) => setEcuAgentName(event.target.value)} placeholder={t("programmerPortal.agents.fullNamePlaceholder")} autoComplete="name" autoFocus />
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agents.phone")} type="tel" value={ecuAgentPhone} onChange={(event) => setEcuAgentPhone(event.target.value)} placeholder="+374 00 000 000" autoComplete="tel" />
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agents.email")} type="email" value={ecuAgentEmail} onChange={(event) => setEcuAgentEmail(event.target.value)} placeholder="agent@example.com" autoComplete="email" />
              <Select label={t("programmerPortal.agents.type", { defaultValue: "Programmer agent type" })} value={selectedProgrammerAgentTypeId} onChange={(event) => setSelectedProgrammerAgentTypeId(event.target.value)}>
                <option value="">{t("common.select")}</option>
                {programmerAgentTypes.filter((type) => type.isActive).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </Select>
              {!programmerAgentTypes.some((type) => type.isActive) && <p role="alert">{t("programmerPortal.agents.createTypeFirst", { defaultValue: "Create an active agent type before creating an agent." })}</p>}
              <div className={styles.agentInvitationHint}><Info size={16} /><span>{t("programmerPortal.agents.invitationHint")}</span></div>
            </div>
            <div className={styles.agentDrawerFooter}>
              <Button variant="secondary" onClick={() => setIsAgentCreateOpen(false)} disabled={isSaving}>{t("common.cancel")}</Button>
              <Button variant="primary" onClick={() => void handleCreateEcuAgent()} disabled={isSaving || !ecuAgentName.trim() || !ecuAgentPhone.trim() || !ecuAgentEmail.trim() || !selectedProgrammerAgentTypeId}><UserPlus size={16} />{t(isSaving ? "programmerPortal.agents.creating" : "programmerPortal.agents.createButton")}</Button>
            </div>
          </aside>
        </div>,
        document.body,
      )}
      {editingEcuAgent && createPortal(
        <div className={styles.agentDrawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setEditingEcuAgent(null); }}>
          <aside className={styles.agentDrawer} role="dialog" aria-modal="true" aria-labelledby="programmer-agent-edit-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.agentDrawerHeader}>
              <div className={styles.agentDrawerIcon}><Pencil size={20} /></div>
              <div className={styles.agentDrawerHeading}>
                <span>{t("programmerPortal.nav.agents")}</span>
                <h2 id="programmer-agent-edit-title">{t("programmerPortal.agents.editTitle", { defaultValue: "Edit agent" })}</h2>
              </div>
              <button type="button" className={styles.agentDrawerClose} onClick={() => setEditingEcuAgent(null)} disabled={isSaving} aria-label={t("common.close")}><X size={18} /></button>
            </div>
            <div className={styles.agentDrawerBody}>
              <p className={styles.agentDrawerDescription}>{t("programmerPortal.agents.editDescription", { defaultValue: "Update the agent contact details and assigned type." })}</p>
              <TextField className={styles.agentDrawerField} label={t("agents.info.firstName")} value={editEcuAgentFirstName} onChange={(event) => setEditEcuAgentFirstName(event.target.value)} autoComplete="given-name" autoFocus />
              <TextField className={styles.agentDrawerField} label={t("agents.info.lastName")} value={editEcuAgentLastName} onChange={(event) => setEditEcuAgentLastName(event.target.value)} autoComplete="family-name" />
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agents.phone")} type="tel" value={editEcuAgentPhone} onChange={(event) => setEditEcuAgentPhone(event.target.value)} autoComplete="tel" />
              <TextField className={styles.agentDrawerField} label={t("programmerPortal.agents.email")} type="email" value={editEcuAgentEmail} onChange={(event) => setEditEcuAgentEmail(event.target.value)} autoComplete="email" />
              <Select label={t("programmerPortal.agents.type", { defaultValue: "Programmer agent type" })} value={editEcuAgentTypeId} onChange={(event) => setEditEcuAgentTypeId(event.target.value)}>
                <option value="">{t("common.select")}</option>
                {programmerAgentTypes.filter((type) => type.isActive || type.id === editingEcuAgent.programmerAgentTypeId).map((type) => <option key={type.id} value={type.id}>{type.name}{type.isActive ? "" : ` (${t("common.inactive")})`}</option>)}
              </Select>
            </div>
            <div className={styles.agentDrawerFooter}>
              <Button variant="secondary" onClick={() => setEditingEcuAgent(null)} disabled={isSaving}>{t("common.cancel")}</Button>
              <Button variant="primary" onClick={() => void handleUpdateEcuAgent()} disabled={isSaving || !editEcuAgentFirstName.trim() || !editEcuAgentLastName.trim() || !editEcuAgentPhone.trim() || !editEcuAgentEmail.trim() || !editEcuAgentTypeId}>{t(isSaving ? "common.saving" : "common.save")}</Button>
            </div>
          </aside>
        </div>,
        document.body,
      )}
      <ConfirmationModal open={isLogoutOpen} onOpenChange={setIsLogoutOpen} title={t("header.logout")} description={t("programmerPortal.confirmLogout")} confirmText={t("header.logout")} cancelText={t("common.cancel")} onConfirm={() => void handleLogout()} />
    </main>
  );

};
