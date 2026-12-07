import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import {
  BarChart3,
  BriefcaseBusiness,
  CarFront,
  CheckCircle2,
  CircleMinus,
  Cpu,
  Globe,
  Info,
  Search,
  LayoutDashboard,
  LogOut,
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
import type {
  ProgrammingPricingEntry,
  ProgrammingServiceItem,
  VehicleDefinitionLookups,
  VehicleDefinitionSearchItem,
} from "@/types/settings";
import { mapApiCodeToI18nCode, mapI18nCodeToApiCode } from "@/utils/languageMapping";
import styles from "./ProgrammerPortal.module.css";

type ProgrammerSection = "overview" | "ecu" | "agents" | "agentOrders" | "submissions" | "report";
type EcuMode = "existing" | "propose";

type VehicleServicePriceDraft = {
  programmerPrice: string;
  sellingPrice: string;
  notes: string;
};

type ProgrammerEcuAgentDraft = {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  agentType: string;
  status: "Active" | "Inactive";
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
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector((state) => state.auth.user);

  const [activeSection, setActiveSection] = useState<ProgrammerSection>("overview");
  const [ecuWorkspaceTab, setEcuWorkspaceTab] = useState<"workflow" | "myEcus" | "vehicleLinks">("workflow");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingVehicleLinks, setIsLoadingVehicleLinks] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [lookups, setLookups] = useState<VehicleDefinitionLookups>({ brands: [], models: [], trimNames: [], fuelTypes: [], engines: [], markets: [], driveTypes: [], years: [] });
  const [services, setServices] = useState<ProgrammingServiceItem[]>([]);
  const [legacyEntries, setLegacyEntries] = useState<ProgrammingPricingEntry[]>([]);
  const [ecuEntries, setEcuEntries] = useState<EcuProgrammerPricingDto[]>([]);
  const [myEcus, setMyEcus] = useState<EcuDto[]>([]);
  const [myVehicleEcuLinks, setMyVehicleEcuLinks] = useState<VehicleEcuDto[]>([]);
  const [myVehicleServices, setMyVehicleServices] = useState<VehicleEcuServiceDto[]>([]);
  const [serviceSelectionByLink, setServiceSelectionByLink] = useState<Record<number, string>>({});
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

  const [ecuMode, setEcuMode] = useState<EcuMode>("existing");
  const [ecuStep, setEcuStep] = useState<1 | 2 | 3>(1);
  const [selectedEcuId, setSelectedEcuId] = useState("");
  const [ecuManufacturer, setEcuManufacturer] = useState("");
  const [ecuModel, setEcuModel] = useState("");
  const [hardwareNumber, setHardwareNumber] = useState("");
  const [softwareNumber, setSoftwareNumber] = useState("");
  const [ecuDescription, setEcuDescription] = useState("");

  const [vehicleLinks, setVehicleLinks] = useState<VehicleEcuDto[]>([]);
  const [vehicleServices, setVehicleServices] = useState<VehicleEcuServiceDto[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [programmerPrice, setProgrammerPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [notes, setNotes] = useState("");

  const [ecuAgents, setEcuAgents] = useState<ProgrammerEcuAgentDraft[]>([]);
  const [ecuAgentSearch, setEcuAgentSearch] = useState("");
  const [ecuAgentName, setEcuAgentName] = useState("");
  const [ecuAgentPhone, setEcuAgentPhone] = useState("");
  const [ecuAgentEmail, setEcuAgentEmail] = useState("");
  const [ecuAgentType, setEcuAgentType] = useState("");
  const [ecuAgentNotes, setEcuAgentNotes] = useState("");
  const [agentOrderStatus, setAgentOrderStatus] = useState<"All" | "New" | "Confirmed" | "InProgress" | "Completed" | "Cancelled">("All");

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
  const selectedEcuApprovedLinkCount = selectedVehicleIds.filter((id) => vehicleLinks.some((item) => item.vehicleDefinitionId === id && item.ecuId === Number(selectedEcuId) && item.isActive && item.approvalStatus === 1)).length;
  const selectedServiceReadyMappings = selectedVehicleIds.map((id) => {
    const link = vehicleLinks.find((item) => item.vehicleDefinitionId === id && item.ecuId === Number(selectedEcuId) && item.isActive && item.approvalStatus === 1);
    return vehicleServices.find((mapping) => mapping.vehicleEcuId === link?.id && mapping.serviceId === Number(selectedServiceId) && mapping.isActive);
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
    if (activeSection === "ecu" && ecuWorkspaceTab === "vehicleLinks") {
      void handleRefreshEcuLists();
    }
  }, [activeSection, ecuWorkspaceTab]);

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
        hardwareNumber: hardwareNumber.trim() || undefined,
        softwareNumber: softwareNumber.trim() || undefined,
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
    if (!mapping.isActive || !Number.isFinite(programmerPriceValue) || !Number.isFinite(sellingPriceValue) || programmerPriceValue < 0 || sellingPriceValue < 0) {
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
      toast.success(t("programmerPortal.pricing.submitted"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.pricing.failed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitPricing = async () => {
    const serviceId = Number(selectedServiceId);
    const programmerPriceValue = Number(programmerPrice);
    const sellingPriceValue = Number(sellingPrice);
    const mappings = selectedVehicleIds.map((id) => {
      const vehicleLink = vehicleLinks.find((link) => link.vehicleDefinitionId === id && link.ecuId === Number(selectedEcuId) && link.isActive && link.approvalStatus === 1);
      return vehicleServices.find((mapping) => mapping.vehicleEcuId === vehicleLink?.id && mapping.serviceId === serviceId && mapping.isActive);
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
        setActiveSection("submissions");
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

  const handleCreateEcuAgent = () => {
    if (!ecuAgentName.trim() || !ecuAgentPhone.trim()) {
      toast.error(t("programmerPortal.agents.required"));
      return;
    }

    setEcuAgents((previous) => [
      {
        id: previous.length + 1,
        fullName: ecuAgentName.trim(),
        phone: ecuAgentPhone.trim(),
        email: ecuAgentEmail.trim(),
        agentType: ecuAgentType || t("programmerPortal.agents.noAgentType"),
        status: "Active",
        notes: ecuAgentNotes.trim(),
      },
      ...previous,
    ]);
    setEcuAgentName("");
    setEcuAgentPhone("");
    setEcuAgentEmail("");
    setEcuAgentType("");
    setEcuAgentNotes("");
    toast.success(t("programmerPortal.agents.created"));
  };

  const handleLogout = async () => {
    await dispatch(logout());
    navigate("/login", { replace: true });
  };

  const handleLanguageChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const selectedApiCode = event.target.value;
    i18n.changeLanguage(mapApiCodeToI18nCode(selectedApiCode));
  };

  const navItems: Array<{ id: ProgrammerSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: "overview", label: t("programmerPortal.nav.overview"), icon: LayoutDashboard },
    { id: "ecu", label: t("programmerPortal.nav.ecuWorkflow"), icon: Cpu },
    { id: "agents", label: t("programmerPortal.nav.agents"), icon: Users },
    { id: "agentOrders", label: t("programmerPortal.nav.agentOrders"), icon: ShoppingCart },
    { id: "submissions", label: t("programmerPortal.nav.submissions"), icon: BriefcaseBusiness },
    { id: "report", label: t("programmerPortal.nav.report"), icon: BarChart3 },
  ];

  const currentNavItem = navItems.find((item) => item.id === activeSection);
  const currentTitle = currentNavItem?.label ?? "";
  const CurrentSectionIcon = currentNavItem?.icon;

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
            <span className={styles.eyebrow}>{activeSection === "ecu" ? t("programmerPortal.ecu.pageEyebrow") : t("programmerPortal.eyebrow")}</span>
            <h1>{activeSection === "ecu" ? t("programmerPortal.ecu.pageTitle") : t("programmerPortal.title")}</h1>
            <p>{authUser?.username ? `${t("programmerPortal.loggedAs")}: ${authUser.username}` : ""}</p>
          </div>
        </div>
        <div className={styles.headerActions}>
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
              <button key={id} type="button" className={activeSection === id ? styles.navActive : ""} onClick={() => setActiveSection(id)}>
                <Icon size={18} />
                {!isSidebarCollapsed && <span>{label}</span>}
              </button>
            ))}
          </nav>
        </aside>

        <section className={styles.content}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>{activeSection === "ecu" ? t("programmerPortal.ecu.pageEyebrow") : t("programmerPortal.workspace")}</span>
              <h2 className={styles.sectionPageHeading}>
                {CurrentSectionIcon && <CurrentSectionIcon size={21} aria-hidden="true" />}
                {activeSection === "ecu" ? t("programmerPortal.ecu.pageTitle") : currentTitle}
              </h2>
              {activeSection === "ecu" && <p className={styles.ecuPageDescription}>{t("programmerPortal.ecu.pageDescription")}</p>}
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
                <button type="button" className={styles.actionCard} onClick={() => setActiveSection("ecu")}><Cpu size={22} /><div><strong>{t("programmerPortal.actions.submitEcu")}</strong><span>{t("programmerPortal.actions.submitEcuHint")}</span></div></button>
                <button type="button" className={styles.actionCard} onClick={() => setActiveSection("agents")}><UserPlus size={22} /><div><strong>{t("programmerPortal.actions.manageAgents")}</strong><span>{t("programmerPortal.actions.manageAgentsHint")}</span></div></button>
                <button type="button" className={styles.actionCard} onClick={() => setActiveSection("agentOrders")}><ShoppingCart size={22} /><div><strong>{t("programmerPortal.actions.viewAgentOrders")}</strong><span>{t("programmerPortal.actions.viewAgentOrdersHint")}</span></div></button>
                <button type="button" className={styles.actionCard} onClick={() => setActiveSection("submissions")}><BriefcaseBusiness size={22} /><div><strong>{t("programmerPortal.actions.viewSubmissions")}</strong><span>{t("programmerPortal.actions.viewSubmissionsHint")}</span></div></button>
              </div>

              <article className={styles.panel}>
                <div className={styles.panelHeader}><h3>{t("programmerPortal.recent")}</h3><button type="button" onClick={() => setActiveSection("submissions")}>{t("common.showAll")}</button></div>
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
          ) : activeSection === "ecu" ? (
            <div className={styles.ecuWizard}>
              <div className={styles.ecuWorkspaceTabs} role="tablist" aria-label={t("programmerPortal.ecu.workspaceTabs")}>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "workflow"} className={ecuWorkspaceTab === "workflow" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("workflow")}><Cpu size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.workflowTab")}</span></button>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "myEcus"} className={ecuWorkspaceTab === "myEcus" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("myEcus")}><ClipboardList size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.myProposals")}</span></button>
                <button type="button" role="tab" aria-selected={ecuWorkspaceTab === "vehicleLinks"} className={ecuWorkspaceTab === "vehicleLinks" ? styles.ecuWorkspaceTabActive : ""} onClick={() => setEcuWorkspaceTab("vehicleLinks")}><Link2 size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.vehicleLinksTab")}</span></button>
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
                        <TextField id="ecu-hardware" value={hardwareNumber} onChange={(event) => setHardwareNumber(event.target.value)} />
                      </EcuProposalField>
                      <EcuProposalField id="ecu-software" label={t("programmerPortal.ecu.software")} info={t("programmerPortal.ecu.softwareInfo")} infoAction={t("programmerPortal.ecu.fieldInfoAction", { field: t("programmerPortal.ecu.software") })}>
                        <TextField id="ecu-software" value={softwareNumber} onChange={(event) => setSoftwareNumber(event.target.value)} />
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
              ) : ecuWorkspaceTab === "myEcus" ? (
                <article className={`${styles.panel} ${styles.submissionAccent}`}>
                  <div className={styles.panelHeader}><h3>{t("programmerPortal.ecu.myProposals")}</h3><button type="button" onClick={() => void handleRefreshEcuLists()}><RefreshCw size={15} /> {t("common.refresh")}</button></div>
                  {myEcus.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noProposals")}</div> : (
                    <div className={styles.submissionTable}>
                      {myEcus.map((ecu) => (
                        <div className={styles.submissionTableRow} key={`my-ecu-${ecu.id}`}>
                          <div><span className={styles.rowType}>ECU</span><strong>{ecu.manufacturer} {ecu.model}</strong><small>{[ecu.hardwareNumber && `HW ${ecu.hardwareNumber}`, ecu.softwareNumber && `SW ${ecu.softwareNumber}`].filter(Boolean).join(" · ") || ecu.createdAt.slice(0, 10)}</small></div>
                          <span className={statusClass(ecu.approvalStatus)}><StatusIcon status={ecu.approvalStatus} />{ecuStatusLabel(ecu.approvalStatus, t)}</span>
                          <div>{ecu.approvalStatus === 2 && ecu.rejectionReason && <><span>{t("programmerPortal.ecu.rejectionReason")}</span><strong>{ecu.rejectionReason}</strong></>}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ) : (
                <article className={`${styles.panel} ${styles.submissionAccent}`}>
                  <div className={styles.panelHeader}><h3>{t("programmerPortal.ecu.vehicleLinksTitle")}</h3><button type="button" onClick={() => void handleRefreshEcuLists()}><RefreshCw size={15} /> {t("common.refresh")}</button></div>
                  {isLoadingMyVehicleServices ? <div className={styles.lookupLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div> : myVehicleEcuLinks.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.ecu.noVehicleLinks")}</div> : (
                    <div className={styles.vehicleLinkList}>
                      {myVehicleEcuLinks.map((link) => {
                        const mappings = myVehicleServices.filter((mapping) => mapping.vehicleEcuId === link.id);
                        const availableServices = services.filter((service) => !mappings.some((mapping) => mapping.serviceId === service.id));
                        const canManageServices = link.isActive && link.approvalStatus === 1;
                        return (
                          <section className={styles.vehicleLinkCard} key={`my-vehicle-ecu-${link.id}`}>
                            <div className={styles.vehicleLinkHeader}>
                              <div><span className={styles.rowType}>{link.vehicleName}</span><strong>{link.ecuManufacturer} {link.ecuModel}</strong><small>{[link.hardwareNumber && `HW ${link.hardwareNumber}`, link.softwareNumber && `SW ${link.softwareNumber}`].filter(Boolean).join(" · ") || link.createdAt.slice(0, 10)}</small></div>
                              <span className={statusClass(link.approvalStatus)}><StatusIcon status={link.approvalStatus} />{ecuStatusLabel(link.approvalStatus, t)}</span>
                            </div>
                            {link.approvalStatus === 2 && link.rejectionReason && <div className={styles.vehicleLinkNotice}><strong>{t("programmerPortal.ecu.rejectionReason")}:</strong> {link.rejectionReason}</div>}
                            {!canManageServices ? (
                              <div className={styles.vehicleLinkNotice}>{t("programmerPortal.ecu.vehicleLinkMustBeApproved")}</div>
                            ) : (
                              <div className={styles.vehicleLinkServices}>
                                <h4>{t("programmerPortal.ecu.servicesAndPrices")}</h4>
                                {mappings.map((mapping) => {
                                  const draft = vehicleServicePriceDrafts[mapping.id] ?? { programmerPrice: "", sellingPrice: "", notes: "" };
                                  const latestPrice = ecuEntries.filter((entry) => entry.vehicleEcuServiceId === mapping.id).sort((left, right) => right.version - left.version)[0];
                                  const mappingStatus = mapping.isActive ? 1 : mapping.approvalStatus;
                                  const isMappingActive = mapping.isActive;
                                  return (
                                    <div className={styles.vehicleLinkService} key={mapping.id}>
                                      <div className={styles.vehicleLinkServiceHeader}><strong>{mapping.serviceName}</strong><span className={statusClass(mappingStatus)}><StatusIcon status={mappingStatus} />{mapping.isActive ? t("common.active") : ecuStatusLabel(mappingStatus, t)}</span></div>
                                      {mapping.approvalStatus === 2 && mapping.rejectionReason && <div className={styles.vehicleLinkNotice}><strong>{t("programmerPortal.ecu.rejectionReason")}:</strong> {mapping.rejectionReason}</div>}
                                      {isMappingActive && (
                                        <>
                                          {latestPrice && <div className={styles.vehicleLinkPriceStatus}><span className={statusClass(latestPrice.status)}><StatusIcon status={latestPrice.status} />{statusLabels[latestPrice.status]}</span><span>{formatMoney(latestPrice.programmerPrice)} / {formatMoney(latestPrice.sellingPrice)}</span></div>}
                                          <div className={styles.vehicleLinkPriceForm}>
                                            <TextField label={t("programmerPortal.pricing.programmerPrice")} type="number" min="0" step="0.01" value={draft.programmerPrice} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { ...draft, programmerPrice: event.target.value } }))} />
                                            <TextField label={t("programmerPortal.pricing.sellingPrice")} type="number" min="0" step="0.01" value={draft.sellingPrice} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { ...draft, sellingPrice: event.target.value } }))} />
                                            <TextField label={t("programmerPortal.pricing.notes")} value={draft.notes} onChange={(event) => setVehicleServicePriceDrafts((previous) => ({ ...previous, [mapping.id]: { ...draft, notes: event.target.value } }))} />
                                            <Button variant="primary" onClick={() => void handleSubmitVehicleServicePricing(mapping)} disabled={isSaving || !draft.programmerPrice.trim() || !draft.sellingPrice.trim()}><Send size={16} />{t("programmerPortal.ecu.submitPrice")}</Button>
                                          </div>
                                        </>
                                      )}
                                      </div>
                                  );
                                })}
                                {availableServices.length > 0 ? (
                                  <div className={styles.vehicleLinkAddService}>
                                    <Select label={t("programmerPortal.ecu.selectService")} value={serviceSelectionByLink[link.id] ?? ""} onChange={(event) => setServiceSelectionByLink((previous) => ({ ...previous, [link.id]: event.target.value }))}>
                                      <option value="">{t("common.select")}</option>
                                      {availableServices.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                                    </Select>
                                    <Button variant="secondary" onClick={() => void handleAddServiceToVehicleLink(link)} disabled={isSaving || !serviceSelectionByLink[link.id]}>{t("programmerPortal.ecu.proposeService")}</Button>
                                  </div>
                                ) : <div className={styles.vehicleLinkNotice}>{mappings.length > 0 ? t("programmerPortal.ecu.servicesAlreadyLinked") : t("programmerPortal.ecu.noServicesAvailable")}</div>}
                              </div>
                            )}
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
              <article className={styles.panel}>
                <div className={styles.panelHeader}><h3>{t("programmerPortal.agents.create")}</h3></div>
                <div className={styles.formGrid}>
                  <TextField label={t("programmerPortal.agents.fullName")} value={ecuAgentName} onChange={(event) => setEcuAgentName(event.target.value)} placeholder={t("programmerPortal.agents.fullNamePlaceholder")} />
                  <TextField label={t("programmerPortal.agents.phone")} value={ecuAgentPhone} onChange={(event) => setEcuAgentPhone(event.target.value)} placeholder="+374" />
                  <TextField label={t("programmerPortal.agents.email")} value={ecuAgentEmail} onChange={(event) => setEcuAgentEmail(event.target.value)} placeholder="agent@example.com" />
                  <Select label={t("programmerPortal.agents.agentType")} value={ecuAgentType} onChange={(event) => setEcuAgentType(event.target.value)}>
                    <option value="">{t("common.select")}</option>
                    <option value="Standard">Standard</option>
                    <option value="VIP">VIP</option>
                    <option value="Partner">Partner</option>
                  </Select>
                  <TextField label={t("programmerPortal.agents.notes")} value={ecuAgentNotes} onChange={(event) => setEcuAgentNotes(event.target.value)} />
                </div>
                <div className={styles.actions}><Button variant="primary" onClick={handleCreateEcuAgent} disabled={!ecuAgentName.trim() || !ecuAgentPhone.trim()}><UserPlus size={16} />{t("programmerPortal.agents.createButton")}</Button></div>
              </article>

              <article className={styles.panel}>
                <div className={styles.panelHeader}><h3>{t("programmerPortal.agents.list")}</h3><TextField value={ecuAgentSearch} onChange={(event) => setEcuAgentSearch(event.target.value)} placeholder={t("programmerPortal.agents.search")} /></div>
                {ecuAgents.filter((agent) => !ecuAgentSearch.trim() || agent.fullName.toLowerCase().includes(ecuAgentSearch.toLowerCase()) || agent.phone.includes(ecuAgentSearch)).length === 0 ? (
                  <div className={styles.emptyState}>{t("programmerPortal.agents.noAgents")}</div>
                ) : (
                  <div className={styles.agentGrid}>{ecuAgents.filter((agent) => !ecuAgentSearch.trim() || agent.fullName.toLowerCase().includes(ecuAgentSearch.toLowerCase()) || agent.phone.includes(ecuAgentSearch)).map((agent) => (
                    <article className={styles.agentCard} key={agent.id}>
                      <div className={styles.agentCardHeader}><div className={styles.agentAvatar}>{agent.fullName.slice(0, 2).toUpperCase()}</div><div><strong>{agent.fullName}</strong><span>{agent.phone}</span></div><span className={styles.statusApproved}>{agent.status}</span></div>
                      <div className={styles.agentCardMeta}><span>{t("programmerPortal.agents.agentType")}</span><strong>{agent.agentType}</strong></div>
                      {agent.email && <div className={styles.agentCardMeta}><span>Email</span><strong>{agent.email}</strong></div>}
                      {agent.notes && <p className={styles.agentNotes}>{agent.notes}</p>}
                      <div className={styles.agentCardActions}><Button size="small" variant="secondary"><ClipboardList size={14} />{t("programmerPortal.agents.viewOrders")}</Button><Button size="small" variant="secondary"><ShoppingCart size={14} />{t("programmerPortal.agents.createOrder")}</Button></div>
                    </article>
                  ))}</div>
                )}
              </article>
            </div>
          ) : activeSection === "agentOrders" ? (
            <article className={`${styles.panel} ${styles.orderAccent}`}>
              <div className={styles.panelHeader}><h3>{t("programmerPortal.agentOrders.title")}</h3></div>
              <div className={styles.orderStatusTabs}>{(["All", "New", "Confirmed", "InProgress", "Completed", "Cancelled"] as const).map((status) => (
                <button key={status} type="button" className={agentOrderStatus === status ? styles.orderStatusActive : ""} onClick={() => setAgentOrderStatus(status)}>{t(`programmerPortal.agentOrders.statuses.${status}`)}</button>
              ))}</div>
              <div className={styles.orderStats}>
                <div><span>{t("programmerPortal.agentOrders.newOrders")}</span><strong>0</strong></div>
                <div><span>{t("programmerPortal.agentOrders.confirmed")}</span><strong>0</strong></div>
                <div><span>{t("programmerPortal.agentOrders.inProgress")}</span><strong>0</strong></div>
                <div><span>{t("programmerPortal.agentOrders.completed")}</span><strong>0</strong></div>
              </div>
              <div className={styles.emptyState}><ShoppingCart size={22} /><span>{t("programmerPortal.agentOrders.noOrders")}</span></div>
            </article>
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
            <article className={`${styles.panel} ${styles.reportAccent}`}><div className={styles.panelHeader}><h3>{t("programmerPortal.report.title")}</h3></div><div className={styles.reportVisual}><BarChart3 size={28} /><div><strong>{t("programmerPortal.report.preparing")}</strong><span>{t("programmerPortal.report.comingSoon")}</span></div></div></article>
          )}
        </section>
      </div>

      <nav className={styles.mobileNavigation} aria-label={t("programmerPortal.navigation")}>
        {navItems.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={activeSection === id ? styles.mobileNavActive : ""} onClick={() => setActiveSection(id)}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
      </nav>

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
