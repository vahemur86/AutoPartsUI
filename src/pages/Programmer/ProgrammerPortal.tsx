import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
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
  CircleAlert,
  CircleMinus,
  Cpu,
  Globe,
  Info,
  Search,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Clock3,
  XCircle,
  Users,
  UserPlus,
  ShoppingCart,
  ClipboardList,
  Link2,
  ChevronDown,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import { logout } from "@/store/slices/authSlice";
import { Button, ConfirmationModal, MultiSelect, Select, TextField } from "@/ui-kit";
import {
  getMyEcuPricing,
  getMyEcus,
  getMyVehicleEcuLinks,
  getVehicleEcuLinks,
  getVehicleEcuServices,
  createEcu,
  linkVehicleEcu,
  linkVehicleEcuService,
  searchEcus,
  submitEcuProgrammerPricing,
} from "@/services/ecu";
import {
  getMyProgrammingPricing,
  getProgrammingServices,
  getFilteredVehicleDefinitionLookups,
  getVehicleDefinitionLookups,
  searchVehicleDefinitions,
} from "@/services/settings/programmingPricing";
import type { EcuDto, EcuProgrammerPricingDto, VehicleEcuDto, VehicleEcuServiceDto } from "@/types/ecu";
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
import styles from "./ProgrammerPortal.module.css";
import { ProgrammerNotifications } from "./ProgrammerNotifications";
import { ProgrammerFinancialReport } from "./ProgrammerFinancialReport";
import { ProgrammerServiceOrders } from "./ProgrammerServiceOrders";
import type { ProgrammerNotification } from "@/services/programmerServiceOrders";

type ProgrammerSection = "overview" | "settings" | "agents" | "agentOrders" | "servicePayments" | "shopOrders" | "submissions" | "report";
type EcuMode = "existing" | "propose";

const programmerSectionPaths: Record<ProgrammerSection, string> = {
  overview: "overview",
  settings: "settings",
  agents: "agents",
  agentOrders: "orders",
  servicePayments: "payments",
  shopOrders: "shop-orders",
  submissions: "submissions",
  report: "reports",
};

const getProgrammerSection = (pathname: string): ProgrammerSection => {
  const sectionPath = pathname.replace(/^\/programmer\/?/, "").split("/")[0];
  const section = (Object.entries(programmerSectionPaths) as Array<[ProgrammerSection, string]>)
    .find(([, path]) => path === sectionPath)?.[0];

  return section ?? "overview";
};

type VehicleServicePriceDraft = {
  programmerPrice: string;
  sellingPrice: string;
  notes: string;
};

const statusLabels: Record<number, string> = {
  0: "Submitted",
  1: "Approved",
  2: "Rejected",
  3: "Inactive",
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

type EcuProposalFieldProps = {
  id: string;
  label: string;
  info: string;
  infoAction: string;
  children: ReactNode;
};

const EcuProposalField = ({ id, label, info, infoAction, children }: EcuProposalFieldProps) => (
  <div className={styles.ecuProposalField}>
    <div className={styles.ecuFieldLabelRow}>
      <label className={styles.ecuFieldLabel} htmlFor={id}>{label}</label>
      <details className={styles.ecuFieldInfo}>
        <summary aria-label={infoAction}><Info size={15} aria-hidden="true" /></summary>
        <span className={styles.ecuFieldInfoText}>{info}</span>
      </details>
    </div>
    {children}
  </div>
);

const formatMoney = (value: number | null | undefined) =>
  value == null ? "—" : `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AMD`;

export const ProgrammerPortal = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.token);

  const [focusedOrderId, setFocusedOrderId] = useState<string | undefined>();
  const [focusedPaymentId, setFocusedPaymentId] = useState<string | undefined>();
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);
  const [ecuWorkspaceTab, setEcuWorkspaceTab] = useState<"workflow" | "newEcu" | "myEcus" | "vehicleLinks">("workflow");
  const [settingsTab, setSettingsTab] = useState<"ecu" | "agentTypes">("ecu");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingVehicleLinks, setIsLoadingVehicleLinks] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const activeSection = getProgrammerSection(location.pathname);
  const navigateToSection = (section: ProgrammerSection) => {
    navigate(`/programmer/${programmerSectionPaths[section]}`);
  };

  useEffect(() => {
    if (location.pathname === "/programmer" || location.pathname === "/programmer/") {
      navigate("/programmer/overview", { replace: true });
    }
  }, [location.pathname, navigate]);

  const [lookups, setLookups] = useState<VehicleDefinitionLookups>({ brands: [], models: [], trimNames: [], fuelTypes: [], engines: [], markets: [], driveTypes: [], years: [] });
  const [services, setServices] = useState<ProgrammingServiceItem[]>([]);
  const [legacyEntries, setLegacyEntries] = useState<ProgrammingPricingEntry[]>([]);
  const [ecuEntries, setEcuEntries] = useState<EcuProgrammerPricingDto[]>([]);
  const [myEcus, setMyEcus] = useState<EcuDto[]>([]);
  const [myVehicleEcuLinks, setMyVehicleEcuLinks] = useState<VehicleEcuDto[]>([]);
  const [myVehicleServices, setMyVehicleServices] = useState<VehicleEcuServiceDto[]>([]);
  const [serviceSelectionByLink, setServiceSelectionByLink] = useState<Record<number, string>>({});
  const [vehicleServicePriceDrafts, setVehicleServicePriceDrafts] = useState<Record<number, VehicleServicePriceDraft>>({});
  const [editingVehicleServiceId, setEditingVehicleServiceId] = useState<number | null>(null);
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

  const [ecuMode, setEcuMode] = useState<EcuMode>("existing");
  const [ecuStep, setEcuStep] = useState<1 | 2 | 3>(1);
  const [selectedEcuId, setSelectedEcuId] = useState("");
  const [ecuManufacturer, setEcuManufacturer] = useState("");
  const [ecuModel, setEcuModel] = useState("");
  const [hardwareNumber, setHardwareNumber] = useState("");
  const [softwareNumber, setSoftwareNumber] = useState("");
  const [ecuDescription, setEcuDescription] = useState("");
  const [bulkEcuManufacturer, setBulkEcuManufacturer] = useState("");
  const [bulkEcuModel, setBulkEcuModel] = useState("");
  const [bulkEcuRows, setBulkEcuRows] = useState<Array<{ id: string; hardwareNumber: string; softwareNumber: string }>>([{ id: `${Date.now()}-initial`, hardwareNumber: "", softwareNumber: "" }]);
  const [bulkEcuErrors, setBulkEcuErrors] = useState<Record<string, string>>({});

  const [vehicleLinks, setVehicleLinks] = useState<VehicleEcuDto[]>([]);
  const [vehicleServices, setVehicleServices] = useState<VehicleEcuServiceDto[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [programmerPrice, setProgrammerPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [notes, setNotes] = useState("");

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

  useEffect(() => {
    void loadPageData();
  }, [currentApiLanguage]);

  useEffect(() => {
    if (activeSection !== "settings" || settingsTab !== "ecu" || ecuWorkspaceTab !== "workflow") {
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
  }, [activeSection, settingsTab, ecuWorkspaceTab, brandIds, modelIds, trimNameIds, fuelTypeIds, engineIds, marketIds, driveTypeIds, selectedYears, hpMin, hpMax, currentApiLanguage, t]);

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
      setVehicleServices([]);
      setIsLoadingVehicleLinks(false);
      return;
    }
    setIsLoadingVehicleLinks(true);
    void Promise.all(selectedVehicleIds.map(async (id) => {
      const [links, mappings] = await Promise.all([getVehicleEcuLinks(id), getVehicleEcuServices(id)]);
      return { links, mappings };
    }))
      .then((items) => {
        setVehicleLinks(items.flatMap((item) => item.links));
        setVehicleServices(items.flatMap((item) => item.mappings));
      })
      .catch((error: unknown) => {
        setVehicleLinks([]);
        setVehicleServices([]);
        toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.loadVehicleLinksFailed"));
      }).finally(() => setIsLoadingVehicleLinks(false));
  }, [selectedVehicleIds.join(",")]);

  const pendingCount = ecuEntries.filter((entry) => entry.status === 0).length;
  const approvedCount = ecuEntries.filter((entry) => entry.status === 1).length;
  const rejectedCount = ecuEntries.filter((entry) => entry.status === 2).length;
  const vehicleLinkRequests = myVehicleEcuLinks.filter((link) => !link.isActive || link.approvalStatus !== 1);
  const serviceLinkRequests = myVehicleServices.filter((mapping) => !mapping.isActive || mapping.approvalStatus !== 1);
  const activeVehicleEcuLinks = myVehicleEcuLinks.filter((link) => link.isActive && link.approvalStatus === 1);
  const pendingEcuRequestCount = myEcus.filter((ecu) => ecu.approvalStatus === 0).length +
    vehicleLinkRequests.filter((link) => link.approvalStatus === 0).length +
    serviceLinkRequests.filter((mapping) => mapping.approvalStatus === 0).length;
  const selectedEcuApprovedLinkCount = selectedVehicleIds.filter((id) => vehicleLinks.some((item) => item.vehicleDefinitionId === id && item.ecuId === Number(selectedEcuId) && item.isActive && item.approvalStatus === 1)).length;
  const selectedServiceReadyMappings = selectedVehicleIds.map((id) => {
    const link = vehicleLinks.find((item) => item.vehicleDefinitionId === id && item.ecuId === Number(selectedEcuId) && item.isActive && item.approvalStatus === 1);
    return vehicleServices.find((mapping) => mapping.vehicleEcuId === link?.id && mapping.serviceId === Number(selectedServiceId) && mapping.isActive && mapping.approvalStatus === 1);
  }).filter((mapping): mapping is VehicleEcuServiceDto => Boolean(mapping));
  const isBulkPricingReady = selectedVehicleIds.length > 0 && selectedServiceReadyMappings.length === selectedVehicleIds.length;

  const loadVehicleServicesForLinks = async (links: VehicleEcuDto[]) => {
    const vehicleIds = [...new Set(links.map((link) => link.vehicleDefinitionId))];
    const serviceGroups = await Promise.all(vehicleIds.map((id) => getVehicleEcuServices(id)));
    const linkIds = new Set(links.map((link) => link.id));
    return serviceGroups.flat().filter((mapping) => linkIds.has(mapping.vehicleEcuId));
  };

  const handleRefreshEcuLists = async () => {
    setIsLoadingMyVehicleServices(true);
    try {
      const [ecuProposals, vehicleLinks] = await Promise.all([getMyEcus(), getMyVehicleEcuLinks()]);
      const serviceMappings = await loadVehicleServicesForLinks(vehicleLinks);
      setMyEcus(ecuProposals);
      setMyVehicleEcuLinks(vehicleLinks);
      setMyVehicleServices(serviceMappings);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
    } finally {
      setIsLoadingMyVehicleServices(false);
    }
  };

  useEffect(() => {
    if (activeSection === "settings" && settingsTab === "ecu" && (ecuWorkspaceTab === "myEcus" || ecuWorkspaceTab === "vehicleLinks" || ecuWorkspaceTab === "newEcu")) {
      void handleRefreshEcuLists();
    }
  }, [activeSection, settingsTab, ecuWorkspaceTab]);

  const handleCreateEcu = async () => {
    if (!ecuManufacturer.trim() || !ecuModel.trim()) {
      toast.error(t("programmerPortal.ecu.required"));
      return;
    }

    setIsSaving(true);
    try {
      const created = await createEcu({
        manufacturer: ecuManufacturer,
        model: ecuModel,
        hardwareNumber: hardwareNumber.trim().toUpperCase() || undefined,
        softwareNumber: softwareNumber.trim().toUpperCase() || undefined,
        description: ecuDescription.trim() || undefined,
      });
      setEcuManufacturer("");
      setEcuModel("");
      setHardwareNumber("");
      setSoftwareNumber("");
      setEcuDescription("");
      setEcus((previous) => previous.some((ecu) => ecu.id === created.id) ? previous : [...previous, created]);
      setMyEcus((previous) => previous.some((ecu) => ecu.id === created.id) ? previous : [created, ...previous]);
      toast.success(t("programmerPortal.ecu.submitted"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.failed"));
    } finally {
      setIsSaving(false);
    }
  };

  const addBulkEcuRow = () => {
    setBulkEcuRows((rows) => [...rows, { id: `${Date.now()}-${Math.random()}`, hardwareNumber: "", softwareNumber: "" }]);
  };

  const handleSubmitBulkEcus = async () => {
    if (!bulkEcuManufacturer.trim() || !bulkEcuModel.trim()) {
      toast.error(t("programmerPortal.ecu.required"));
      return;
    }
    const rows = bulkEcuRows.filter((row) => row.hardwareNumber.trim() || row.softwareNumber.trim());
    if (!rows.length) {
      toast.error(t("programmerPortal.ecu.bulkRequired"));
      return;
    }

    setIsSaving(true);
    setBulkEcuErrors({});
    try {
      const results: PromiseSettledResult<EcuDto>[] = [];
      for (let index = 0; index < rows.length; index += 5) {
        const batch = rows.slice(index, index + 5);
        results.push(...await Promise.allSettled(batch.map((row) => createEcu({
          manufacturer: bulkEcuManufacturer.trim(),
          model: bulkEcuModel.trim(),
          hardwareNumber: row.hardwareNumber.trim().toUpperCase() || undefined,
          softwareNumber: row.softwareNumber.trim().toUpperCase() || undefined,
        }))));
      }
      const created = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      const failedRows = rows.filter((_, index) => results[index].status === "rejected");
      const errors = Object.fromEntries(failedRows.map((row) => {
        const result = results[rows.indexOf(row)];
        return [row.id, result.status === "rejected" && result.reason instanceof Error ? result.reason.message : t("programmerPortal.ecu.bulkRowFailed")];
      }));
      if (created.length) {
        setEcus((previous) => [...created.filter((item) => !previous.some((existing) => existing.id === item.id)), ...previous]);
        setMyEcus((previous) => [...created.filter((item) => !previous.some((existing) => existing.id === item.id)), ...previous]);
      }
      setBulkEcuErrors(errors);
      setBulkEcuRows(failedRows.length ? failedRows : [{ id: `${Date.now()}-initial`, hardwareNumber: "", softwareNumber: "" }]);
      if (created.length) toast.success(t("programmerPortal.ecu.bulkSubmitted", { count: created.length }));
      if (failedRows.length) toast.error(t("programmerPortal.ecu.bulkPartial", { count: failedRows.length }));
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
      const [refreshed, myLinks] = await Promise.all([
        Promise.all(selectedVehicleIds.map((id) => getVehicleEcuLinks(id))),
        getMyVehicleEcuLinks(),
      ]);
      setVehicleLinks(refreshed.flat());
      setMyVehicleEcuLinks(myLinks);
      setMyVehicleServices(await loadVehicleServicesForLinks(myLinks));
      if (failures.length) {
        toast.error(t("programmerPortal.ecu.bulkLinkPartial", { linked: linkedCount, already: alreadyLinkedCount, failed: failures.length }));
      } else {
        toast.success(t("programmerPortal.ecu.bulkLinkSubmitted", { linked: linkedCount, already: alreadyLinkedCount }));
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.linkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddServiceToVehicleLink = async (link: VehicleEcuDto) => {
    const serviceId = Number(serviceSelectionByLink[link.id]);
    if (!serviceId || link.approvalStatus !== 1 || !link.isActive) return;

    setIsSaving(true);
    try {
      await linkVehicleEcuService(link.id, serviceId);
      await handleRefreshEcuLists();
      setServiceSelectionByLink((previous) => ({ ...previous, [link.id]: "" }));
      toast.success(t("programmerPortal.ecu.serviceLinked"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.serviceLinkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitVehicleServicePricing = async (mapping: VehicleEcuServiceDto) => {
    const draft = vehicleServicePriceDrafts[mapping.id];
    const programmerPriceValue = Number(draft?.programmerPrice);
    const sellingPriceValue = Number(draft?.sellingPrice);
    if (!mapping.isActive || mapping.approvalStatus !== 1 || !Number.isFinite(programmerPriceValue) || !Number.isFinite(sellingPriceValue) || programmerPriceValue < 0 || sellingPriceValue < 0) {
      toast.error(t("programmerPortal.ecu.invalidPricing"));
      return;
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
      setEditingVehicleServiceId(null);
      toast.success(t("programmerPortal.pricing.submitted"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.pricing.failed"));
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
    setEditingVehicleServiceId(mapping.id);
  };

  const handleCancelVehicleServicePricing = (mappingId: number) => {
    setEditingVehicleServiceId(null);
    setVehicleServicePriceDrafts((previous) => ({ ...previous, [mappingId]: { programmerPrice: "", sellingPrice: "", notes: "" } }));
  };

  const handleSubmitPricing = async () => {
    const serviceId = Number(selectedServiceId);
    const programmerPriceValue = Number(programmerPrice);
    const sellingPriceValue = Number(sellingPrice);
    const mappings = selectedVehicleIds.map((id) => {
      const vehicleLink = vehicleLinks.find((link) => link.vehicleDefinitionId === id && link.ecuId === Number(selectedEcuId) && link.isActive && link.approvalStatus === 1);
      return vehicleServices.find((mapping) => mapping.vehicleEcuId === vehicleLink?.id && mapping.serviceId === serviceId && mapping.isActive && mapping.approvalStatus === 1);
    }).filter((mapping): mapping is VehicleEcuServiceDto => Boolean(mapping));

    if (!serviceId || mappings.length !== selectedVehicleIds.length || !Number.isFinite(programmerPriceValue) || !Number.isFinite(sellingPriceValue) || programmerPriceValue < 0 || sellingPriceValue < 0) {
      toast.error(t("programmerPortal.ecu.invalidPricing"));
      return;
    }

    setIsSaving(true);
    try {
      const results = await Promise.allSettled(mappings.map((mapping) => submitEcuProgrammerPricing({
        vehicleEcuServiceId: mapping.id,
        programmerPrice: programmerPriceValue,
        sellingPrice: sellingPriceValue,
        notes: notes.trim() || undefined,
      })));
      const succeeded = results.filter((result) => result.status === "fulfilled").length;
      try {
        setEcuEntries(await getMyEcuPricing());
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      }
      if (succeeded === mappings.length) {
        setProgrammerPrice("");
        setSellingPrice("");
        setNotes("");
        navigateToSection("submissions");
        toast.success(t("programmerPortal.pricing.bulkSubmitted", { count: succeeded }));
      } else {
        toast.error(t("programmerPortal.pricing.bulkPartial", { submitted: succeeded, total: mappings.length }));
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.pricing.failed"));
    } finally {
      setIsSaving(false);
    }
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
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.agentTypes.saveFailed", { defaultValue: "Could not save price." }));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!selectedProgrammerAgentTypeId || activeSection !== "settings" || settingsTab !== "agentTypes") {
      setTypePrices([]);
      return;
    }
    let active = true;
    void programmerAgentTypesService.getPrices(selectedProgrammerAgentTypeId)
      .then((prices) => { if (active) setTypePrices(prices); })
      .catch((error: unknown) => { if (active) toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed")); });
    return () => { active = false; };
  }, [selectedProgrammerAgentTypeId, activeSection, settingsTab]);

  useEffect(() => {
    if (activeSection === "agents") {
      void loadProgrammerAgents();
      void programmerAgentTypesService.getMine().then(setProgrammerAgentTypes).catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      });
    }
    if (activeSection === "settings" && settingsTab === "agentTypes") {
      void Promise.all([
        programmerAgentTypesService.getMine(),
        getMyVehicleEcuLinks(),
      ]).then(async ([types, links]) => {
        setProgrammerAgentTypes(types);
        const activeTypeId = types.find((type) => type.isActive)?.id ?? "";
        setSelectedProgrammerAgentTypeId((current) => current || activeTypeId);
        const vehicleIds = [...new Set(links.filter((link) => link.isActive && link.approvalStatus === 1).map((link) => link.vehicleDefinitionId))];
        const mappings = (await Promise.all(vehicleIds.map((id) => getVehicleEcuServices(id)))).flat();
        setMyVehicleServices(mappings.filter((mapping) => mapping.isActive && mapping.approvalStatus === 1));
      }).catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : t("programmerPortal.loadFailed"));
      });
    }
  }, [activeSection, settingsTab, t]);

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

  const handleLogout = async () => {
    await dispatch(logout());
    navigate("/login", { replace: true });
  };

  const handleLanguageChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const selectedApiCode = event.target.value;
    i18n.changeLanguage(mapApiCodeToI18nCode(selectedApiCode));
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
    { id: "settings", label: t("programmerPortal.nav.settings"), icon: Cpu },
    { id: "agents", label: t("programmerPortal.nav.agents"), icon: Users },
    { id: "agentOrders", label: t("programmerServiceOrders.title", { defaultValue: "ECU service orders" }), icon: ShoppingCart },
    { id: "servicePayments", label: t("programmerPortal.nav.servicePayments", { defaultValue: "Agent payments" }), icon: CreditCard },
    { id: "submissions", label: t("programmerPortal.nav.submissions"), icon: BriefcaseBusiness },
    { id: "report", label: t("programmerPortal.nav.report"), icon: BarChart3 },
  ];

  const currentNavItem = navItems.find((item) => item.id === activeSection);
  const currentTitle = currentNavItem?.label ?? "";
  const CurrentSectionIcon = currentNavItem?.icon;
  const settingsSectionTabs = (
    <div className={styles.settingsSectionTabs} role="tablist" aria-label={t("programmerPortal.settings.sections")}>
      <button type="button" role="tab" aria-selected={settingsTab === "ecu"} className={settingsTab === "ecu" ? styles.settingsSectionTabActive : ""} onClick={() => setSettingsTab("ecu")}>
        <Cpu size={16} aria-hidden="true" /><span>{t("programmerPortal.settings.ecuTab")}</span>
      </button>
      <button type="button" role="tab" aria-selected={settingsTab === "agentTypes"} className={settingsTab === "agentTypes" ? styles.settingsSectionTabActive : ""} onClick={() => setSettingsTab("agentTypes")}>
        <BriefcaseBusiness size={16} aria-hidden="true" /><span>{t("programmerPortal.settings.agentTypesTab")}</span>
      </button>
    </div>
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.brandMark} aria-label="ECU and vehicle programming">
            <span className={styles.brandMarkCar}><CarFront size={17} /></span>
            <Cpu size={17} />
            <span className={styles.brandMarkPulse} />
          </div>
          <div>
            <span className={styles.eyebrow}>{activeSection === "settings" ? t("programmerPortal.ecu.pageEyebrow") : t("programmerPortal.eyebrow")}</span>
            <h1>{activeSection === "settings" ? t("programmerPortal.nav.settings") : t("programmerPortal.title")}</h1>
            <p>{authUser?.username ? `${t("programmerPortal.loggedAs")}: ${authUser.username}` : ""}</p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <ProgrammerNotifications
            accessToken={accessToken}
            onOpenNotification={handleOpenProgrammerNotification}
            onNotificationReceived={() => setNotificationRefreshKey((key) => key + 1)}
          />
          <div className={styles.languageSelect}>
            <Globe size={15} />
            <select value={mapI18nCodeToApiCode(i18n.language)} onChange={handleLanguageChange} aria-label={t("header.language")}>
              <option value="am">Հայերեն</option>
              <option value="en">English</option>
              <option value="ru">Русский</option>
            </select>
          </div>
          <button type="button" className={styles.logoutButton} onClick={() => setIsLogoutOpen(true)}>
            <LogOut size={16} />
            <span>{t("header.logout")}</span>
          </button>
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
            <div>
              <span className={styles.eyebrow}>{activeSection === "settings" ? t("programmerPortal.ecu.pageEyebrow") : t("programmerPortal.workspace")}</span>
              <h2 className={styles.sectionPageHeading}>
                {CurrentSectionIcon && <CurrentSectionIcon size={21} aria-hidden="true" />}
                {currentTitle}
              </h2>
              {activeSection === "settings" && <p className={styles.ecuPageDescription}>{t("programmerPortal.settings.description")}</p>}
            </div>
            <Button variant="secondary" size="small" onClick={() => void loadPageData()} disabled={isLoading}>
              <RefreshCw size={15} />
              {t("common.refresh")}
            </Button>
          </div>

          {isLoading ? (
            <div className={styles.loadingCard}><PrpServiceLoader ariaLabel={t("common.loading")} /></div>
          ) : activeSection === "overview" ? (
            <>
              <div className={styles.kpiGrid}>
                <article className={styles.kpiCard}><Clock3 size={20} /><div><span>{t("programmerPortal.kpi.pending")}</span><strong>{pendingCount}</strong></div></article>
                <article className={styles.kpiCard}><CheckCircle2 size={20} /><div><span>{t("programmerPortal.kpi.approved")}</span><strong>{approvedCount}</strong></div></article>
                <article className={styles.kpiCard}><XCircle size={20} /><div><span>{t("programmerPortal.kpi.rejected")}</span><strong>{rejectedCount}</strong></div></article>
                <article className={styles.kpiCard}><BriefcaseBusiness size={20} /><div><span>{t("programmerPortal.kpi.entries")}</span><strong>{ecuEntries.length + legacyEntries.length}</strong></div></article>
              </div>

              <article className={styles.ecuHero}>
                <div className={styles.ecuHeroVisual} aria-hidden="true">
                  <span className={styles.ecuHeroCar}><CarFront size={68} /></span>
                  <span className={styles.ecuHeroCore}><Cpu size={34} /></span>
                  <span className={`${styles.ecuSignal} ${styles.ecuSignalOne}`} />
                  <span className={`${styles.ecuSignal} ${styles.ecuSignalTwo}`} />
                  <span className={`${styles.ecuSignal} ${styles.ecuSignalThree}`} />
                </div>
                <div className={styles.ecuHeroCopy}>
                  <span>{t("programmerPortal.ecu.heroEyebrow")}</span>
                  <h3>{t("programmerPortal.ecu.heroTitle")}</h3>
                  <p>{t("programmerPortal.ecu.heroDescription")}</p>
                </div>
              </article>

              <div className={styles.actionGrid}>
                <button type="button" className={styles.actionCard} onClick={() => { setSettingsTab("ecu"); setEcuWorkspaceTab("newEcu"); navigateToSection("settings"); }}><Cpu size={22} /><div><strong>{t("programmerPortal.actions.submitEcu")}</strong><span>{t("programmerPortal.actions.submitEcuHint")}</span></div></button>
                <button type="button" className={styles.actionCard} onClick={() => navigateToSection("agents")}><UserPlus size={22} /><div><strong>{t("programmerPortal.actions.manageAgents")}</strong><span>{t("programmerPortal.actions.manageAgentsHint")}</span></div></button>
                <button type="button" className={styles.actionCard} onClick={() => navigateToSection("agentOrders")}><ShoppingCart size={22} /><div><strong>{t("programmerPortal.actions.viewAgentOrders")}</strong><span>{t("programmerPortal.actions.viewAgentOrdersHint")}</span></div></button>
                <button type="button" className={styles.actionCard} onClick={() => navigateToSection("submissions")}><BriefcaseBusiness size={22} /><div><strong>{t("programmerPortal.actions.viewSubmissions")}</strong><span>{t("programmerPortal.actions.viewSubmissionsHint")}</span></div></button>
              </div>

              <article className={styles.panel}>
                <div className={styles.panelHeader}><h3>{t("programmerPortal.recent")}</h3><button type="button" onClick={() => navigateToSection("submissions")}>{t("common.showAll")}</button></div>
                {ecuEntries.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.noSubmissions")}</div> : (
                  <div className={styles.submissionList}>{ecuEntries.slice(0, 5).map((entry) => (
                    <div className={styles.submissionRow} key={entry.id}>
                      <div><strong>{entry.ecuManufacturer} {entry.ecuModel}</strong><span>{entry.serviceName}</span></div>
                      <span className={statusClass(entry.status)}><StatusIcon status={entry.status} />{statusLabels[entry.status]}</span>
                      <strong>{formatMoney(entry.sellingPrice)}</strong>
                    </div>
                  ))}</div>
                )}
              </article>
            </>
          ) : activeSection === "settings" && settingsTab === "ecu" ? (
            <div className={styles.ecuWizard}>
              {settingsSectionTabs}
              <div className={styles.ecuWorkspaceTabs}>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "workflow"} className={ecuWorkspaceTab === "workflow" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("workflow")}><Cpu size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.workflowTab")}</span></button>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "newEcu"} className={ecuWorkspaceTab === "newEcu" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("newEcu")}><Plus size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.newEcuTab")}</span></button>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "myEcus"} className={ecuWorkspaceTab === "myEcus" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("myEcus")}><ClipboardList size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.myProposals")}</span>{pendingEcuRequestCount > 0 && <span className={styles.ecuTabCount}>{pendingEcuRequestCount}</span>}</button>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "vehicleLinks"} className={ecuWorkspaceTab === "vehicleLinks" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("vehicleLinks")}><Link2 size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.vehicleLinksTab")}</span>{activeVehicleEcuLinks.length > 0 && <span className={styles.ecuTabCount}>{activeVehicleEcuLinks.length}</span>}</button>
              </div>
              <div className={styles.ecuWorkspaceIntro}>
                <strong>{t(`programmerPortal.ecu.${ecuWorkspaceTab}IntroTitle`)}</strong>
                <p>{t(`programmerPortal.ecu.${ecuWorkspaceTab}Intro`)}</p>
              </div>
              {ecuWorkspaceTab === "workflow" ? (
              <div className={styles.ecuWizard}>
              <div className={styles.wizardProgress}>
                {[1, 2, 3].map((step) => (
                  <button key={step} type="button" className={`${styles.wizardStep} ${ecuStep === step ? styles.wizardStepActive : ""} ${ecuStep > step ? styles.wizardStepComplete : ""}`} onClick={() => setEcuStep(step as 1 | 2 | 3)}>
                    <span>{ecuStep > step ? "✓" : step}</span>
                    <strong>{step === 1 ? t("programmerPortal.vehicle.title") : step === 2 ? t("programmerPortal.ecu.chooseEcu") : t("programmerPortal.ecu.serviceAndPrice")}</strong>
                  </button>
                ))}
              </div>

              {ecuStep === 1 && (
              <article className={`${styles.panel} ${styles.ecuStep}`}>
                <div className={styles.ecuStepHeader}><span>1</span><div><h3>{t("programmerPortal.vehicle.title")}</h3><p>{t("programmerPortal.vehicle.wizardHint")}</p></div></div>
                <div className={styles.vehicleGeneralSearch}>
                  <TextField label={t("programmerPortal.vehicle.generalSearch")} value={vehicleSearchText} onChange={(event) => setVehicleSearchText(event.target.value)} placeholder={t("programmerPortal.vehicle.generalSearchPlaceholder")} />
                </div>
                <button
                  type="button"
                  className={styles.filterToggle}
                  aria-expanded={areVehicleFiltersOpen}
                  onClick={() => setAreVehicleFiltersOpen((isOpen) => !isOpen)}
                >
                  <span className={styles.filterToggleLabel}><SlidersHorizontal size={17} />{t("programmerPortal.vehicle.filters", "Filters")}</span>
                  <span className={styles.filterToggleMeta}>
                    {activeVehicleFilterCount > 0 && <span className={styles.filterCount}>{activeVehicleFilterCount}</span>}
                    <ChevronDown className={areVehicleFiltersOpen ? styles.filterToggleIconOpen : ""} size={17} />
                  </span>
                </button>
                {areVehicleFiltersOpen && <>
                  <div className={styles.formGrid}>
                    <MultiSelect
                      label={t("programmerPortal.fields.brand")}
                      value={brandIds}
                      onChange={(values) => { setBrandIds(values); setModelIds([]); setTrimNameIds([]); setFuelTypeIds([]); setEngineIds([]); setMarketIds([]); setDriveTypeIds([]); setSelectedYears([]); setHpMin(""); setHpMax(""); }}
                      options={lookups.brands.map((item) => ({ value: String(item.id), label: item.name }))}
                      searchable
                        searchPlaceholder={t("common.search")}
                        placeholder={t("common.select")}
                        loading={isVehicleLookupLoading}
                      />
                      <MultiSelect
                        label={t("programmerPortal.fields.model")}
                      value={modelIds}
                      onChange={(values) => { setModelIds(values); setTrimNameIds([]); setFuelTypeIds([]); setEngineIds([]); setMarketIds([]); setDriveTypeIds([]); setSelectedYears([]); setHpMin(""); setHpMax(""); }}
                      disabled={brandIds.length === 0}
                      options={modelOptions.map((item) => ({ value: String(item.id), label: item.name }))}
                      searchable
                        searchPlaceholder={t("common.search")}
                        placeholder={t("common.select")}
                        loading={isVehicleLookupLoading}
                      />
                      <MultiSelect
                        label={t("programmerPortal.fields.year")}
                    value={selectedYears}
                    onChange={(values) => { setSelectedYears(values); setTrimNameIds([]); setFuelTypeIds([]); setEngineIds([]); setMarketIds([]); setDriveTypeIds([]); setHpMin(""); setHpMax(""); }}
                    options={yearOptions.map((item) => ({ value: item, label: item }))}
                    searchable
                    searchPlaceholder={t("common.search")}
                    placeholder={t("common.select")}
                    loading={isVehicleLookupLoading}
                  />
                  <MultiSelect
                    label={t("programmerPortal.fields.trimName")}
                    value={trimNameIds}
                    onChange={setTrimNameIds}
                    options={lookups.trimNames.map((item) => ({ value: String(item.id), label: item.name }))}
                    searchable
                    searchPlaceholder={t("common.search")}
                    placeholder={t("common.select")}
                    loading={isVehicleLookupLoading}
                  />
                  <MultiSelect
                    label={t("programmerPortal.fields.fuelType")}
                    value={fuelTypeIds}
                    onChange={setFuelTypeIds}
                    options={lookups.fuelTypes.map((item) => ({ value: String(item.id), label: item.name }))}
                    searchable
                    searchPlaceholder={t("common.search")}
                    placeholder={t("common.select")}
                    loading={isVehicleLookupLoading}
                  />
                  <MultiSelect
                    label={t("programmerPortal.fields.engine")}
                    value={engineIds}
                    onChange={setEngineIds}
                    options={lookups.engines.map((item) => ({ value: String(item.id), label: item.name }))}
                    searchable
                    searchPlaceholder={t("common.search")}
                    placeholder={t("common.select")}
                    loading={isVehicleLookupLoading}
                  />
                  <MultiSelect
                    label={t("programmerPortal.fields.market")}
                    value={marketIds}
                    onChange={setMarketIds}
                    options={lookups.markets.map((item) => ({ value: String(item.id), label: item.name }))}
                    searchable
                    searchPlaceholder={t("common.search")}
                    placeholder={t("common.select")}
                    loading={isVehicleLookupLoading}
                  />
                  <MultiSelect
                    label={t("programmerPortal.fields.driveType")}
                    value={driveTypeIds}
                    onChange={setDriveTypeIds}
                    options={lookups.driveTypes.map((item) => ({ value: String(item.id), label: item.name }))}
                    searchable
                    searchPlaceholder={t("common.search")}
                    placeholder={t("common.select")}
                    loading={isVehicleLookupLoading}
                    />
                  <TextField label={t("programmerPortal.fields.hpMin")} type="number" value={hpMin} onChange={(event) => setHpMin(event.target.value)} />
                  <TextField label={t("programmerPortal.fields.hpMax")} type="number" value={hpMax} onChange={(event) => setHpMax(event.target.value)} />
                  </div>
                </>}
                <div className={styles.vehicleSearchActions}>
                  <Button variant="secondary" onClick={() => { setVehicleSearchText(""); setBrandIds([]); setModelIds([]); setTrimNameIds([]); setFuelTypeIds([]); setEngineIds([]); setMarketIds([]); setDriveTypeIds([]); setHpMin(""); setHpMax(""); setSelectedYears([]); setVehicleResults([]); setVehicleResultPage(0); setVehicleTotalItems(0); setSelectedVehicles([]); setVehicleSearchMessage(""); }}>{t("common.clear")}</Button>
                  <Button variant="primary" onClick={() => void handleSearchVehicles()} disabled={isVehicleSearching}><Search size={16} />{isVehicleSearching ? t("common.loading") : t("common.search")}</Button>
                </div>
                {isVehicleSearching && <div className={styles.vehicleSearchLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div>}
                {vehicleResults.length > 0 && (
                  <div className={styles.vehicleResults}>
                    {vehicleResults.map((vehicle) => {
                      const label = `${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}${vehicle.trimName?.name ? ` ${vehicle.trimName.name}` : ""}${vehicle.year ? ` ${vehicle.year}` : ""}`.trim();
                      return (
                        <button
                          type="button"
                          key={vehicle.id}
                          className={`${styles.vehicleResultCard} ${selectedVehicleIds.includes(vehicle.id) ? styles.vehicleResultCardActive : ""}`}
                          onClick={() => { setSelectedVehicles((previous) => previous.some((item) => item.id === vehicle.id) ? previous.filter((item) => item.id !== vehicle.id) : [...previous, vehicle]); setVehicleSearchMessage(""); }}
                          aria-pressed={selectedVehicleIds.includes(vehicle.id)}
                        >
                          <span className={styles.vehicleResultCheck} aria-hidden="true">{selectedVehicleIds.includes(vehicle.id) ? "✓" : ""}</span>
                          <div><strong>{label}</strong><span>{[vehicle.engine?.name, vehicle.fuelType?.name, vehicle.horsePower ? `${vehicle.horsePower} HP` : "", vehicle.driveType?.name].filter(Boolean).join(" · ")}</span></div>
                          {selectedVehicleIds.includes(vehicle.id) && <CheckCircle2 size={18} />}
                        </button>
                      );
                    })}
                  </div>
                )}
                {vehicleResultPage * 200 < vehicleTotalItems && <div className={styles.loadMoreVehicles}><Button variant="secondary" onClick={() => void handleSearchVehicles(vehicleResultPage + 1)} disabled={isVehicleSearching}>{isVehicleSearching ? t("common.loading") : t("programmerPortal.vehicle.loadMore", { shown: vehicleResults.length, total: vehicleTotalItems })}</Button></div>}
                <div className={styles.selectionSummary}><CarFront size={18} /><div><span>{t("programmerPortal.vehicle.selected")}</span><strong>{t("programmerPortal.vehicle.selectedCount", { count: selectedVehicles.length })}</strong></div></div>
                {selectedVehicles.length > 0 && <div className={styles.selectedVehicleList}>{selectedVehicles.map((vehicle) => (
                  <button type="button" key={vehicle.id} onClick={() => setSelectedVehicles((previous) => previous.filter((item) => item.id !== vehicle.id))}>
                    <span>{`${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}${vehicle.trimName?.name ? ` ${vehicle.trimName.name}` : ""} ${vehicle.year ?? ""}`.trim()}<small>{[vehicle.engine?.name, vehicle.fuelType?.name].filter(Boolean).join(" · ")}</small></span><XCircle size={16} />
                  </button>
                ))}</div>}
                {vehicleSearchMessage && <div className={styles.vehicleLookupNotice}>{vehicleSearchMessage}</div>}
                <div className={styles.wizardActions}><Button variant="primary" onClick={() => setEcuStep(2)} disabled={selectedVehicleIds.length === 0}>{t("common.next")}</Button></div>
              </article>
              )}

              {ecuStep === 2 && (
              <article className={`${styles.panel} ${styles.ecuStep}`}>
                <div className={styles.ecuStepHeader}><span>2</span><div><h3>{t("programmerPortal.ecu.chooseEcu")}</h3><p>{t("programmerPortal.ecu.chooseEcuHint")}</p></div></div>
                {isLoadingVehicleLinks && <div className={styles.lookupLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div>}
                <div className={styles.ecuModeGrid}>
                  <button type="button" className={`${styles.ecuModeCard} ${ecuMode === "existing" ? styles.ecuModeActive : ""}`} onClick={() => setEcuMode("existing")}> 
                    <Cpu size={20} /><div><strong>{t("programmerPortal.ecu.useExisting")}</strong><span>{t("programmerPortal.ecu.useExistingHint")}</span></div>
                  </button>
                  <button type="button" className={`${styles.ecuModeCard} ${ecuMode === "propose" ? styles.ecuModeActive : ""}`} onClick={() => setEcuMode("propose")}> 
                    <Plus size={20} /><div><strong>{t("programmerPortal.ecu.proposeNew")}</strong><span>{t("programmerPortal.ecu.proposeNewHint")}</span></div>
                  </button>
                </div>

                {ecuMode === "existing" ? (
                  <div className={styles.ecuStepForm}>
                    <Select label={t("programmerPortal.ecu.existing")} value={selectedEcuId} onChange={(event) => setSelectedEcuId(event.target.value)} searchable>
                      <option value="">{t("common.select")}</option>
                      {ecus.map((ecu) => {
                        const isSelectable = ecu.approvalStatus === 1 && ecu.isActive;
                        const statusLabel = ecu.approvalStatus === 0
                          ? t("programmerPortal.ecu.statusPending")
                          : ecu.approvalStatus === 2
                            ? t("programmerPortal.ecu.statusRejected")
                            : !ecu.isActive
                              ? t("programmerPortal.ecu.statusInactive")
                              : "";
                        return (
                          <option key={ecu.id} value={ecu.id} disabled={!isSelectable}>
                            {ecu.manufacturer} {ecu.model} {ecu.hardwareNumber ? `HW:${ecu.hardwareNumber}` : ""} {ecu.softwareNumber ? `SW:${ecu.softwareNumber}` : ""}{statusLabel ? ` (${statusLabel})` : ""}
                          </option>
                        );
                      })}
                    </Select>
                    {selectableEcuCount === 0 && <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.noApprovedEcus")}</div>}
                    {pendingEcuCount > 0 && <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.pendingEcuCount", { count: pendingEcuCount })}</div>}
                    <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.selectedVehicleCount", { count: selectedVehicleIds.length })}</div>
                    <div className={styles.actions}><Button variant="secondary" onClick={() => void handleLinkEcu()} disabled={isSaving || selectedVehicleIds.length === 0 || !selectedEcuId}>{t("programmerPortal.ecu.linkEcuToSelected")}</Button></div>
                    {selectedEcuId && <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.ecuApprovalProgress", { approved: selectedEcuApprovedLinkCount, total: selectedVehicleIds.length })}</div>}
                  </div>
                ) : (
                  <div className={styles.ecuStepForm}>
                    <div className={styles.formGrid}>
                      <EcuProposalField id="ecu-manufacturer" label={t("programmerPortal.ecu.manufacturer")} info={t("programmerPortal.ecu.manufacturerInfo")} infoAction={t("programmerPortal.ecu.fieldInfoAction", { field: t("programmerPortal.ecu.manufacturer") })}>
                        <TextField id="ecu-manufacturer" value={ecuManufacturer} onChange={(event) => setEcuManufacturer(event.target.value)} />
                      </EcuProposalField>
                      <EcuProposalField id="ecu-model" label={t("programmerPortal.ecu.model")} info={t("programmerPortal.ecu.modelInfo")} infoAction={t("programmerPortal.ecu.fieldInfoAction", { field: t("programmerPortal.ecu.model") })}>
                        <TextField id="ecu-model" value={ecuModel} onChange={(event) => setEcuModel(event.target.value)} />
                      </EcuProposalField>
                      <EcuProposalField id="ecu-hardware" label={t("programmerPortal.ecu.hardware")} info={t("programmerPortal.ecu.hardwareInfo")} infoAction={t("programmerPortal.ecu.fieldInfoAction", { field: t("programmerPortal.ecu.hardware") })}>
                        <TextField id="ecu-hardware" value={hardwareNumber} onChange={(event) => setHardwareNumber(event.target.value.toUpperCase())} />
                      </EcuProposalField>
                      <EcuProposalField id="ecu-software" label={t("programmerPortal.ecu.software")} info={t("programmerPortal.ecu.softwareInfo")} infoAction={t("programmerPortal.ecu.fieldInfoAction", { field: t("programmerPortal.ecu.software") })}>
                        <TextField id="ecu-software" value={softwareNumber} onChange={(event) => setSoftwareNumber(event.target.value.toUpperCase())} />
                      </EcuProposalField>
                      <EcuProposalField id="ecu-description" label={t("programmerPortal.ecu.description")} info={t("programmerPortal.ecu.descriptionInfo")} infoAction={t("programmerPortal.ecu.fieldInfoAction", { field: t("programmerPortal.ecu.description") })}>
                        <TextField id="ecu-description" value={ecuDescription} onChange={(event) => setEcuDescription(event.target.value)} />
                      </EcuProposalField>
                    </div>
                    <div className={styles.actions}><Button variant="primary" onClick={() => void handleCreateEcu()} disabled={isSaving}><Plus size={16} />{t("programmerPortal.ecu.submit")}</Button></div>
                  </div>
                )}
                <div className={styles.wizardActions}><Button variant="secondary" onClick={() => setEcuStep(1)}>{t("common.previous")}</Button><Button variant="primary" onClick={() => setEcuStep(3)} disabled={ecuMode === "existing" ? !selectedEcuId && vehicleLinks.length === 0 : !ecuManufacturer.trim() || !ecuModel.trim()}>{t("common.next")}</Button></div>
              </article>
              )}

              {ecuStep === 3 && (
              <article className={`${styles.panel} ${styles.ecuStep}`}>
                <div className={styles.ecuStepHeader}><span>3</span><div><h3>{t("programmerPortal.ecu.serviceAndPrice")}</h3><p>{t("programmerPortal.ecu.serviceAndPriceHint")}</p></div></div>

                {isLoadingVehicleLinks ? <div className={styles.lookupLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div> : services.length > 0 && vehicleLinks.length > 0 ? (
                  <>
                    <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.serviceTargets", { count: selectedVehicleIds.length, ecu: `${ecus.find((ecu) => ecu.id === Number(selectedEcuId))?.manufacturer ?? ""} ${ecus.find((ecu) => ecu.id === Number(selectedEcuId))?.model ?? ""}`.trim() })}</div>
                    {selectedEcuApprovedLinkCount < selectedVehicleIds.length && <div className={styles.vehicleLookupNotice}>{t("programmerPortal.ecu.awaitingEcuApprovals", { approved: selectedEcuApprovedLinkCount, total: selectedVehicleIds.length })}</div>}
                    <div className={styles.serviceGrid}>{services.map((service) => (
                      <button key={service.id} type="button" className={`${styles.serviceCard} ${selectedServiceId === String(service.id) ? styles.serviceCardActive : ""}`} onClick={() => void handleLinkServiceWithId(service.id)} disabled={isSaving || selectedEcuApprovedLinkCount < selectedVehicleIds.length}>
                        <Cpu size={18} /><div><strong>{service.name}</strong><span>{t("programmerPortal.ecu.applyServiceToSelected")}</span></div>
                      </button>
                    ))}</div>

                    {selectedServiceId && (
                      <div className={styles.ecuStepForm}>
                        <div className={styles.formGrid}>
                          <TextField label={t("programmerPortal.pricing.programmerPrice")} type="number" min="0" step="0.01" value={programmerPrice} onChange={(event) => setProgrammerPrice(event.target.value)} />
                          <TextField label={t("programmerPortal.pricing.sellingPrice")} type="number" min="0" step="0.01" value={sellingPrice} onChange={(event) => setSellingPrice(event.target.value)} />
                          <TextField label={t("programmerPortal.pricing.notes")} value={notes} onChange={(event) => setNotes(event.target.value)} />
                        </div>
                        <div className={styles.bulkSelectionHint}>{isBulkPricingReady ? t("programmerPortal.pricing.readyForCount", { count: selectedServiceReadyMappings.length }) : t("programmerPortal.ecu.servicesReadyForPricing", { ready: selectedServiceReadyMappings.length, total: selectedVehicleIds.length })}</div>
                        <div className={styles.actions}><Button variant="primary" onClick={() => void handleSubmitPricing()} disabled={isSaving || !isBulkPricingReady}><Send size={16} />{t("programmerPortal.pricing.submitForAll")}</Button></div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className={styles.emptyState}>{t("programmerPortal.ecu.completeStepsFirst")}</div>
                )}
                  <div className={styles.wizardActions}><Button variant="secondary" onClick={() => setEcuStep(2)}>{t("common.previous")}</Button></div>
                </article>
                )}
                {isSaving && <div className={styles.operationLoader}><PrpServiceLoader ariaLabel={t("common.saving")} /></div>}
              </div>
              ) : ecuWorkspaceTab === "newEcu" ? (
                <article className={`${styles.panel} ${styles.bulkEcuPanel}`}>
                  <div className={styles.panelHeader}><div><h3>{t("programmerPortal.ecu.bulkTitle")}</h3><p>{t("programmerPortal.ecu.bulkDescription")}</p></div></div>
                  <div className={`${styles.formGrid} ${styles.bulkEcuIdentity}`}>
                    <TextField label={t("programmerPortal.ecu.manufacturer")} value={bulkEcuManufacturer} onChange={(event) => setBulkEcuManufacturer(event.target.value)} disabled={isSaving} />
                    <TextField label={t("programmerPortal.ecu.model")} value={bulkEcuModel} onChange={(event) => setBulkEcuModel(event.target.value)} disabled={isSaving} />
                  </div>
                  <div className={styles.bulkEcuToolbar}>
                    <Button variant="secondary" onClick={addBulkEcuRow} disabled={isSaving}><Plus size={16} />{t("programmerPortal.ecu.bulkAddRow")}</Button>
                  </div>
                  <div className={styles.bulkEcuTable}>
                    <div className={styles.bulkEcuTableHeader}><span>#</span><span>{t("programmerPortal.ecu.hardware")}</span><span>{t("programmerPortal.ecu.software")}</span><span /></div>
                    {bulkEcuRows.map((row, index) => (
                      <div className={styles.bulkEcuRow} key={row.id}>
                        <span className={styles.bulkEcuRowNumber}>{index + 1}</span>
                        <TextField aria-label={`${t("programmerPortal.ecu.hardware")} ${index + 1}`} value={row.hardwareNumber} onChange={(event) => { setBulkEcuRows((current) => current.map((item) => item.id === row.id ? { ...item, hardwareNumber: event.target.value.toUpperCase() } : item)); setBulkEcuErrors((current) => { const next = { ...current }; delete next[row.id]; return next; }); }} disabled={isSaving} />
                        <TextField aria-label={`${t("programmerPortal.ecu.software")} ${index + 1}`} value={row.softwareNumber} onChange={(event) => { setBulkEcuRows((current) => current.map((item) => item.id === row.id ? { ...item, softwareNumber: event.target.value.toUpperCase() } : item)); setBulkEcuErrors((current) => { const next = { ...current }; delete next[row.id]; return next; }); }} disabled={isSaving} />
                        <button type="button" className={styles.bulkEcuRemove} onClick={() => { setBulkEcuRows((current) => current.length > 1 ? current.filter((item) => item.id !== row.id) : current.map((item) => ({ ...item, hardwareNumber: "", softwareNumber: "" }))); setBulkEcuErrors((current) => { const next = { ...current }; delete next[row.id]; return next; }); }} aria-label={t("programmerPortal.ecu.bulkRemoveRow")} disabled={isSaving}><X size={16} /></button>
                        {bulkEcuErrors[row.id] && <small className={styles.bulkEcuRowError}>{bulkEcuErrors[row.id]}</small>}
                      </div>
                    ))}
                  </div>
                  <div className={styles.bulkEcuSubmit}><Button variant="primary" onClick={() => void handleSubmitBulkEcus()} disabled={isSaving}><Send size={16} />{isSaving ? t("common.saving") : t("programmerPortal.ecu.bulkSubmit", { count: bulkEcuRows.filter((row) => row.hardwareNumber.trim() || row.softwareNumber.trim()).length })}</Button></div>
                </article>
              ) : ecuWorkspaceTab === "myEcus" ? (
                <div className={styles.ecuRequestWorkspace}>
                  <article className={`${styles.panel} ${styles.submissionAccent}`}>
                    <div className={styles.panelHeader}><h3>{t("programmerPortal.ecu.ecuRequestsTitle")}</h3><button type="button" onClick={() => void handleRefreshEcuLists()}><RefreshCw size={15} /> {t("common.refresh")}</button></div>
                    {myEcus.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noProposals")}</div> : (
                      <div className={styles.submissionTable}>
                        {myEcus.map((ecu) => {
                          const ecuStatus = ecu.isActive ? ecu.approvalStatus : 3;
                          return (
                            <div className={styles.submissionTableRow} key={`my-ecu-${ecu.id}`}>
                              <div><span className={styles.rowType}>ECU</span><strong>{ecu.manufacturer} {ecu.model}</strong><small>{[ecu.hardwareNumber && `HW ${ecu.hardwareNumber}`, ecu.softwareNumber && `SW ${ecu.softwareNumber}`].filter(Boolean).join(" · ") || ecu.createdAt.slice(0, 10)}</small></div>
                              <span className={statusClass(ecuStatus)}><StatusIcon status={ecuStatus} />{ecuStatusLabel(ecuStatus, t)}</span>
                              <div>{ecu.approvalStatus === 2 && ecu.rejectionReason && <><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{ecu.rejectionReason}</strong></>}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                  <article className={`${styles.panel} ${styles.submissionAccent}`}>
                    <div className={styles.panelHeader}><h3>{t("programmerPortal.ecu.vehicleLinkRequestsTitle")}</h3></div>
                    {vehicleLinkRequests.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noVehicleLinkRequests")}</div> : (
                      <div className={styles.submissionTable}>
                        {vehicleLinkRequests.map((link) => {
                          const linkStatus = link.approvalStatus === 1 && !link.isActive ? 3 : link.approvalStatus;
                          return (
                            <div className={styles.submissionTableRow} key={`vehicle-link-request-${link.id}`}>
                              <div><span className={styles.rowType}>{link.vehicleName}</span><strong>{link.ecuManufacturer} {link.ecuModel}</strong><small>{[link.hardwareNumber && `HW ${link.hardwareNumber}`, link.softwareNumber && `SW ${link.softwareNumber}`].filter(Boolean).join(" · ") || link.createdAt.slice(0, 10)}</small></div>
                              <span className={statusClass(linkStatus)}><StatusIcon status={linkStatus} />{ecuStatusLabel(linkStatus, t)}</span>
                              <div>{link.approvalStatus === 2 && link.rejectionReason && <><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{link.rejectionReason}</strong></>}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                  <article className={`${styles.panel} ${styles.submissionAccent}`}>
                    <div className={styles.panelHeader}><h3>{t("programmerPortal.ecu.serviceLinkRequestsTitle")}</h3></div>
                    {serviceLinkRequests.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noServiceLinkRequests")}</div> : (
                      <div className={styles.submissionTable}>
                        {serviceLinkRequests.map((mapping) => {
                          const mappingStatus = mapping.approvalStatus === 1 && !mapping.isActive ? 3 : mapping.approvalStatus;
                          return (
                            <div className={styles.submissionTableRow} key={`service-link-request-${mapping.id}`}>
                              <div><span className={styles.rowType}>{mapping.vehicleName}</span><strong>{mapping.ecuManufacturer} {mapping.ecuModel} · {mapping.serviceName}</strong><small>{mapping.createdAt.slice(0, 10)}</small></div>
                              <span className={statusClass(mappingStatus)}><StatusIcon status={mappingStatus} />{ecuStatusLabel(mappingStatus, t)}</span>
                              <div>{mapping.approvalStatus === 2 && mapping.rejectionReason && <><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{mapping.rejectionReason}</strong></>}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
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
                         const pricedMappings = mappings.filter((mapping) => ecuEntries.some((entry) => entry.vehicleEcuServiceId === mapping.id));
                         const unpricedMappings = mappings.length - pricedMappings.length;
                        return (
                          <section className={styles.vehicleLinkCard} key={`my-vehicle-ecu-${link.id}`}>
                            <div className={styles.vehicleLinkHeader}>
                              <div><span className={styles.rowType}>{link.vehicleName}</span><strong>{link.ecuManufacturer} {link.ecuModel}</strong><small>{[link.hardwareNumber && `HW ${link.hardwareNumber}`, link.softwareNumber && `SW ${link.softwareNumber}`].filter(Boolean).join(" · ") || link.createdAt.slice(0, 10)}</small></div>
                              <span className={statusClass(1)}><StatusIcon status={1} />{ecuStatusLabel(1, t)}</span>
                            </div>
                            <div className={styles.vehicleLinkServices}>
                               <div className={styles.vehicleLinkServicesHeader}>
                                 <h4>{t("programmerPortal.ecu.servicesAndPrices")}</h4>
                                 <div className={styles.vehicleLinkSummary}>
                                   <span className={styles.vehicleLinkSummaryReady}><CheckCircle2 size={14} />{t("programmerPortal.ecu.pricedServices", { count: pricedMappings.length })}</span>
                                   <span className={styles.vehicleLinkSummaryMissing}><CircleAlert size={14} />{t("programmerPortal.ecu.unpricedServices", { count: unpricedMappings })}</span>
                                 </div>
                               </div>
                              {mappings.length === 0 && <div className={styles.vehicleLinkNotice}>{t("programmerPortal.ecu.noServicesLinked")}</div>}
                              {mappings.map((mapping) => {
                                const latestPrice = ecuEntries.filter((entry) => entry.vehicleEcuServiceId === mapping.id).sort((left, right) => right.version - left.version)[0];
                                 const isEditing = editingVehicleServiceId === mapping.id;
                                 const draft = vehicleServicePriceDrafts[mapping.id] ?? { programmerPrice: "", sellingPrice: "", notes: "" };
                                return (
                                  <div className={styles.vehicleLinkService} key={mapping.id}>
                                     <div className={styles.vehicleLinkServiceHeader}>
                                       <div><strong>{mapping.serviceName}</strong><small>{latestPrice ? t("programmerPortal.ecu.priceAdded") : t("programmerPortal.ecu.priceMissing")}</small></div>
                                       <span className={latestPrice ? styles.priceReadyBadge : styles.priceMissingBadge}>{latestPrice ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}{latestPrice ? t("programmerPortal.ecu.priceAdded") : t("programmerPortal.ecu.priceMissing")}</span>
                                     </div>
                                     {latestPrice ? (
                                       <div className={styles.vehicleLinkReadOnly}>
                                         <div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(latestPrice.programmerPrice)}</strong></div>
                                         <div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(latestPrice.sellingPrice)}</strong></div>
                                         {latestPrice.notes && <div><span>{t("programmerPortal.pricing.notes")}</span><strong>{latestPrice.notes}</strong></div>}
                                         {!isEditing && <Button variant="secondary" onClick={() => handleEditVehicleServicePricing(mapping, latestPrice)}><Pencil size={15} />{t("programmerPortal.ecu.editPrice")}</Button>}
                                       </div>
                                     ) : !isEditing ? (
                                       <div className={styles.vehicleLinkMissingPrice}>
                                         <span>{t("programmerPortal.ecu.priceMissingHint")}</span>
                                         <Button variant="secondary" onClick={() => handleEditVehicleServicePricing(mapping)}><Plus size={15} />{t("programmerPortal.ecu.addPrice")}</Button>
                                       </div>
                                     ) : null}
                                     {isEditing && (
                                       <div className={styles.vehicleLinkPriceEditor}>
                                         <div className={styles.vehicleLinkPriceForm}>
                                           <TextField label={t("programmerPortal.pricing.programmerPrice")} type="number" min="0" step="0.01" value={draft.programmerPrice} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { ...draft, programmerPrice: event.target.value } }))} />
                                           <TextField label={t("programmerPortal.pricing.sellingPrice")} type="number" min="0" step="0.01" value={draft.sellingPrice} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { ...draft, sellingPrice: event.target.value } }))} />
                                           <TextField label={t("programmerPortal.pricing.notes")} value={draft.notes} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { ...draft, notes: event.target.value } }))} />
                                         </div>
                                         <div className={styles.vehicleLinkPriceEditorActions}>
                                           <Button variant="primary" onClick={() => void handleSubmitVehicleServicePricing(mapping)} disabled={isSaving || !draft.programmerPrice.trim() || !draft.sellingPrice.trim()}><Send size={16} />{t("programmerPortal.ecu.savePrice")}</Button>
                                           <Button variant="secondary" onClick={() => handleCancelVehicleServicePricing(mapping.id)} disabled={isSaving}>{t("common.cancel")}</Button>
                                         </div>
                                       </div>
                                     )}
                                  </div>
                                );
                              })}
                              {availableServices.length > 0 ? (
                                 <div className={styles.vehicleLinkAddServicePanel}>
                                   <div><strong>{t("programmerPortal.ecu.addServiceTitle")}</strong><span>{t("programmerPortal.ecu.addServiceHint")}</span></div>
                                   <div className={styles.vehicleLinkAddService}>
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
            <div className={`${styles.agentsWorkspace} ${styles.agentsAccent}`}>
              <article className={`${styles.panel} ${styles.agentListPanel}`}>
                <div className={styles.agentListHeader}>
                  <div className={styles.agentListTitle}>
                    <h3>{t("programmerPortal.agents.list")}</h3>
                    <span>{t("programmerPortal.agents.agentCount", { count: ecuAgents.length })}</span>
                  </div>
                  <div className={styles.agentListToolbar}>
                    <TextField className={styles.agentSearchField} value={ecuAgentSearch} onChange={(event) => setEcuAgentSearch(event.target.value)} placeholder={t("programmerPortal.agents.search")} aria-label={t("programmerPortal.agents.search")} />
                    <Button className={styles.agentAddButton} variant="primary" onClick={() => setIsAgentCreateOpen(true)}><Plus size={17} />{t("programmerPortal.agents.createButton")}</Button>
                  </div>
                </div>
                {ecuAgents.filter((agent) => !ecuAgentSearch.trim() || `${agent.firstName ?? ""} ${agent.lastName ?? ""}`.toLowerCase().includes(ecuAgentSearch.toLowerCase()) || (agent.phone ?? "").includes(ecuAgentSearch) || (agent.email ?? "").toLowerCase().includes(ecuAgentSearch.toLowerCase()) || agent.agentCode.toLowerCase().includes(ecuAgentSearch.toLowerCase())).length === 0 ? (
                  <div className={styles.agentEmptyState}>
                    <div className={styles.agentEmptyIcon}><Users size={24} /></div>
                    <strong>{t(ecuAgentSearch.trim() ? "programmerPortal.agents.noSearchResults" : "programmerPortal.agents.noAgents")}</strong>
                    {!ecuAgentSearch.trim() && <Button variant="secondary" onClick={() => setIsAgentCreateOpen(true)}><UserPlus size={15} />{t("programmerPortal.agents.createButton")}</Button>}
                  </div>
                ) : (
                  <div className={styles.agentGrid}>{ecuAgents.filter((agent) => !ecuAgentSearch.trim() || `${agent.firstName ?? ""} ${agent.lastName ?? ""}`.toLowerCase().includes(ecuAgentSearch.toLowerCase()) || (agent.phone ?? "").includes(ecuAgentSearch) || (agent.email ?? "").toLowerCase().includes(ecuAgentSearch.toLowerCase()) || agent.agentCode.toLowerCase().includes(ecuAgentSearch.toLowerCase())).map((agent) => {
                    const fullName = `${agent.firstName ?? ""} ${agent.lastName ?? ""}`.trim();
                    return (
                      <article className={styles.agentCard} key={agent.id}>
                        <div className={styles.agentCardHeader}>
                          <div className={styles.agentAvatar}>{fullName.slice(0, 2).toUpperCase() || <UserPlus size={18} />}</div>
                          <div className={styles.agentCardIdentity}><strong>{fullName}</strong><span>{agent.phone || "—"}</span></div>
                          <span className={`${styles.agentStatus} ${agent.isActive ? styles.agentStatusActive : styles.agentStatusInactive}`}><span />{t(agent.isActive ? "common.active" : "common.inactive")}</span>
                        </div>
                        <div className={styles.agentCardDetails}>
                          <div><span>{t("programmerPortal.agents.code")}</span><strong>{agent.agentCode}</strong></div>
                          <div><span>{t("programmerPortal.agents.type", { defaultValue: "Programmer agent type" })}</span><strong>{agent.programmerAgentTypeName || "—"}</strong></div>
                          {agent.email && <div><span>{t("programmerPortal.agents.email")}</span><strong title={agent.email}>{agent.email}</strong></div>}
                        </div>
                        <div className={styles.agentCardActions}>
                          <Button size="small" variant="secondary" onClick={() => { setOrderAgentId(agent.agentId); setOrderRequestPage(1); setIsOrderComposerOpen(false); setAgentOrderStatus("All"); navigateToSection("agentOrders"); }}><ClipboardList size={15} />{t("programmerPortal.agents.viewOrders")}</Button>
                          <Button size="small" variant="secondary" onClick={() => { setOrderAgentId(agent.agentId); setOrderRequestPage(1); setIsOrderComposerOpen(true); navigateToSection("agentOrders"); }}><ShoppingCart size={15} />{t("programmerPortal.agents.createOrder")}</Button>
                          <Button size="small" variant="secondary" onClick={() => { setEditingEcuAgent(agent); setEditEcuAgentFirstName(agent.firstName ?? ""); setEditEcuAgentLastName(agent.lastName ?? ""); setEditEcuAgentPhone(agent.phone ?? ""); setEditEcuAgentEmail(agent.email ?? ""); setEditEcuAgentTypeId(agent.programmerAgentTypeId ?? ""); }}><Pencil size={15} />{t("programmerPortal.agents.edit", { defaultValue: "Edit" })}</Button>
                        </div>
                      </article>
                    );
                  })}</div>
                )}
              </article>
            </div>
          ) : activeSection === "settings" && settingsTab === "agentTypes" ? (
            <div className={`${styles.agentsWorkspace} ${styles.agentsAccent} ${styles.agentTypesWorkspace}`}>
              {settingsSectionTabs}
              <article className={`${styles.panel} ${styles.agentTypesPanel}`}>
                <div className={styles.panelHeader}><h3>{t("programmerPortal.settings.agentTypesTab")}</h3></div>
                <div className={`${styles.formGrid} ${styles.agentTypeCreateGrid}`}>
                  <TextField label={t("programmerPortal.agentTypes.name", { defaultValue: "Type name" })} value={newProgrammerAgentTypeName} onChange={(event) => setNewProgrammerAgentTypeName(event.target.value)} />
                  <TextField label={t("programmerPortal.agentTypes.description", { defaultValue: "Description" })} value={newProgrammerAgentTypeDescription} onChange={(event) => setNewProgrammerAgentTypeDescription(event.target.value)} />
                  <Button variant="primary" onClick={() => void handleCreateProgrammerAgentType()} disabled={isSaving || !newProgrammerAgentTypeName.trim()}><Plus size={15} />{t("programmerPortal.agentTypes.create", { defaultValue: "Create type" })}</Button>
                </div>
                <div className={styles.agentGrid}>
                  {programmerAgentTypes.map((type) => <article className={styles.agentCard} key={type.id}>
                    <div className={`${styles.agentCardHeader} ${styles.agentTypeCardHeader}`}><div className={styles.agentCardIdentity}><strong>{type.name}</strong><span>{type.description || t("programmerPortal.agentTypes.noDescription", { defaultValue: "No description" })}</span></div><span className={`${styles.agentStatus} ${type.isActive ? styles.agentStatusActive : styles.agentStatusInactive}`}><span />{t(type.isActive ? "common.active" : "common.inactive")}</span></div>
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
                      <div className={styles.agentTypeEditActions}>
                        <Button size="small" variant="secondary" onClick={() => { setEditingProgrammerAgentTypeId(type.id); setEditProgrammerAgentTypeName(type.name); setEditProgrammerAgentTypeDescription(type.description ?? ""); }} disabled={isSaving}>{t("programmerPortal.agentTypes.edit", { defaultValue: "Edit" })}</Button>
                        <Button size="small" variant="secondary" onClick={() => void handleToggleProgrammerAgentType(type)} disabled={isSaving}>{t(type.isActive ? "common.deactivate" : "common.activate", { defaultValue: type.isActive ? "Deactivate" : "Activate" })}</Button>
                      </div>
                    )}
                  </article>)}
                </div>
                {programmerAgentTypes.some((type) => type.isActive) ? <>
                  <p className={styles.agentTypePriceNote}>{t("programmerPortal.agentTypes.priceCatalogSeparation", { defaultValue: "Agent Type prices are separate from the Admin-reviewed operator catalog. Default does not copy or inherit those prices; configure each type separately." })}</p>
                  <div className={`${styles.formGrid} ${styles.agentTypePriceGrid}`}>
                    <Select label={t("programmerPortal.agentTypes.selectType", { defaultValue: "Agent type" })} value={selectedProgrammerAgentTypeId} onChange={(event) => setSelectedProgrammerAgentTypeId(event.target.value)}>
                      <option value="">{t("common.select")}</option>
                      {programmerAgentTypes.filter((type) => type.isActive).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                    </Select>
                    <MultiSelect
                      label={t("programmerPortal.agentTypes.selectService", { defaultValue: "Vehicle ECU service" })}
                      value={typeServiceIds}
                      onChange={setTypeServiceIds}
                      options={myVehicleServices.map((mapping) => ({
                        value: mapping.id.toString(),
                        label: `${mapping.vehicleName} · ${mapping.ecuManufacturer} ${mapping.ecuModel} · ${mapping.serviceName}`,
                      }))}
                      searchable
                      dropdownMaxHeight={480}
                      searchPlaceholder={t("programmerPortal.agentTypes.searchServices", { defaultValue: "Search ECU services..." })}
                      placeholder={t("programmerPortal.agentTypes.selectServicesPlaceholder", { defaultValue: "Select one or more services" })}
                    />
                    <TextField label={t("programmerPortal.pricing.programmerPrice")} type="number" min="0" step="0.01" value={typeProgrammerPrice} onChange={(event) => setTypeProgrammerPrice(event.target.value)} />
                    <Button variant="primary" onClick={() => void handleSaveProgrammerAgentTypePrice()} disabled={isSaving || !selectedProgrammerAgentTypeId || !typeServiceIds.length}><Send size={15} />{t("programmerPortal.agentTypes.savePrice", { defaultValue: "Save service price" })}</Button>
                  </div>
                  <div className={`${styles.submissionTable} ${styles.agentTypePriceTable}`}>
                    {typePrices.map((price) => {
                      const mapping = myVehicleServices.find((item) => item.id === price.vehicleEcuServiceId);
                      return <div className={styles.submissionTableRow} key={price.id}>
                        <div><strong>{mapping ? `${mapping.vehicleName} · ${mapping.ecuManufacturer} ${mapping.ecuModel} · ${mapping.serviceName}` : `#${price.vehicleEcuServiceId}`}</strong></div>
                        <span>{formatMoney(price.programmerPrice)}</span>
                        <Button className={styles.agentTypePriceEditButton} size="small" variant="secondary" onClick={() => handleEditProgrammerAgentTypePrice(price)} disabled={isSaving}>{t("programmerPortal.agentTypes.editPrice", { defaultValue: "Edit price" })}</Button>
                      </div>;
                    })}
                    {!typePrices.length && <div className={styles.emptyState}>{t("programmerPortal.agentTypes.noPrices", { defaultValue: "No prices configured for this type." })}</div>}
                  </div>
                </> : <div className={styles.emptyState}>{t("programmerPortal.agentTypes.createTypeFirst", { defaultValue: "Create an active type to configure prices." })}</div>}
              </article>
            </div>
          ) : activeSection === "agentOrders" ? (
            <ProgrammerServiceOrders
              mode="programmer"
              serviceCatalog={myVehicleServices}
              pricingCatalog={ecuEntries}
              initialAgentId={orderAgentId || undefined}
              initialOrderId={focusedOrderId}
              notificationRefreshKey={notificationRefreshKey}
            />
          ) : activeSection === "servicePayments" ? (
            <ProgrammerServiceOrders
              mode="programmer"
              view="payments"
              serviceCatalog={myVehicleServices}
              pricingCatalog={ecuEntries}
              initialPaymentId={focusedPaymentId}
              notificationRefreshKey={notificationRefreshKey}
            />
          ) : activeSection === "shopOrders" ? (
            <div className={`${styles.agentsWorkspace} ${styles.orderAccent}`}>
              <article className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h3>{t("programmerPortal.agentOrders.title")}</h3>
                  <Button className={styles.orderCreateButton} variant="primary" onClick={() => setIsOrderComposerOpen((open) => !open)} disabled={!orderAgentId || isSaving}>
                    <ShoppingCart size={15} />{t(isOrderComposerOpen ? "programmerPortal.agentOrders.cancelCreate" : "programmerPortal.agents.createOrder")}
                  </Button>
                </div>
                {!ecuAgents.length && !isLoadingOrderShops ? (
                  <div className={styles.emptyState}>{t("programmerPortal.agentOrders.noAssignedAgent")}</div>
                ) : (
                  <>
                    {isOrderComposerOpen && (
                      <div className={styles.orderComposer}>
                        <div className={styles.formGrid}>
                          <Select label={t("programmerPortal.agents.list")} value={orderAgentId} onChange={(event) => { setOrderAgentId(event.target.value); setOrderRequestPage(1); }}>
                            <option value="">{t("common.select")}</option>
                            {ecuAgents.filter((agent) => agent.isActive).map((agent) => <option key={agent.agentId} value={agent.agentId}>{`${agent.firstName ?? ""} ${agent.lastName ?? ""}`.trim()} · {agent.agentCode}</option>)}
                          </Select>
                          <Select label={t("programmerPortal.agentOrders.shop")} value={orderShopId} onChange={(event) => { setOrderShopId(event.target.value); setOrderProductId(""); setOrderCart({}); }}>
                            <option value="">{t("common.select")}</option>
                            {orderShops.map((shop) => <option key={shop.id} value={shop.id}>{shop.code}</option>)}
                          </Select>
                          <Select label={t("programmerPortal.agentOrders.product")} value={orderProductId} onChange={(event) => setOrderProductId(event.target.value)} disabled={isLoadingOrderProducts || !orderShopProducts.length} searchable>
                            <option value="">{t("common.select")}</option>
                            {orderShopProducts.filter((product) => product.quantity > 0).map((product) => {
                              const productId = product.productId ?? product.product?.id;
                              if (productId == null) return null;
                              return <option key={productId} value={productId}>{product.product?.name || product.product?.code || `#${productId}`} · {t("programmerPortal.agentOrders.stock", { count: product.quantity })}</option>;
                            })}
                          </Select>
                          <div className={styles.actions}><Button variant="secondary" onClick={handleAddOrderProduct} disabled={!orderProductId || isLoadingOrderProducts}><Plus size={15} />{t("programmerPortal.agentOrders.addProduct")}</Button></div>
                        </div>
                        {isLoadingOrderProducts && <p className={styles.vehicleLinkNotice}>{t("common.loading")}</p>}
                        {Object.entries(orderCart).length > 0 && (
                          <div className={styles.orderCartList}>
                            {Object.entries(orderCart).map(([productId, quantity]) => {
                              const product = orderShopProducts.find((item) => (item.productId ?? item.product?.id) === Number(productId));
                              const name = product?.product?.name || product?.product?.code || `#${productId}`;
                              return <div className={styles.orderCartRow} key={productId}>
                                <span>{name}</span>
                                <div className={styles.orderCartQuantity}>
                                  <button type="button" aria-label={t("programmerPortal.agentOrders.decreaseQuantity")} onClick={() => setOrderCart((cart) => {
                                    const next = { ...cart };
                                    if (next[Number(productId)] <= 1) delete next[Number(productId)];
                                    else next[Number(productId)] -= 1;
                                    return next;
                                  })}><CircleMinus size={16} /></button>
                                  <strong>{quantity}</strong>
                                  <button type="button" aria-label={t("programmerPortal.agentOrders.increaseQuantity")} onClick={() => setOrderCart((cart) => ({ ...cart, [Number(productId)]: Math.min((cart[Number(productId)] ?? 0) + 1, product?.quantity ?? 1) }))}><Plus size={16} /></button>
                                </div>
                              </div>;
                            })}
                            <Button variant="primary" onClick={() => void handleCreateAgentOrder()} disabled={isSaving || !orderAgentId || !orderShopId}>
                              <Send size={15} />{t(isSaving ? "programmerPortal.agentOrders.submitting" : "programmerPortal.agentOrders.submitOrder")}
                            </Button>
                          </div>
                        )}
                        {!isLoadingOrderProducts && orderShopId && !orderShopProducts.some((product) => product.quantity > 0) && <p className={styles.vehicleLinkNotice}>{t("programmerPortal.agentOrders.noProducts")}</p>}
                      </div>
                    )}
                    <div className={styles.orderStatusTabs}>{(["All", "Pending", "Approved", "Rejected"] as const).map((status) => (
                      <button key={status} type="button" className={agentOrderStatus === status ? styles.orderStatusActive : ""} onClick={() => { setAgentOrderStatus(status); setOrderRequestPage(1); }}>{t(`programmerPortal.agentOrders.statuses.${status}`)}</button>
                    ))}</div>
                    <div className={styles.orderStats}>
                      <div><span>{t("programmerPortal.agentOrders.pending")}</span><strong>{orderRequestCounts.Pending}</strong></div>
                      <div><span>{t("programmerPortal.agentOrders.approved")}</span><strong>{orderRequestCounts.Approved}</strong></div>
                      <div><span>{t("programmerPortal.agentOrders.rejected")}</span><strong>{orderRequestCounts.Rejected}</strong></div>
                    </div>
                    {isLoadingOrderRequests ? <div className={styles.loadingCard}><PrpServiceLoader ariaLabel={t("common.loading")} /></div> : (() => {
                      return orderRequests.length === 0
                        ? <div className={styles.emptyState}><ShoppingCart size={22} /><span>{t("programmerPortal.agentOrders.noOrders")}</span></div>
                        : <div className={styles.orderRequestList}>{orderRequests.map((order) => (
                          <article className={styles.orderRequestCard} key={order.id}>
                            <div className={styles.orderRequestHeading}>
                              <div><strong>{order.agentName || order.agentCode}</strong><span>{new Date(order.requestedAt).toLocaleString(i18n.language)}</span></div>
                              <span className={order.status === "Approved" || order.status === 1 ? styles.statusApproved : order.status === "Rejected" || order.status === 2 ? styles.statusRejected : styles.statusPending}>{t(`programmerPortal.agentOrders.statuses.${typeof order.status === "number" ? ["Pending", "Approved", "Rejected"][order.status] : order.status}`)}</span>
                            </div>
                            <div className={styles.agentCardMeta}><span>{t("programmerPortal.agentOrders.shop")}</span><strong>{orderShops.find((shop) => shop.id === order.shopId)?.code ?? order.shopId ?? "—"}</strong></div>
                            <div className={styles.orderRequestItems}>{order.items.map((item) => {
                              const catalogProduct = Number(orderShopId) === order.shopId
                                ? orderShopProducts.find((product) => (product.productId ?? product.product?.id) === item.productId)
                                : undefined;
                              return <span key={item.productId}>{item.productName || item.productCode || catalogProduct?.product?.name || catalogProduct?.product?.code || `#${item.productId}`} × {item.quantity}</span>;
                            })}</div>
                            {order.decisionNote && <p className={styles.agentNotes}>{t("programmerPortal.agentOrders.decisionNote")}: {order.decisionNote}</p>}
                            {order.posSaleId && <div className={styles.agentCardMeta}><span>{t("programmerPortal.agentOrders.saleId")}</span><strong>{order.posSaleId}</strong></div>}
                          </article>
                        ))}</div>;
                    })()}
                    {orderRequestTotalItems > 50 && (
                      <div className={styles.orderPagination}>
                        <Button size="small" variant="secondary" disabled={orderRequestPage <= 1 || isLoadingOrderRequests} onClick={() => setOrderRequestPage((page) => page - 1)}>{t("programmerPortal.agentOrders.previous")}</Button>
                        <span>{t("programmerPortal.agentOrders.page", { page: orderRequestPage, total: Math.ceil(orderRequestTotalItems / 50) })}</span>
                        <Button size="small" variant="secondary" disabled={orderRequestPage >= Math.ceil(orderRequestTotalItems / 50) || isLoadingOrderRequests} onClick={() => setOrderRequestPage((page) => page + 1)}>{t("programmerPortal.agentOrders.next")}</Button>
                      </div>
                    )}
                  </>
                )}
              </article>
            </div>
          ) : activeSection === "submissions" ? (
            <article className={`${styles.panel} ${styles.submissionAccent}`}>
                <div className={styles.panelHeader}><h3>{t("programmerPortal.submissions.title")}</h3></div>
                {ecuEntries.length === 0 && legacyEntries.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.noSubmissions")}</div> : (
                  <div className={styles.submissionTable}>
                    {ecuEntries.map((entry) => (
                      <div className={styles.submissionTableRow} key={`ecu-${entry.id}`}>
                        <div><span className={styles.rowType}>ECU</span><strong>{entry.ecuManufacturer} {entry.ecuModel}</strong><small>{entry.serviceName}{entry.hardwareNumber ? ` · HW ${entry.hardwareNumber}` : ""}</small></div>
                        <div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(entry.programmerPrice)}</strong></div>
                        <div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div>
                        <span className={statusClass(entry.status)}><StatusIcon status={entry.status} />{statusLabels[entry.status]}</span>
                      </div>
                    ))}
                    {legacyEntries.map((entry) => (
                      <div className={styles.submissionTableRow} key={`legacy-${entry.id}`}>
                        <div><span className={styles.rowType}>{t("programmerPortal.submissions.legacy")}</span><strong>{entry.vehicleName}</strong><small>{entry.serviceName}</small></div>
                        <div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(entry.serviceCost)}</strong></div>
                        <div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div>
                        <span className={statusClass(entry.isActive ? 1 : 3)}><StatusIcon status={entry.isActive ? 1 : 3} />{entry.isActive ? t("common.active") : t("common.inactive")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
          ) : (
            <ProgrammerFinancialReport />
          )}
        </section>
      </div>

      <nav className={styles.mobileNavigation} aria-label={t("programmerPortal.navigation")}>
        {navItems.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={activeSection === id ? styles.mobileNavActive : ""} onClick={() => navigateToSection(id)}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
      </nav>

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

  async function handleLinkServiceWithId(serviceId: number) {
    const ecuId = Number(selectedEcuId);
    const links = selectedVehicleIds.map((id) => vehicleLinks.find((item) => item.vehicleDefinitionId === id && item.ecuId === ecuId && item.isActive && item.approvalStatus === 1)).filter((link): link is VehicleEcuDto => Boolean(link));
    if (links.length === 0) {
      toast.error(t("programmerPortal.ecu.linkVehicleFirst"));
      return;
    }
    setIsSaving(true);
    try {
      for (const link of links) {
        const existing = vehicleServices.find((mapping) => mapping.vehicleEcuId === link.id && mapping.serviceId === serviceId);
        if (existing) continue;
        await linkVehicleEcuService(link.id, serviceId);
      }
      const refreshed = await Promise.all(selectedVehicleIds.map((id) => getVehicleEcuServices(id)));
      const mappings = refreshed.flat();
      setVehicleServices(mappings);
      setSelectedServiceId(String(serviceId));
      const readyCount = links.filter((link) => mappings.some((mapping) => mapping.vehicleEcuId === link.id && mapping.serviceId === serviceId && mapping.isActive)).length;
      if (readyCount === selectedVehicleIds.length) {
        toast.success(t("programmerPortal.ecu.serviceLinked"));
      } else {
        toast.info(t("programmerPortal.ecu.servicesReadyForPricing", { ready: readyCount, total: selectedVehicleIds.length }));
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.ecu.serviceLinkFailed"));
    } finally {
      setIsSaving(false);
    }
  }
};
