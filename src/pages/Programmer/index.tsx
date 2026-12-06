import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Cpu, Globe, LogOut, Pencil, Plus, RefreshCw, RotateCcw, Save, X } from "lucide-react";

import {
  addProgrammingPricing,
  getMyProgrammerReport,
  getMyProgrammingPricing,
  getProgrammingServices,
  getVehicleDefinitionLookups,
  searchVehicleDefinitions,
  updateMyProgrammingCost,
} from "@/services/settings/programmingPricing";
import {
  Button,
  ConfirmationModal,
  MultiSelect,
  Select,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
  TextField,
} from "@/ui-kit";
import { logout } from "@/store/slices/authSlice";
import { fetchLanguages } from "@/store/slices/languagesSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type {
  ProgrammingPricingEntry,
  ProgrammingServiceItem,
  ProgrammerReportResponse,
  VehicleDefinitionLookups,
} from "@/types/settings";
import { mapApiCodeToI18nCode, mapI18nCodeToApiCode } from "@/utils/languageMapping";

import styles from "./Programmer.module.css";
import { normalizeProgrammerReport } from "./reportUtils";
import {
  createEcu,
  getMyEcuPricing,
  getVehicleEcuLinks,
  getVehicleEcuServices,
  linkVehicleEcu,
  linkVehicleEcuService,
  searchEcus,
  submitEcuProgrammerPricing,
} from "@/services/ecu";
import type {
  EcuDto,
  EcuProgrammerPricingDto,
  VehicleEcuDto,
  VehicleEcuServiceDto,
} from "@/types/ecu";

type ProgrammerTab = "add" | "ecu" | "entries" | "report";

const defaultLookups: VehicleDefinitionLookups = {
  brands: [],
  models: [],
  trimNames: [],
  fuelTypes: [],
  engines: [],
  markets: [],
  driveTypes: [],
};

const formatMoney = (value: number | null | undefined) => {
  if (value == null) {
    return "-";
  }
  return value.toFixed(2);
};

const toDateInputValue = (date: Date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
};

export const ProgrammerPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const languagesState = useAppSelector((state) => state.languages);
  const authUser = useAppSelector((state) => state.auth.user);

  const [lookups, setLookups] = useState<VehicleDefinitionLookups>(defaultLookups);
  const [services, setServices] = useState<ProgrammingServiceItem[]>([]);
  const [myEntries, setMyEntries] = useState<ProgrammingPricingEntry[]>([]);
  const [report, setReport] = useState<ProgrammerReportResponse | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);

  const [ecus, setEcus] = useState<EcuDto[]>([]);
  const [ecuEntries, setEcuEntries] = useState<EcuProgrammerPricingDto[]>([]);
  const [ecuVehicleLinks, setEcuVehicleLinks] = useState<VehicleEcuDto[]>([]);
  const [ecuVehicleServices, setEcuVehicleServices] = useState<VehicleEcuServiceDto[]>([]);
  const [ecuVehicleDefinitionId, setEcuVehicleDefinitionId] = useState(0);
  const [ecuManufacturer, setEcuManufacturer] = useState("");
  const [ecuModel, setEcuModel] = useState("");
  const [ecuHardwareNumber, setEcuHardwareNumber] = useState("");
  const [ecuSoftwareNumber, setEcuSoftwareNumber] = useState("");
  const [ecuDescription, setEcuDescription] = useState("");
  const [selectedEcuId, setSelectedEcuId] = useState("");
  const [selectedVehicleEcuServiceId, setSelectedVehicleEcuServiceId] = useState("");
  const [ecuProgrammerPrice, setEcuProgrammerPrice] = useState("");
  const [ecuSellingPrice, setEcuSellingPrice] = useState("");
  const [ecuNotes, setEcuNotes] = useState("");

  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<number | null>(null);
  const [editingCost, setEditingCost] = useState<string>("");
  const [editingSellingPrice, setEditingSellingPrice] = useState<string>("");

  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [selectedFuelTypeIds, setSelectedFuelTypeIds] = useState<string[]>([]);
  const [selectedEngineIds, setSelectedEngineIds] = useState<string[]>([]);
  const [selectedMarketIds, setSelectedMarketIds] = useState<string[]>([]);
  const [selectedYears, setSelectedYears] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [serviceCost, setServiceCost] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProgrammerTab>("add");
  const [reportDateTo, setReportDateTo] = useState(() => toDateInputValue(new Date()));
  const [reportDateFrom, setReportDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return toDateInputValue(date);
  });

  const modelOptions = useMemo(() => lookups.models, [lookups.models]);
  const languages = useMemo(
    () => languagesState.languages.filter((lang) => lang.isEnabled),
    [languagesState.languages],
  );
  const currentLanguageCode = useMemo(
    () =>
      languages.find((lang) => mapApiCodeToI18nCode(lang.code) === i18n.language)
        ?.code ?? "",
    [languages, i18n.language],
  );
  const displayUsername = useMemo(
    () => authUser?.username ?? "-",
    [authUser?.username],
  );

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 40 }, (_, index) => currentYear - index);
  }, []);
  const currentApiLanguageCode = useMemo(
    () => mapI18nCodeToApiCode(i18n.language),
    [i18n.language],
  );

  const hasAllVehicleParams = useMemo(
    () =>
      Boolean(
        brandId &&
          modelId &&
          selectedFuelTypeIds.length > 0 &&
          selectedEngineIds.length > 0 &&
          selectedMarketIds.length > 0 &&
          selectedYears.length > 0,
      ),
    [brandId, modelId, selectedFuelTypeIds, selectedEngineIds, selectedMarketIds, selectedYears],
  );

  const canSubmitPricing = useMemo(
    () =>
      Boolean(
        hasAllVehicleParams &&
          selectedServiceId &&
          serviceCost.trim() &&
          sellingPrice.trim(),
      ),
    [hasAllVehicleParams, selectedServiceId, serviceCost, sellingPrice],
  );

  const loadPageData = async (langCode: string) => {
    setIsBootstrapping(true);
    try {
      const [lookupData, servicesData, entriesData, ecuData, ecuPricingData] = await Promise.all([
        getVehicleDefinitionLookups(langCode),
        getProgrammingServices(),
        getMyProgrammingPricing(),
        searchEcus(),
        getMyEcuPricing(),
      ]);

      setLookups(lookupData);
      setEcus(ecuData.filter((ecu) => ecu.approvalStatus === 1 && ecu.isActive));
      setEcuEntries(ecuPricingData);
      setServices(
        servicesData.filter(
          (service) =>
            service.serviceCategoryName?.toLowerCase() === "programming",
        ),
      );
      setMyEntries(entriesData);
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("programmerPage.messages.loadDataFailed"),
      );
    } finally {
      setIsBootstrapping(false);
    }
  };

  const loadMyEntries = async () => {
    try {
      const entriesData = await getMyProgrammingPricing();
      setMyEntries(entriesData);
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("programmerPage.messages.refreshFailed"),
      );
    }
  };

  const loadReport = async () => {
    const from = new Date(`${reportDateFrom}T00:00:00`);
    const to = new Date(`${reportDateTo}T23:59:59.999`);
    if (
      !reportDateFrom ||
      !reportDateTo ||
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from > to
    ) {
      toast.error(t("programmerPage.messages.invalidReportDateRange"));
      return;
    }

    setIsLoadingReport(true);
    try {
      const reportData = await getMyProgrammerReport({
        from: from.toISOString(),
        to: to.toISOString(),
      });
      setReport(normalizeProgrammerReport(reportData));
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("programmerPage.messages.reportFailed"),
      );
    } finally {
      setIsLoadingReport(false);
    }
  };

  useEffect(() => {
    if (!languagesState.isLoading && languagesState.languages.length === 0) {
      void dispatch(fetchLanguages());
    }
  }, [dispatch, languagesState.isLoading, languagesState.languages.length]);

  useEffect(() => {
    void loadPageData(currentApiLanguageCode);
  }, [currentApiLanguageCode]);

  useEffect(() => {
    const resolvedVehicleId = ecuVehicleDefinitionId;
    if (!resolvedVehicleId) {
      setEcuVehicleLinks([]);
      setEcuVehicleServices([]);
      return;
    }

    void Promise.all([
      getVehicleEcuLinks(resolvedVehicleId),
      getVehicleEcuServices(resolvedVehicleId),
    ]).then(([links, mapping]) => {
      setEcuVehicleLinks(links);
      setEcuVehicleServices(mapping.filter((item) => item.approvalStatus === 1 && item.isActive));
    }).catch(() => {
      setEcuVehicleLinks([]);
      setEcuVehicleServices([]);
    });
  }, [ecuVehicleDefinitionId]);

  useEffect(() => {
    const selectedBrandId = Number(brandId);
    const selectedModelId = Number(modelId);
    const selectedYear = selectedYears.length > 0 ? Number(selectedYears[0]) : 0;
    const selectedFuelId = selectedFuelTypeIds.length > 0 ? Number(selectedFuelTypeIds[0]) : 0;
    const selectedEngineId = selectedEngineIds.length > 0 ? Number(selectedEngineIds[0]) : 0;

    if (!selectedBrandId || !selectedModelId || !selectedYear || !selectedFuelId || !selectedEngineId) {
      setEcuVehicleDefinitionId(0);
      return;
    }

    void searchVehicleDefinitions({
      brandId: selectedBrandId,
      modelId: selectedModelId,
      fuelTypeId: selectedFuelId,
      engineId: selectedEngineId,
      year: selectedYear,
      page: 1,
      pageSize: 20,
      lang: currentApiLanguageCode,
    }).then((response) => {
      setEcuVehicleDefinitionId(response.results[0]?.id ?? 0);
    }).catch(() => setEcuVehicleDefinitionId(0));
  }, [brandId, modelId, selectedYears, selectedFuelTypeIds, selectedEngineIds, currentApiLanguageCode]);

  useEffect(() => {
    const selectedBrandId = Number(brandId);
    if (!selectedBrandId) {
      return;
    }

    const loadBrandLookups = async () => {
      try {
        const lookupData = await getVehicleDefinitionLookups(
          currentApiLanguageCode,
          selectedBrandId,
        );
        setLookups((previous) => ({
          brands: lookupData.brands.length > 0 ? lookupData.brands : previous.brands,
          models: lookupData.models.length > 0 ? lookupData.models : previous.models,
          trimNames:
            lookupData.trimNames.length > 0
              ? lookupData.trimNames
              : previous.trimNames,
          fuelTypes:
            lookupData.fuelTypes.length > 0
              ? lookupData.fuelTypes
              : previous.fuelTypes,
          engines: lookupData.engines.length > 0 ? lookupData.engines : previous.engines,
          markets: lookupData.markets.length > 0 ? lookupData.markets : previous.markets,
          driveTypes:
            lookupData.driveTypes.length > 0
              ? lookupData.driveTypes
              : previous.driveTypes,
        }));
      } catch {
        // Keep previous lookups; avoid noisy errors on each brand change.
      }
    };

    void loadBrandLookups();
  }, [brandId, currentApiLanguageCode]);

  const resetVehicleFilters = () => {
    setBrandId("");
    setModelId("");
    setSelectedFuelTypeIds([]);
    setSelectedEngineIds([]);
    setSelectedMarketIds([]);
    setSelectedYears([]);
    setNotes("");
  };

  const handleCreatePricing = async () => {
    const parsedBrandId = Number(brandId);
    const parsedModelId = Number(modelId);
    const parsedFuelTypeIds = selectedFuelTypeIds
      .map((value) => Number(value))
      .filter((value) => !Number.isNaN(value));
    const parsedEngineIds = selectedEngineIds
      .map((value) => Number(value))
      .filter((value) => !Number.isNaN(value));
    const parsedMarketIds = selectedMarketIds
      .map((value) => Number(value))
      .filter((value) => !Number.isNaN(value));
    const parsedYears = selectedYears
      .map((value) => Number(value))
      .filter((value) => !Number.isNaN(value));
    const serviceId = Number(selectedServiceId);
    const parsedServiceCost = Number(serviceCost);
    const parsedSellingPrice = Number(sellingPrice);
    const locationNames = parsedMarketIds
      .map((marketId) =>
        lookups.markets.find((item) => String(item.id) === String(marketId))?.name,
      )
      .filter((name): name is string => Boolean(name));

    if (!hasAllVehicleParams || !serviceId) {
      toast.error(t("programmerPage.messages.selectVehicleAndService"));
      return;
    }

    if (
      !serviceCost.trim() ||
      !sellingPrice.trim() ||
      [
        parsedBrandId,
        parsedModelId,
        parsedServiceCost,
        parsedSellingPrice,
      ].some((value) => !Number.isFinite(value)) ||
      parsedServiceCost < 0 ||
      parsedSellingPrice < 0 ||
      parsedFuelTypeIds.length === 0 ||
      parsedEngineIds.length === 0 ||
      parsedMarketIds.length === 0 ||
      parsedYears.length === 0 ||
      locationNames.length === 0
    ) {
      toast.error(t("programmerPage.messages.invalidCosts"));
      return;
    }

    setIsSaving(true);
    try {
      await addProgrammingPricing({
        brandId: parsedBrandId,
        modelId: parsedModelId,
        years: parsedYears,
        fuelTypeIds: parsedFuelTypeIds,
        engineIds: parsedEngineIds,
        marketIds: parsedMarketIds,
        locations: locationNames,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        services: [
          {
            serviceId,
            serviceCost: parsedServiceCost,
            sellingPrice: parsedSellingPrice,
          },
        ],
      });

      toast.success(t("programmerPage.messages.created"));
      setSelectedServiceId("");
      setServiceCost("");
      setSellingPrice("");
      setNotes("");
      setSelectedFuelTypeIds([]);
      setSelectedEngineIds([]);
      setSelectedMarketIds([]);
      setSelectedYears([]);
      await loadMyEntries();
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("programmerPage.messages.createFailed"),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitEcuProposal = async () => {
    if (!ecuManufacturer.trim() || !ecuModel.trim()) {
      toast.error(t("ecuPage.messages.requiredManufacturerModel"));
      return;
    }

    setIsSaving(true);
    try {
      const ecu = await createEcu({
        manufacturer: ecuManufacturer,
        model: ecuModel,
        hardwareNumber: ecuHardwareNumber.trim() || undefined,
        softwareNumber: ecuSoftwareNumber.trim() || undefined,
        description: ecuDescription.trim() || undefined,
      });
      toast.success(t("ecuPage.messages.ecuSubmitted"));
      setEcuManufacturer("");
      setEcuModel("");
      setEcuHardwareNumber("");
      setEcuSoftwareNumber("");
      setEcuDescription("");
      setEcus((previous) =>
        ecu.approvalStatus === 1 && ecu.isActive
          ? [...previous, ecu]
          : previous,
      );
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.ecuSubmitFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitEcuPricing = async () => {
    const ecuId = Number(selectedEcuId);
    const mappingId = Number(selectedVehicleEcuServiceId);
    const programmerPrice = Number(ecuProgrammerPrice);
    const sellingPrice = Number(ecuSellingPrice);

    if (
      !ecuVehicleDefinitionId ||
      !ecuId ||
      !mappingId ||
      !Number.isFinite(programmerPrice) ||
      !Number.isFinite(sellingPrice) ||
      programmerPrice < 0 ||
      sellingPrice < 0
    ) {
      toast.error(t("ecuPage.messages.invalidEcuPricing"));
      return;
    }

    setIsSaving(true);
    try {
      await submitEcuProgrammerPricing({
        vehicleEcuServiceId: mappingId,
        programmerPrice,
        sellingPrice,
        notes: ecuNotes.trim() || undefined,
      });
      toast.success(t("ecuPage.messages.pricingSubmitted"));
      setEcuProgrammerPrice("");
      setEcuSellingPrice("");
      setEcuNotes("");
      setEcuEntries(await getMyEcuPricing());
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.pricingSubmitFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLinkExistingEcu = async () => {
    const ecuId = Number(selectedEcuId);
    if (!ecuVehicleDefinitionId || !ecuId) {
      toast.error(t("ecuPage.messages.selectVehicleAndEcu"));
      return;
    }

    setIsSaving(true);
    try {
      await linkVehicleEcu(ecuVehicleDefinitionId, ecuId);
      toast.success(t("ecuPage.messages.vehicleLinkSubmitted"));
      setEcuVehicleLinks(await getVehicleEcuLinks(ecuVehicleDefinitionId));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.vehicleLinkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLinkEcuService = async (serviceId: number) => {
    const vehicleEcu = ecuVehicleLinks.find((link) => link.ecuId === Number(selectedEcuId));
    if (!vehicleEcu) {
      toast.error(t("ecuPage.messages.linkVehicleFirst"));
      return;
    }

    setIsSaving(true);
    try {
      await linkVehicleEcuService(vehicleEcu.id, serviceId);
      toast.success(t("ecuPage.messages.serviceLinkSubmitted"));
      setEcuVehicleServices(await getVehicleEcuServices(ecuVehicleDefinitionId));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.serviceLinkFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const startCostEdit = (entry: ProgrammingPricingEntry) => {
    setEditingEntryId(entry.id);
    setEditingCost(entry.serviceCost.toString());
    setEditingSellingPrice(entry.sellingPrice.toString());
  };

  const cancelCostEdit = () => {
    setEditingEntryId(null);
    setEditingCost("");
    setEditingSellingPrice("");
  };

  const saveCostEdit = async (entryId: number) => {
    const parsedServiceCost = Number(editingCost);
    const parsedSellingPrice = Number(editingSellingPrice);

    if (
      !editingCost.trim() ||
      !editingSellingPrice.trim() ||
      !Number.isFinite(parsedServiceCost) ||
      !Number.isFinite(parsedSellingPrice) ||
      parsedServiceCost < 0 ||
      parsedSellingPrice < 0
    ) {
      toast.error(t("programmerPage.messages.invalidCosts"));
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateMyProgrammingCost({
        id: entryId,
        serviceCost: parsedServiceCost,
        sellingPrice: parsedSellingPrice,
      });

      setMyEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(t("programmerPage.messages.costUpdated"));
      cancelCostEdit();
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("programmerPage.messages.updateCostFailed"),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmLogout = async () => {
    await dispatch(logout());
    navigate("/login", { replace: true });
  };

  const handleLanguageChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const selectedApiCode = event.target.value;
    const code = mapApiCodeToI18nCode(selectedApiCode);
    i18n.changeLanguage(code);
    localStorage.setItem("i18nextLng", code);
  };

  return (
    <div className={styles.pageContainer}>
      <section className={styles.heroSection}>
        <div className={styles.heroHeaderRow}>
          <div className={styles.headerBrand}>
            <div className={styles.brandMark} aria-hidden="true">
              <Cpu size={21} />
            </div>
            <div className={styles.headerCopy}>
            <div className={styles.userInfoRow}>
              <span className={styles.userInfoLabel}>{t("programmerPage.user.username")}</span>
              <span className={styles.userInfoValue}>{displayUsername}</span>
            </div>
            <p className={styles.badge}>{t("programmerPage.badge")}</p>
            <h1 className={styles.title}>{t("programmerPage.title")}</h1>
            </div>
          </div>
          <div className={styles.heroActions}>
            <div className={styles.languageSelectWrapper}>
              <Globe className={styles.languageSelectIcon} size={15} aria-hidden="true" />
              <Select
                placeholder={t("common.select")}
                onChange={handleLanguageChange}
                value={currentLanguageCode}
                disabled={languagesState.isLoading || languages.length === 0}
                searchable
                searchPlaceholder={t("common.search")}
                containerClassName={styles.languageSelectContainer}
              >
                {languages.map((lang) => (
                  <option key={lang.id} value={lang.code}>
                    {lang.name}
                  </option>
                ))}
              </Select>
            </div>

            <Button
              variant="secondary"
              onClick={() => setIsLogoutModalOpen(true)}
              className={styles.logoutButton}
            >
              <LogOut size={16} />
              {t("header.logout")}
            </Button>
          </div>
        </div>
          <p className={styles.subtitle}>
            {t("programmerPage.subtitle")}
          </p>
      </section>

      <div className={styles.tabWrapper}>
        <Tab
          variant="underline"
          active={activeTab === "add"}
          text={t("programmerPage.tabs.add")}
          icon={<Plus size={16} color="#d7c38b" />}
          className={styles.pageTab}
          onClick={() => setActiveTab("add")}
        />
        <Tab
          variant="underline"
          active={activeTab === "ecu"}
          text={t("ecuPage.tabs.ecu")}
          icon={<Cpu size={16} color="#d7c38b" />}
          className={styles.pageTab}
          onClick={() => setActiveTab("ecu")}
        />
        <Tab
          variant="underline"
          active={activeTab === "entries"}
          text={t("programmerPage.tabs.entries")}
          icon={<Cpu size={16} color="#d7c38b" />}
          className={styles.pageTab}
          onClick={() => setActiveTab("entries")}
        />
        <Tab
          variant="underline"
          active={activeTab === "report"}
          text={t("programmerPage.tabs.report")}
          icon={<RefreshCw size={16} color="#d7c38b" />}
          className={styles.pageTab}
          onClick={() => {
            setActiveTab("report");
            if (!report) {
              void loadReport();
            }
          }}
        />
      </div>

      {activeTab === "add" && (
      <section className={styles.gridSection}>
        <article className={styles.card}>
          <h2 className={styles.cardTitle}>{t("programmerPage.sections.vehicleLookup")}</h2>

          <div className={styles.filtersGrid}>
            <Select
              label={t("programmerPage.fields.brand")}
              value={brandId}
              onChange={(event) => {
                setBrandId(event.target.value);
                setModelId("");
                setSelectedFuelTypeIds([]);
                setSelectedEngineIds([]);
                setSelectedMarketIds([]);
                setSelectedYears([]);
              }}
              placeholder={t("programmerPage.placeholders.selectBrand")}
              searchable
              searchPlaceholder={t("common.search")}
            >
              {lookups.brands.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>

            <Select
              label={t("programmerPage.fields.model")}
              value={modelId}
              disabled={!brandId}
              onChange={(event) => {
                setModelId(event.target.value);
                setSelectedFuelTypeIds([]);
                setSelectedEngineIds([]);
                setSelectedMarketIds([]);
                setSelectedYears([]);
              }}
              placeholder={t("programmerPage.placeholders.selectModel")}
              searchable
              searchPlaceholder={t("common.search")}
            >
              {modelOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>

            <MultiSelect
              label={t("programmerPage.fields.fuelType")}
              value={selectedFuelTypeIds}
              onChange={setSelectedFuelTypeIds}
              disabled={!modelId}
              placeholder={t("programmerPage.placeholders.selectFuelType")}
              options={lookups.fuelTypes.map((item) => ({
                value: String(item.id),
                label: item.name,
              }))}
              searchable
              searchPlaceholder={t("common.search")}
            />

            <MultiSelect
              label={t("programmerPage.fields.engine")}
              value={selectedEngineIds}
              onChange={setSelectedEngineIds}
              disabled={!modelId}
              placeholder={t("programmerPage.placeholders.selectEngine")}
              options={lookups.engines.map((item) => ({
                value: String(item.id),
                label: item.name,
              }))}
              searchable
              searchPlaceholder={t("common.search")}
            />

            <MultiSelect
              label={t("programmerPage.fields.location")}
              value={selectedMarketIds}
              onChange={setSelectedMarketIds}
              disabled={!modelId}
              placeholder={t("programmerPage.placeholders.selectLocation")}
              options={lookups.markets.map((item) => ({
                value: String(item.id),
                label: item.name,
              }))}
              searchable
              searchPlaceholder={t("common.search")}
            />

            <MultiSelect
              label={t("programmerPage.fields.year")}
              value={selectedYears}
              onChange={setSelectedYears}
              disabled={!modelId}
              placeholder={t("programmerPage.placeholders.selectYear")}
              options={years.map((item) => ({
                value: String(item),
                label: String(item),
              }))}
              searchable
              searchPlaceholder={t("common.search")}
            />
          </div>

          <div className={styles.actionsRow}>
            <Button variant="secondary" onClick={resetVehicleFilters}>
              <RotateCcw size={16} />
              {t("programmerPage.actions.resetFilters")}
            </Button>
          </div>
        </article>

        <article className={styles.card}>
          <h2 className={styles.cardTitle}>{t("programmerPage.sections.createPricing")}</h2>

          <div className={styles.summaryBox}>
            <p className={styles.summaryLabel}>{t("programmerPage.fields.category")}</p>
            <p className={styles.summaryValue}>{t("programmerPage.values.programming")}</p>
          </div>

          <div className={styles.formGrid}>
            <Select
              label={t("programmerPage.fields.programmingService")}
              value={selectedServiceId}
              onChange={(event) => setSelectedServiceId(event.target.value)}
              placeholder={t("programmerPage.placeholders.chooseService")}
              searchable
              searchPlaceholder={t("common.search")}
            >
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </Select>

            <TextField
              label={t("programmerPage.fields.notes")}
              placeholder={t("programmerPage.placeholders.notes")}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />

            <TextField
              label={t("programmerPage.fields.serviceCost")}
              type="number"
              min="0"
              step="0.01"
              placeholder={t("programmerPage.placeholders.serviceCost")}
              value={serviceCost}
              onChange={(event) => setServiceCost(event.target.value)}
            />

            <TextField
              label={t("programmerPage.fields.sellingPrice")}
              type="number"
              min="0"
              step="0.01"
              placeholder={t("programmerPage.placeholders.sellingPrice")}
              value={sellingPrice}
              onChange={(event) => setSellingPrice(event.target.value)}
            />
          </div>

          <div className={styles.actionsRow}>
            <Button
              variant="primary"
              onClick={handleCreatePricing}
              disabled={isSaving || isBootstrapping || !canSubmitPricing}
            >
              <Plus size={16} />
              {isSaving
                ? t("programmerPage.actions.saving")
                : t("programmerPage.actions.addPricing")}
            </Button>
          </div>
        </article>
      </section>
      )}

      {activeTab === "ecu" && (
        <section className={styles.gridSection}>
          <article className={styles.card}>
            <h2 className={styles.cardTitle}>{t("ecuPage.sections.proposeEcu")}</h2>
            <div className={styles.formGrid}>
              <TextField
                label={t("ecuPage.fields.manufacturer")}
                value={ecuManufacturer}
                onChange={(event) => setEcuManufacturer(event.target.value)}
                placeholder="Bosch"
              />
              <TextField
                label={t("ecuPage.fields.model")}
                value={ecuModel}
                onChange={(event) => setEcuModel(event.target.value)}
                placeholder="EDC17C50"
              />
              <TextField
                label={t("ecuPage.fields.hardwareNumber")}
                value={ecuHardwareNumber}
                onChange={(event) => setEcuHardwareNumber(event.target.value)}
              />
              <TextField
                label={t("ecuPage.fields.softwareNumber")}
                value={ecuSoftwareNumber}
                onChange={(event) => setEcuSoftwareNumber(event.target.value)}
              />
              <TextField
                label={t("ecuPage.fields.description")}
                value={ecuDescription}
                onChange={(event) => setEcuDescription(event.target.value)}
              />
            </div>
            <div className={styles.actionsRow}>
              <Button variant="primary" onClick={() => void handleSubmitEcuProposal()} disabled={isSaving}>
                <Plus size={16} />
                {t("ecuPage.actions.submitEcu")}
              </Button>
            </div>
          </article>

          <article className={styles.card}>
            <h2 className={styles.cardTitle}>{t("ecuPage.sections.createPricing")}</h2>
            <div className={styles.formGrid}>
              <Select
                label={t("ecuPage.fields.ecu")}
                value={selectedEcuId}
                onChange={(event) => setSelectedEcuId(event.target.value)}
                placeholder={t("ecuPage.placeholders.selectEcu")}
                searchable
              >
                {ecus.map((ecu) => (
                  <option key={ecu.id} value={ecu.id}>
                    {ecu.manufacturer} {ecu.model} {ecu.hardwareNumber ? `HW:${ecu.hardwareNumber}` : ""} {ecu.softwareNumber ? `SW:${ecu.softwareNumber}` : ""}
                  </option>
                ))}
              </Select>

              <Button variant="secondary" onClick={() => void handleLinkExistingEcu()} disabled={isSaving || !ecuVehicleDefinitionId}>
                {t("ecuPage.actions.linkVehicle")}
              </Button>

              <Select
                label={t("ecuPage.fields.service")}
                value={selectedServiceId}
                onChange={(event) => setSelectedServiceId(event.target.value)}
                placeholder={t("ecuPage.placeholders.selectService")}
                searchable
              >
                {services.map((service) => (
                  <option key={service.id} value={service.id}>{service.name}</option>
                ))}
              </Select>
              <Button
                variant="secondary"
                onClick={() => void handleLinkEcuService(Number(selectedServiceId))}
                disabled={isSaving || !selectedServiceId}
              >
                {t("ecuPage.actions.linkService")}
              </Button>

              <Select
                label={t("ecuPage.fields.approvedMapping")}
                value={selectedVehicleEcuServiceId}
                onChange={(event) => setSelectedVehicleEcuServiceId(event.target.value)}
                placeholder={t("ecuPage.placeholders.selectMapping")}
                searchable
              >
                {ecuVehicleServices.map((mapping) => (
                  <option key={mapping.id} value={mapping.id}>
                    {mapping.ecuManufacturer} {mapping.ecuModel} — {mapping.serviceName}
                  </option>
                ))}
              </Select>

              <TextField
                label={t("ecuPage.fields.programmerPrice")}
                type="number"
                min="0"
                step="0.01"
                value={ecuProgrammerPrice}
                onChange={(event) => setEcuProgrammerPrice(event.target.value)}
              />
              <TextField
                label={t("ecuPage.fields.sellingPrice")}
                type="number"
                min="0"
                step="0.01"
                value={ecuSellingPrice}
                onChange={(event) => setEcuSellingPrice(event.target.value)}
              />
              <TextField
                label={t("ecuPage.fields.notes")}
                value={ecuNotes}
                onChange={(event) => setEcuNotes(event.target.value)}
              />
            </div>
            <div className={styles.actionsRow}>
              <Button variant="primary" onClick={() => void handleSubmitEcuPricing()} disabled={isSaving}>
                <Plus size={16} />
                {t("ecuPage.actions.submitPricing")}
              </Button>
            </div>

            <div className={styles.tableScroll}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableCell asHeader>{t("ecuPage.table.ecu")}</TableCell>
                    <TableCell asHeader>{t("ecuPage.table.service")}</TableCell>
                    <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                    <TableCell asHeader>{t("ecuPage.table.programmerPrice")}</TableCell>
                    <TableCell asHeader>{t("ecuPage.table.sellingPrice")}</TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ecuEntries.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className={styles.emptyTableCell}>{t("ecuPage.states.noEntries")}</TableCell></TableRow>
                  ) : ecuEntries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{entry.ecuManufacturer} {entry.ecuModel} {entry.hardwareNumber ? `HW:${entry.hardwareNumber}` : ""}</TableCell>
                      <TableCell>{entry.serviceName}</TableCell>
                      <TableCell>{["Submitted", "Approved", "Rejected", "Inactive"][entry.status]}</TableCell>
                      <TableCell>{formatMoney(entry.programmerPrice)}</TableCell>
                      <TableCell>{formatMoney(entry.sellingPrice)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </article>
        </section>
      )}

      {activeTab === "entries" && (
      <section className={styles.tableSection}>
        <div className={styles.tableHeaderRow}>
          <h2 className={styles.cardTitle}>{t("programmerPage.sections.myEntries")}</h2>
          <Button variant="secondary" onClick={() => void loadMyEntries()}>
            <RefreshCw size={16} />
            {t("common.refresh")}
          </Button>
        </div>

        <div className={styles.tableScroll}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableCell asHeader>{t("programmerPage.table.vehicle")}</TableCell>
              <TableCell asHeader>{t("programmerPage.table.service")}</TableCell>
              <TableCell asHeader>{t("programmerPage.table.myServiceCost")}</TableCell>
              <TableCell asHeader>{t("programmerPage.table.sellingPrice")}</TableCell>
              <TableCell asHeader>{t("programmerPage.table.profit")}</TableCell>
              <TableCell asHeader>{t("programmerPage.table.updatedAt")}</TableCell>
              <TableCell asHeader>{t("common.actions")}</TableCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {myEntries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className={styles.emptyTableCell}>
                  {t("programmerPage.states.noEntries")}
                </TableCell>
              </TableRow>
            ) : (
              myEntries.map((entry) => {
                const isEditing = editingEntryId === entry.id;

                return (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.vehicleName}</TableCell>
                    <TableCell>{entry.serviceName}</TableCell>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          type="number"
                          min="0"
                          step="0.01"
                          value={editingCost}
                          onChange={(event) => setEditingCost(event.target.value)}
                        />
                      ) : (
                        formatMoney(entry.serviceCost)
                      )}
                    </TableCell>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          type="number"
                          min="0"
                          step="0.01"
                          value={editingSellingPrice}
                          onChange={(event) => setEditingSellingPrice(event.target.value)}
                        />
                      ) : (
                        formatMoney(entry.sellingPrice)
                      )}
                    </TableCell>
                    <TableCell>{formatMoney(entry.profit)}</TableCell>
                    <TableCell>
                      {entry.updatedAt
                        ? new Date(entry.updatedAt).toLocaleString()
                        : "-"}
                    </TableCell>
                    <TableCell>
                      <div className={styles.inlineActions}>
                        {isEditing ? (
                          <>
                            <Button
                              size="small"
                              variant="primary"
                              onClick={() => void saveCostEdit(entry.id)}
                              disabled={isSaving}
                            >
                              <Save size={15} />
                              {t("common.save")}
                            </Button>
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={cancelCostEdit}
                              disabled={isSaving}
                            >
                              <X size={15} />
                              {t("common.cancel")}
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="small"
                            variant="secondary"
                            onClick={() => startCostEdit(entry)}
                          >
                            <Pencil size={15} />
                            {t("programmerPage.actions.editPricing")}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        </div>
      </section>
      )}

      {activeTab === "report" && (
        <section className={styles.tableSection}>
          <div className={styles.tableHeaderRow}>
            <h2 className={styles.cardTitle}>{t("programmerPage.sections.report")}</h2>
            <div className={styles.reportControls}>
              <TextField
                label={t("programmerPage.fields.reportFrom")}
                type="date"
                value={reportDateFrom}
                max={reportDateTo}
                onChange={(event) => setReportDateFrom(event.target.value)}
              />
              <TextField
                label={t("programmerPage.fields.reportTo")}
                type="date"
                value={reportDateTo}
                min={reportDateFrom}
                onChange={(event) => setReportDateTo(event.target.value)}
              />
              <Button variant="secondary" onClick={() => void loadReport()} disabled={isLoadingReport}>
                <RefreshCw size={16} />
                {isLoadingReport ? t("programmerPage.actions.saving") : t("common.refresh")}
              </Button>
            </div>
          </div>

          <div className={styles.reportSummaryGrid}>
            <div className={styles.summaryCard}>
              <p className={styles.summaryLabel}>{t("programmerPage.table.timesPerformed")}</p>
              <p className={styles.summaryValue}>{report?.totalServicesPerformed ?? 0}</p>
            </div>
            <div className={styles.summaryCard}>
              <p className={styles.summaryLabel}>{t("programmerPage.table.programmerCost")}</p>
              <p className={styles.summaryValue}>{formatMoney(report?.totalProgrammerCost ?? 0)}</p>
            </div>
            <div className={styles.summaryCard}>
              <p className={styles.summaryLabel}>{t("programmerPage.table.paid")}</p>
              <p className={styles.summaryValue}>{formatMoney(report?.totalPaidToProgrammer ?? 0)}</p>
            </div>
            <div className={styles.summaryCard}>
              <p className={styles.summaryLabel}>{t("programmerPage.table.remaining")}</p>
              <p className={styles.summaryValue}>{formatMoney(report?.remainingToPay ?? 0)}</p>
            </div>
          </div>

          <div className={styles.tableScroll}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableCell asHeader>{t("programmerPage.table.service")}</TableCell>
                <TableCell asHeader>{t("programmerPage.table.timesPerformed")}</TableCell>
                <TableCell asHeader>{t("programmerPage.table.programmerCost")}</TableCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report?.byService?.length ? (
                report.byService.map((item) => (
                  <TableRow key={`${item.serviceId}-${item.serviceEstimateId}`}>
                    <TableCell>{item.serviceName}</TableCell>
                    <TableCell>{item.timesPerformed}</TableCell>
                    <TableCell>{formatMoney(item.totalProgrammerCost)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className={styles.emptyTableCell}>
                    {t("programmerPage.states.noReport")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>
        </section>
      )}

      <ConfirmationModal
        open={isLogoutModalOpen}
        onOpenChange={setIsLogoutModalOpen}
        title={t("programmerPage.logout.title")}
        description={t("programmerPage.logout.description")}
        confirmText={t("header.logout")}
        cancelText={t("common.cancel")}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
};
