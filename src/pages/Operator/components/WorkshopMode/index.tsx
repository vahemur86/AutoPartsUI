import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CarFront,
  CheckCheck,
  Plus,
  Package,
  Printer,
  Trash2,
  Wrench,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import { Button, Checkbox, ConfirmationModal, Select, TextField, Textarea } from "@/ui-kit";
import { useTranslation } from "react-i18next";
import { CountryPhoneInput } from "@/components/common/CountryPhoneInput";
import type { CountryCode } from "libphonenumber-js";

import sharedStyles from "../../OperatorPage.module.css";
import styles from "./WorkshopMode.module.css";
import {
  getEmployeesOnDuty,
  getProgrammingServicesWithPricing,
  getServiceCategories,
} from "@/services/settings/workshopPricing";
import { getCategoriesTree } from "@/services/settings/productSettings";
import { getShopProducts } from "@/services/warehouses/warehouseProduct";
import type { CategoryNode, EmployeeItem, ServiceCategoryItem } from "@/types/settings";
import type { VehicleServiceTemplateItem } from "@/types/settings";
import type { ShopProductItem } from "@/types/warehouses/warehouseProduct";
import { isProgrammingServiceCategory } from "@/constants/serviceCategories";
import { getReferralPersons, type ReferralPersonDto } from "@/services/referralPersons";
import { getVehicleEcuServices } from "@/services/ecu";
import {
  getFilteredVehicleDefinitionLookups,
  getVehicleDefinitionLookups,
  searchVehicleDefinitions,
} from "@/services/settings/programmingPricing";
import { ProgrammerEcuVehicleStep } from "@/pages/Programmer/sections/ProgrammerEcuVehicleStep";
import type {
  VehicleDefinitionLookups,
  VehicleDefinitionSearchItem,
} from "@/types/settings";

interface WorkshopModeProps {
  vehicleTemplates: VehicleServiceTemplateItem[];
  vehicleTemplatesLoading: boolean;
  cashRegisterId?: number;
  shopId?: number;
  operatorName?: string;
  cashRegisterName?: string;
  onSubmit: (payload: {
    vehicleDefinitionId: number;
    vehicleBrandId: number;
    vehicleModelId: number;
    vehicleYear: number;
    vehicleFuelTypeId: number;
    vehicleEngineId: number;
    location: string;
    vinCode: string;
    mileage: number;
    customerPhone: string;
    notes: string;
    referralPersonId?: number;
    services: Array<{
      serviceId: number;
      customerPrice: number;
      employeeId?: number;
    }>;
    products: Array<{
      shopStockId: number;
      productId: number;
      quantity: number;
      unitPrice: number;
    }>;
  }) => Promise<{ id: number; estimateNumber: string } | null | undefined>;
  isSubmitting: boolean;
}

type WorkshopProductLine = {
  productId: number;
  shopStockId: number;
  sku: string;
  code: string;
  unitPrice: number;
  quantity: number;
};

type ProductOption = {
  stockId: number;
  productId: number;
  sku: string;
  code: string;
  salePrice: number;
  categoryId: number;
  categoryPath: number[];
};

type NormalizedTemplate = {
  id: number;
  brandId: number;
  brandName: string;
  modelId: number;
  modelName: string;
  year: number;
  fuelTypeId: number;
  fuelTypeName: string;
  engineId: number;
  engineName: string;
  location: string;
  serviceCategoryId: number;
  serviceCategoryName?: string;
  isActive: boolean;
  items: Array<{
    serviceId: number;
    serviceName?: string;
    customerPrice?: number;
    employeeId?: number;
    serviceCategoryId?: number;
    serviceCategoryName?: string;
    isProgrammerService?: boolean;
    hasProgrammerPricing?: boolean;
    bestProgrammerUsername?: string | null;
    programmerServiceCost?: number | null;
    programmerSellingPrice?: number | null;
    programmerProfit?: number | null;
  }>;
};

export const WorkshopMode = ({
  vehicleTemplates,
  vehicleTemplatesLoading,
  cashRegisterId,
  shopId,
  operatorName,
  cashRegisterName,
  onSubmit,
  isSubmitting,
}: WorkshopModeProps) => {
  const { t } = useTranslation();
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const [isProductsLoading, setIsProductsLoading] = useState(false);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(false);
  const [products, setProducts] = useState<ShopProductItem[]>([]);
  const [categoryTree, setCategoryTree] = useState<CategoryNode[]>([]);

  const [brandId, setBrandId] = useState(0);
  const [modelId, setModelId] = useState(0);
  const [fuelTypeId, setFuelTypeId] = useState(0);
  const [engineId, setEngineId] = useState(0);
  const [location, setLocation] = useState("");
  const [year, setYear] = useState("");
  const [vinCode, setVinCode] = useState("");
  const [mileageKm, setMileageKm] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>("AM");
  const [orderComment, setOrderComment] = useState("");
  const [referralPersonId, setReferralPersonId] = useState("");
  const [referralPersons, setReferralPersons] = useState<ReferralPersonDto[]>([]);
  const [isReferralPersonsLoading, setIsReferralPersonsLoading] = useState(false);
  const [selectedCategoryPath, setSelectedCategoryPath] = useState<number[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [productLines, setProductLines] = useState<WorkshopProductLine[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [onDutyEmployeesByCategory, setOnDutyEmployeesByCategory] = useState<
    Record<number, EmployeeItem[]>
  >({});
  const [selectedEmployeeByServiceId, setSelectedEmployeeByServiceId] = useState<Record<number, number>>({});
  const [serviceCategories, setServiceCategories] = useState<ServiceCategoryItem[]>([]);
  const [programmingVehicleServices, setProgrammingVehicleServices] = useState<
    NormalizedTemplate["items"] | null
  >(null);
  const [isProgrammingServicesLoading, setIsProgrammingServicesLoading] = useState(false);
  const [resolvedVehicleDefinitionId, setResolvedVehicleDefinitionId] = useState(0);
  const [isOnDutyLoading, setIsOnDutyLoading] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [createdEstimate, setCreatedEstimate] = useState<{
    id: number;
    estimateNumber: string;
  } | null>(null);
  const [isOrderSuccessOpen, setIsOrderSuccessOpen] = useState(false);
  const [vehicleLookups, setVehicleLookups] = useState<VehicleDefinitionLookups>({
    brands: [], models: [], trimNames: [], fuelTypes: [], engines: [], markets: [], driveTypes: [], years: [],
  });
  const [vehicleSearchText, setVehicleSearchText] = useState("");
  const [vehicleFiltersOpen, setVehicleFiltersOpen] = useState(true);
  const [vehicleSearchResults, setVehicleSearchResults] = useState<VehicleDefinitionSearchItem[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleDefinitionSearchItem | null>(null);
  const [vehicleResultPage, setVehicleResultPage] = useState(1);
  const [vehicleTotalItems, setVehicleTotalItems] = useState(0);
  const [isVehicleSearchLoading, setIsVehicleSearchLoading] = useState(false);
  const [vehicleLookupLoading, setVehicleLookupLoading] = useState(false);
  const [vehicleBrandIds, setVehicleBrandIds] = useState<string[]>([]);
  const [vehicleModelIds, setVehicleModelIds] = useState<string[]>([]);
  const [vehicleTrimIds, setVehicleTrimIds] = useState<string[]>([]);
  const [vehicleFuelIds, setVehicleFuelIds] = useState<string[]>([]);
  const [vehicleEngineIds, setVehicleEngineIds] = useState<string[]>([]);
  const [vehicleMarketIds, setVehicleMarketIds] = useState<string[]>([]);
  const [vehicleDriveIds, setVehicleDriveIds] = useState<string[]>([]);
  const [vehicleYears, setVehicleYears] = useState<string[]>([]);
  const [vehicleHpMin, setVehicleHpMin] = useState("");
  const [vehicleHpMax, setVehicleHpMax] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadReferralPersons = async () => {
      setIsReferralPersonsLoading(true);
      try {
        const response = await getReferralPersons({
          page: 1,
          pageSize: 100,
          cashRegisterId,
        });
        if (!cancelled) setReferralPersons(response.results);
      } catch {
        if (!cancelled) setReferralPersons([]);
      } finally {
        if (!cancelled) setIsReferralPersonsLoading(false);
      }
    };

    void loadReferralPersons();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cashRegisterId || !shopId) return;

    const loadProducts = async () => {
      setIsProductsLoading(true);
      setIsCategoriesLoading(true);
      try {
        const [productsResponse, categoriesResponse, serviceCategoriesResponse] =
          await Promise.all([
            getShopProducts({
              shopId,
              cashRegisterId,
            }),
            getCategoriesTree(cashRegisterId),
            getServiceCategories(cashRegisterId),
          ]);

        setProducts(productsResponse);
        setCategoryTree(categoriesResponse.rootCategories ?? []);
        setServiceCategories(serviceCategoriesResponse || []);
      } catch {
        toast.error(t("operatorPage.workshop.error.loadProductsFailed"));
      } finally {
        setIsProductsLoading(false);
        setIsCategoriesLoading(false);
      }
    };

    void loadProducts();
  }, [cashRegisterId, shopId, t]);

  const searchVehicles = async (page = 1) => {
    setIsVehicleSearchLoading(true);
    try {
      const response = await searchVehicleDefinitions({
        search: vehicleSearchText.trim() || undefined,
        brandIds: vehicleBrandIds.map(Number),
        modelIds: vehicleModelIds.map(Number),
        trimNameIds: vehicleTrimIds.map(Number),
        fuelTypeIds: vehicleFuelIds.map(Number),
        engineIds: vehicleEngineIds.map(Number),
        marketIds: vehicleMarketIds.map(Number),
        driveTypeIds: vehicleDriveIds.map(Number),
        years: vehicleYears.map(Number),
        hpMin: vehicleHpMin ? Number(vehicleHpMin) : undefined,
        hpMax: vehicleHpMax ? Number(vehicleHpMax) : undefined,
        page,
        pageSize: 200,
        onlyWithAttachedServices: true,
      }, cashRegisterId);
      setVehicleSearchResults((previous) => page === 1 ? response.results : [...previous, ...response.results]);
      setVehicleResultPage(page);
      setVehicleTotalItems(response.totalItems);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("operatorPage.workshop.error.loadVehicleDefinitionsFailed"));
    } finally {
      setIsVehicleSearchLoading(false);
    }
  };

  const clearVehicleSearch = () => {
    setVehicleSearchText("");
    setVehicleBrandIds([]);
    setVehicleModelIds([]);
    setVehicleTrimIds([]);
    setVehicleFuelIds([]);
    setVehicleEngineIds([]);
    setVehicleMarketIds([]);
    setVehicleDriveIds([]);
    setVehicleYears([]);
    setVehicleHpMin("");
    setVehicleHpMax("");
    setVehicleSearchResults([]);
    setVehicleTotalItems(0);
    setSelectedVehicle(null);
    setBrandId(0);
    setModelId(0);
    setFuelTypeId(0);
    setEngineId(0);
    setLocation("");
    setYear("");
    setHasCalculated(false);
  };

  const selectVehicle = (vehicle: VehicleDefinitionSearchItem) => {
    setSelectedVehicle((current) => current?.id === vehicle.id ? null : vehicle);
    setBrandId(vehicle.brand.id);
    setModelId(vehicle.model.id);
    setFuelTypeId(vehicle.fuelType.id);
    setEngineId(vehicle.engine.id);
    setLocation(vehicle.market?.name ?? "");
    setYear(String(vehicle.year));
    setHasCalculated(false);
  };

  useEffect(() => {
    let cancelled = false;
    setVehicleLookupLoading(true);
    const lookupRequest = vehicleBrandIds.length
      ? getFilteredVehicleDefinitionLookups({
          brandIds: vehicleBrandIds.map(Number),
          lang: "hy",
        }, cashRegisterId)
      : getVehicleDefinitionLookups("hy", undefined, cashRegisterId);

    void lookupRequest
      .then((lookups) => { if (!cancelled) setVehicleLookups(lookups); })
      .catch(() => { if (!cancelled) toast.error(t("operatorPage.workshop.error.loadVehicleDefinitionsFailed")); })
      .finally(() => { if (!cancelled) setVehicleLookupLoading(false); });
    return () => { cancelled = true; };
  }, [cashRegisterId, t, vehicleBrandIds]);

  const normalizedTemplates = useMemo<NormalizedTemplate[]>(() => {
    return vehicleTemplates
      .map((template) => {
        const raw = template as unknown as Record<string, unknown>;
        const id = Number(raw.id ?? 0);
        const brandId = Number(raw.brandId ?? raw.vehicleBrandId ?? 0);
        const modelId = Number(raw.modelId ?? raw.vehicleModelId ?? 0);
        const fuelTypeId = Number(raw.fuelTypeId ?? 0);
        const engineId = Number(raw.engineId ?? 0);
        const yearValue = Number(raw.year ?? 0);
        const locationValue =
          String(raw.location ?? raw.locationName ?? raw.marketName ?? "").trim();
        const rawCategories = Array.isArray(raw.categories)
          ? (raw.categories as Array<Record<string, unknown>>)
          : [];
        const normalizedFromItems = Array.isArray(raw.items)
          ? (raw.items
              .map((i: Record<string, unknown>) => ({
                serviceId: Number(i.serviceId ?? 0),
                serviceName: String(i.serviceName ?? i.serviceCode ?? "").trim() || undefined,
                customerPrice:
                  i.customerPrice != null ? Number(i.customerPrice) : undefined,
                employeeId: i.employeeId != null ? Number(i.employeeId) : undefined,
                serviceCategoryId:
                  i.serviceCategoryId != null ? Number(i.serviceCategoryId) : undefined,
                serviceCategoryName:
                  i.serviceCategoryName != null
                    ? String(i.serviceCategoryName)
                    : undefined,
                isProgrammerService:
                  i.isProgrammerService != null
                    ? Boolean(i.isProgrammerService)
                    : undefined,
                hasProgrammerPricing:
                  i.hasProgrammerPricing != null
                    ? Boolean(i.hasProgrammerPricing)
                    : Boolean(i["hasПrogrammerPricing"]),
                bestProgrammerUsername:
                  i.bestProgrammerUsername != null
                    ? String(i.bestProgrammerUsername)
                    : null,
                programmerServiceCost:
                  i.programmerServiceCost != null
                    ? Number(i.programmerServiceCost)
                    : null,
                programmerSellingPrice:
                  i.programmerSellingPrice != null
                    ? Number(i.programmerSellingPrice)
                    : null,
                programmerProfit:
                  i.programmerProfit != null
                    ? Number(i.programmerProfit)
                    : null,
              }))
              .filter((i) => i.serviceId > 0))
          : [];

        const normalizedFromCategories = rawCategories.flatMap((category) => {
          const categoryId = Number(category.serviceCategoryId ?? 0);
          const categoryName =
            category.serviceCategoryName != null
              ? String(category.serviceCategoryName)
              : undefined;
          const categoryIsProgrammer =
            category.isProgrammerCategory != null
              ? Boolean(category.isProgrammerCategory)
              : undefined;

          const categoryServices = Array.isArray(category.items)
            ? (category.items as Array<Record<string, unknown>>)
            : Array.isArray(category.services)
              ? (category.services as Array<Record<string, unknown>>)
              : [];

          if (categoryServices.length === 0) {
            return [];
          }

          return categoryServices
            .map((service) => ({
              serviceId: Number(service.serviceId ?? 0),
              serviceName:
                String(service.serviceName ?? service.serviceCode ?? "").trim() ||
                undefined,
              customerPrice:
                service.customerPrice != null
                  ? Number(service.customerPrice)
                  : undefined,
              employeeId:
                service.employeeId != null ? Number(service.employeeId) : undefined,
              serviceCategoryId: categoryId > 0 ? categoryId : undefined,
              serviceCategoryName: categoryName,
              isProgrammerService:
                service.isProgrammerService != null
                  ? Boolean(service.isProgrammerService)
                  : categoryIsProgrammer,
              hasProgrammerPricing:
                service.hasProgrammerPricing != null
                  ? Boolean(service.hasProgrammerPricing)
                  : Boolean(service["hasПrogrammerPricing"]),
              bestProgrammerUsername:
                service.bestProgrammerUsername != null
                  ? String(service.bestProgrammerUsername)
                  : null,
              programmerServiceCost:
                service.programmerServiceCost != null
                  ? Number(service.programmerServiceCost)
                  : null,
              programmerSellingPrice:
                service.programmerSellingPrice != null
                  ? Number(service.programmerSellingPrice)
                  : null,
              programmerProfit:
                service.programmerProfit != null
                  ? Number(service.programmerProfit)
                  : null,
            }))
            .filter((service) => service.serviceId > 0);
        });

        const items =
          normalizedFromItems.length > 0
            ? normalizedFromItems
            : normalizedFromCategories;

        const fallbackCategoryId = Number(raw.serviceCategoryId ?? 0);
        const derivedCategoryId =
          fallbackCategoryId > 0
            ? fallbackCategoryId
            : Number(rawCategories[0]?.serviceCategoryId ?? 0);
        const fallbackCategoryName =
          raw.serviceCategoryName != null
            ? String(raw.serviceCategoryName)
            : rawCategories[0]?.serviceCategoryName != null
              ? String(rawCategories[0]?.serviceCategoryName)
              : undefined;

        return {
          id,
          brandId,
          brandName: String(raw.brandName ?? raw.vehicleBrandName ?? `#${brandId}`),
          modelId,
          modelName: String(raw.modelName ?? raw.vehicleModelName ?? `#${modelId}`),
          year: yearValue,
          fuelTypeId,
          fuelTypeName: String(raw.fuelTypeName ?? `#${fuelTypeId}`),
          engineId,
          engineName: String(raw.engineName ?? `#${engineId}`),
          location: locationValue,
          serviceCategoryId: derivedCategoryId,
          serviceCategoryName: fallbackCategoryName,
          isActive: raw.isActive !== false,
          items,
        };
      })
      .filter(
        (template) =>
          template.id > 0 &&
          template.brandId > 0 &&
          template.modelId > 0 &&
          template.fuelTypeId > 0 &&
          template.engineId > 0 &&
          template.year > 0,
      );
  }, [vehicleTemplates]);

  const activeTemplates = useMemo(
    () => normalizedTemplates.filter((template) => template.isActive),
    [normalizedTemplates],
  );

  const brandOptions = useMemo(() => {
    const map = new Map<number, string>();
    activeTemplates.forEach((template) => {
      if (!map.has(template.brandId)) {
        map.set(template.brandId, template.brandName || `#${template.brandId}`);
      }
    });

    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [activeTemplates]);

  const modelOptions = useMemo(() => {
    const map = new Map<number, string>();
    activeTemplates
      .filter((template) => template.brandId === brandId)
      .forEach((template) => {
        if (!map.has(template.modelId)) {
          map.set(template.modelId, template.modelName || `#${template.modelId}`);
        }
      });

    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [activeTemplates, brandId]);

  const locationOptions = useMemo(
    () =>
      Array.from(
        new Set(
          activeTemplates
            .filter(
              (template) =>
                template.brandId === brandId &&
                template.modelId === modelId &&
                template.fuelTypeId === fuelTypeId &&
                template.engineId === engineId,
            )
            .map((template) => template.location)
            .filter((value) => !!value),
        ),
      ),
    [activeTemplates, brandId, modelId, fuelTypeId, engineId],
  );

  const fuelTypeOptions = useMemo(() => {
    const map = new Map<number, string>();
    activeTemplates
      .filter(
        (template) =>
          template.brandId === brandId && template.modelId === modelId,
      )
      .forEach((template) => {
        if (!map.has(template.fuelTypeId)) {
          map.set(template.fuelTypeId, template.fuelTypeName || `#${template.fuelTypeId}`);
        }
      });

    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [activeTemplates, brandId, modelId]);

  const engineOptions = useMemo(() => {
    const map = new Map<number, string>();
    activeTemplates
      .filter(
        (template) =>
          template.brandId === brandId &&
          template.modelId === modelId &&
          template.fuelTypeId === fuelTypeId,
      )
      .forEach((template) => {
        if (!map.has(template.engineId)) {
          map.set(template.engineId, template.engineName || `#${template.engineId}`);
        }
      });

    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [activeTemplates, brandId, modelId, fuelTypeId]);

  const yearOptions = useMemo(
    () =>
      Array.from(
        new Set(
          activeTemplates
            .filter(
              (template) =>
                template.brandId === brandId &&
                template.modelId === modelId &&
                template.fuelTypeId === fuelTypeId &&
                template.engineId === engineId &&
                template.location === location,
            )
            .map((template) => template.year),
        ),
      ).sort((a, b) => b - a),
    [activeTemplates, brandId, modelId, fuelTypeId, engineId, location],
  );

  useEffect(() => {
    if (!brandId) return;
    if (!brandOptions.some((brand) => brand.id === brandId)) {
      setBrandId(0);
      setModelId(0);
      setFuelTypeId(0);
      setEngineId(0);
      setLocation("");
      setYear("");
      setHasCalculated(false);
    }
  }, [brandId, brandOptions]);

  useEffect(() => {
    if (!modelId || !brandId) return;
    if (!modelOptions.some((model) => model.id === modelId)) {
      setModelId(0);
      setFuelTypeId(0);
      setEngineId(0);
      setLocation("");
      setYear("");
      setHasCalculated(false);
    }
  }, [brandId, modelId, modelOptions]);

  useEffect(() => {
    if (!fuelTypeId) return;
    if (!fuelTypeOptions.some((item) => item.id === fuelTypeId)) {
      setFuelTypeId(0);
      setEngineId(0);
      setLocation("");
      setYear("");
      setHasCalculated(false);
    }
  }, [fuelTypeId, fuelTypeOptions]);

  useEffect(() => {
    if (!engineId) return;
    if (!engineOptions.some((item) => item.id === engineId)) {
      setEngineId(0);
      setLocation("");
      setYear("");
      setHasCalculated(false);
    }
  }, [engineId, engineOptions]);

  useEffect(() => {
    if (!location) return;
    if (!locationOptions.includes(location)) {
      setLocation("");
      setYear("");
      setHasCalculated(false);
    }
  }, [location, locationOptions]);

  useEffect(() => {
    if (!year) return;
    if (!yearOptions.includes(Number(year))) {
      setYear("");
      setHasCalculated(false);
    }
  }, [year, yearOptions]);

  useEffect(() => {
    if (!hasCalculated) return;

    resultsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [hasCalculated]);

  useEffect(() => {
    if (!hasCalculated) {
      setCreatedEstimate(null);
    }
  }, [hasCalculated]);

  useEffect(() => {
    setSelectedCategoryPath([]);
    setSelectedProductId("");
  }, [categoryTree, products]);

  const categoryParentById = useMemo(() => {
    const parentMap = new Map<number, number | null>();

    const walk = (nodes: CategoryNode[]) => {
      nodes.forEach((node) => {
        parentMap.set(node.id, node.parentCategoryId ?? null);
        if (Array.isArray(node.subCategories) && node.subCategories.length > 0) {
          walk(node.subCategories);
        }
      });
    };

    walk(categoryTree);
    return parentMap;
  }, [categoryTree]);

  const selectedTemplate = useMemo(() => {
    if (selectedVehicle) {
      return {
        id: selectedVehicle.id,
        brandId: selectedVehicle.brand.id,
        brandName: selectedVehicle.brand.name,
        modelId: selectedVehicle.model.id,
        modelName: selectedVehicle.model.name,
        year: selectedVehicle.year,
        fuelTypeId: selectedVehicle.fuelType.id,
        fuelTypeName: selectedVehicle.fuelType.name,
        engineId: selectedVehicle.engine.id,
        engineName: selectedVehicle.engine.name,
        location: selectedVehicle.market?.name ?? "",
        serviceCategoryId: 0,
        isActive: true,
        items: [],
      } satisfies NormalizedTemplate;
    }

    const yearNumber = Number(year || 0);
    if (!brandId || !modelId || !yearNumber || !location) return null;

    return (
      activeTemplates.find(
        (item) =>
          item.brandId === brandId &&
          item.modelId === modelId &&
          item.fuelTypeId === fuelTypeId &&
          item.engineId === engineId &&
          item.year === yearNumber &&
          String(item.location || "").toLowerCase() === String(location || "").toLowerCase(),
      ) ?? null
    );
  }, [activeTemplates, brandId, modelId, fuelTypeId, engineId, year, location, selectedVehicle]);

  const selectedTemplateServiceCategory = useMemo(() => {
    if (!selectedTemplate) return undefined;
    return serviceCategories.find(
      (category) => category.id === selectedTemplate.serviceCategoryId,
    );
  }, [selectedTemplate, serviceCategories]);

  const isSelectedTemplateProgramming = useMemo(
    () =>
      isProgrammingServiceCategory(selectedTemplateServiceCategory?.code) ||
      isProgrammingServiceCategory(selectedTemplateServiceCategory?.name) ||
      isProgrammingServiceCategory(selectedTemplate?.serviceCategoryName),
    [selectedTemplate, selectedTemplateServiceCategory],
  );

  useEffect(() => {
    setSelectedServiceIds([]);
    setOnDutyEmployeesByCategory({});
    setSelectedEmployeeByServiceId({});
    setProgrammingVehicleServices(null);
    setResolvedVehicleDefinitionId(0);
    setHasCalculated(false);
  }, [selectedTemplate?.id]);

  useEffect(() => {
    if (!selectedTemplate) {
      setResolvedVehicleDefinitionId(0);
      return;
    }

    let cancelled = false;
    void searchVehicleDefinitions({
      brandId: selectedTemplate.brandId,
      modelId: selectedTemplate.modelId,
      fuelTypeId: selectedTemplate.fuelTypeId,
      engineId: selectedTemplate.engineId,
      year: selectedTemplate.year,
      page: 1,
      pageSize: 50,
    }, cashRegisterId).then((response) => {
      if (cancelled) return;
      const locationMatch = response.results.find((vehicle) =>
        String(vehicle.market?.name ?? "").toLowerCase() === selectedTemplate.location.toLowerCase(),
      );
      setResolvedVehicleDefinitionId((locationMatch ?? response.results[0])?.id ?? 0);
    }).catch(() => {
      if (!cancelled) setResolvedVehicleDefinitionId(selectedTemplate.id);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedTemplate]);

  useEffect(() => {
    if (!selectedTemplate || !resolvedVehicleDefinitionId) {
      setProgrammingVehicleServices(null);
      setIsProgrammingServicesLoading(false);
      return;
    }

    const loadProgrammingServices = async () => {
      try {
        setIsProgrammingServicesLoading(true);

        const [vehicleServices, response] = await Promise.all([
          getVehicleEcuServices(resolvedVehicleDefinitionId),
          getProgrammingServicesWithPricing({
            brandId: Number(selectedTemplate.brandId || 0),
            modelId: Number(selectedTemplate.modelId || 0),
            year: Number(selectedTemplate.year || 0),
            fuelTypeId: Number(selectedTemplate.fuelTypeId || 0),
            engineId: Number(selectedTemplate.engineId || 0),
          }, cashRegisterId),
        ]);

        const activeVehicleServices = vehicleServices.filter((item) => item.isActive);

        const apiServices = response
          .filter((item) => Number(item.id || 0) > 0)
          .map((item) => ({
            serviceId: Number(item.id || 0),
            serviceName: item.name || item.code || `#${item.id}`,
            customerPrice: item.programmerSellingPrice ?? 0,
            employeeId: undefined,
            serviceCategoryId: item.serviceCategoryId,
            serviceCategoryName: item.serviceCategoryName,
            hasProgrammerPricing: Boolean(item.hasProgrammerPricing),
            bestProgrammerUsername: item.bestProgrammerUsername ?? null,
            programmerServiceCost: item.programmerServiceCost ?? null,
            programmerSellingPrice: item.programmerSellingPrice ?? null,
            programmerProfit: item.programmerProfit ?? null,
          }));

        const apiServiceById = new Map(
          apiServices.map((service) => [service.serviceId, service]),
        );

        const attachedServices = activeVehicleServices.map((mapping) => {
          const priced = apiServiceById.get(mapping.serviceId);
          return {
            serviceId: mapping.serviceId,
            serviceName: mapping.serviceName,
            customerPrice: priced?.customerPrice ?? 0,
            employeeId: undefined,
            serviceCategoryId: priced?.serviceCategoryId,
            serviceCategoryName: priced?.serviceCategoryName,
            isProgrammerService: true,
            hasProgrammerPricing: Boolean(priced?.hasProgrammerPricing),
            bestProgrammerUsername: priced?.bestProgrammerUsername ?? null,
            programmerServiceCost: priced?.programmerServiceCost ?? null,
            programmerSellingPrice: priced?.programmerSellingPrice ?? null,
            programmerProfit: priced?.programmerProfit ?? null,
          };
        });

        const templateServices = (selectedTemplate.items ?? []).filter(
          (item) => Number(item.serviceId || 0) > 0 && item.isProgrammerService,
        );

        const mergedTemplateServices = templateServices.map((templateItem) => {
          const serviceId = Number(templateItem.serviceId || 0);
          const matchedApi = apiServiceById.get(serviceId);

          if (matchedApi) {
            apiServiceById.delete(serviceId);
            return {
              ...matchedApi,
              serviceName:
                matchedApi.serviceName ||
                templateItem.serviceName ||
                `#${serviceId}`,
            };
          }

          return {
            serviceId,
            serviceName: templateItem.serviceName || `#${serviceId}`,
            customerPrice: Number(templateItem.customerPrice || 0),
            employeeId: templateItem.employeeId,
            hasProgrammerPricing: false,
            bestProgrammerUsername: null,
            serviceCategoryId: templateItem.serviceCategoryId,
            serviceCategoryName: templateItem.serviceCategoryName,
            isProgrammerService: true,
            programmerServiceCost: null,
            programmerSellingPrice: null,
            programmerProfit: null,
          };
        });

        const remainingApiServices = Array.from(apiServiceById.values());

        const services = attachedServices.length > 0
          ? attachedServices
          : [...mergedTemplateServices, ...remainingApiServices];

        if (attachedServices.length > 0) {
          setProgrammingVehicleServices(services);
          return;
        }

        setProgrammingVehicleServices(services);
      } catch {
        setProgrammingVehicleServices([]);
        toast.error(t("operatorPage.workshop.error.loadProgrammingServicesFailed"));
      } finally {
        setIsProgrammingServicesLoading(false);
      }
    };

    void loadProgrammingServices();
  }, [cashRegisterId, resolvedVehicleDefinitionId, selectedTemplate, t]);

  useEffect(() => {
    const selectedIds = new Set(selectedServiceIds);
    const selectedServices = (selectedTemplate?.items ?? []).filter(
      (item) =>
        selectedIds.has(Number(item.serviceId || 0)) &&
        Number(item.serviceId || 0) > 0,
    );

    const categoryIds = Array.from(
      new Set(
        selectedServices
          .map((item) =>
            Number(item.serviceCategoryId || 0) ||
            Number(selectedTemplate?.serviceCategoryId || 0),
          )
          .filter((id) => id > 0),
      ),
    );

    if (!shopId || categoryIds.length === 0) {
      setOnDutyEmployeesByCategory({});
      return;
    }

    const loadOnDutyEmployees = async () => {
      try {
        setIsOnDutyLoading(true);
        const today = new Date().toISOString().slice(0, 10);

        const results = await Promise.all(
          categoryIds.map(async (serviceCategoryId) => {
            try {
              const employees = await getEmployeesOnDuty({
                shopId,
                serviceCategoryId,
                date: today,
                cashRegisterId,
              });
              return { serviceCategoryId, employees };
            } catch {
              return { serviceCategoryId, employees: [] as EmployeeItem[] };
            }
          }),
        );

        setOnDutyEmployeesByCategory(
          results.reduce<Record<number, EmployeeItem[]>>(
            (acc, result) => ({
              ...acc,
              [result.serviceCategoryId]: result.employees,
            }),
            {},
          ),
        );
      } catch {
        setOnDutyEmployeesByCategory({});
      } finally {
        setIsOnDutyLoading(false);
      }
    };

    void loadOnDutyEmployees();
  }, [
    cashRegisterId,
    selectedServiceIds,
    selectedTemplate,
    shopId,
  ]);

  const productOptions = useMemo<ProductOption[]>(
    () =>
      products
        .filter((item) => Number(item.productId || item.product?.id || 0) > 0)
        .map((item) => ({
          categoryId: Number(item.product?.categoryId || 0),
          stockId: item.id,
          productId: Number(item.productId || item.product?.id || 0),
          sku: (item.product?.sku || item.product?.code || `#${item.productId}`).trim(),
          code: (item.product?.code || item.product?.sku || `#${item.productId}`).trim(),
          salePrice: Number(item.salePrice || 0),
          categoryPath: [],
        }))
        .map((item) => {
          const categoryId = item.categoryId;
          if (!categoryId || !categoryParentById.has(categoryId)) {
            return item;
          }

          const path: number[] = [];
          let current: number | null = categoryId;

          while (current != null && current > 0) {
            path.push(current);
            current = categoryParentById.get(current) ?? null;
          }

          return {
            ...item,
            categoryPath: path.reverse(),
          };
        }),
    [products, categoryParentById],
  );

  const categorySelection = useMemo(() => {
    const levels: Array<Array<{ id: number; name: string }>> = [];
    let resolvedPath: number[] = [];
    let currentNodes = categoryTree;
    let lastSelectedNode: CategoryNode | null = null;

    while (Array.isArray(currentNodes) && currentNodes.length > 0) {
      const nextOptions = currentNodes
        .map((node) => ({
          id: Number(node.id || 0),
          name: String(node.name || node.code || `#${node.id}`),
        }))
        .filter((node) => node.id > 0)
        .sort((a, b) => a.name.localeCompare(b.name));

      if (!nextOptions.length) {
        break;
      }

      levels.push(nextOptions);

      const selectedId = selectedCategoryPath[resolvedPath.length];
      if (!selectedId) {
        break;
      }

      const selectedNode = currentNodes.find(
        (node) => Number(node.id || 0) === Number(selectedId),
      );
      if (!selectedNode) {
        break;
      }

      resolvedPath = [...resolvedPath, selectedId];
      lastSelectedNode = selectedNode;
      currentNodes = Array.isArray(selectedNode.subCategories)
        ? selectedNode.subCategories
        : [];
    }

    const isLeafSelected =
      !!lastSelectedNode &&
      (Array.isArray(lastSelectedNode.subCategories)
        ? lastSelectedNode.subCategories.length === 0
        : true);

    const selectedCategoryCanHaveProducts =
      !!lastSelectedNode && lastSelectedNode.canHaveProducts === true;

    return {
      levels,
      resolvedPath,
      isComplete:
        resolvedPath.length > 0 && (isLeafSelected || selectedCategoryCanHaveProducts),
    };
  }, [categoryTree, selectedCategoryPath]);

  const selectedCategoryBreadcrumb = useMemo(
    () =>
      categorySelection.resolvedPath
        .map((id, levelIndex) => {
          const label = categorySelection.levels[levelIndex]?.find(
            (item) => item.id === id,
          )?.name;
          return label || `#${id}`;
        })
        .join(" > "),
    [categorySelection],
  );

  const filteredProductOptions = useMemo(() => {
    if (!categorySelection.isComplete) return [];

    return productOptions.filter((item) =>
      categorySelection.resolvedPath.every(
        (id, index) => item.categoryPath[index] === id,
      ),
    );
  }, [productOptions, categorySelection]);

  const renderedServiceLines = useMemo(() => {
    const baseServices = selectedTemplate?.items ?? [];
    if (!programmingVehicleServices?.length) {
      return baseServices;
    }

    const programmingByServiceId = new Map(
      programmingVehicleServices.map((item) => [Number(item.serviceId || 0), item]),
    );

    const mergedBaseServices = baseServices.map((line) => {
      const serviceId = Number(line.serviceId || 0);
      const override = programmingByServiceId.get(serviceId);

      if (!override) {
        return line;
      }

      return {
        ...line,
        ...override,
        serviceName: override.serviceName || line.serviceName,
      };
    });

    const baseIds = new Set(mergedBaseServices.map((line) => Number(line.serviceId || 0)));
    return [
      ...mergedBaseServices.filter((line) => !line.isProgrammerService),
      ...programmingVehicleServices.filter((line) => !baseIds.has(Number(line.serviceId || 0))),
      ...mergedBaseServices.filter((line) => line.isProgrammerService),
    ];
  }, [programmingVehicleServices, selectedTemplate]);

  const getServiceLinePrice = (item: NormalizedTemplate["items"][number]) => {
    if (item.isProgrammerService) {
      if (item.hasProgrammerPricing) {
        return Number(item.programmerSellingPrice || 0);
      }
      return 0;
    }

    return Number(item.customerPrice || 0);
  };

  const selectedServiceLines = useMemo(
    () =>
      renderedServiceLines.filter((item) =>
        selectedServiceIds.includes(Number(item.serviceId || 0)),
      ),
    [renderedServiceLines, selectedServiceIds],
  );

  const getServiceCategoryId = (line: NormalizedTemplate["items"][number]) =>
    Number(line.serviceCategoryId || 0) || Number(selectedTemplate?.serviceCategoryId || 0);

  const getOnDutyForLine = (line: NormalizedTemplate["items"][number]) =>
    onDutyEmployeesByCategory[getServiceCategoryId(line)] ?? [];

  const assignedEmployeeByServiceId = useMemo(() => {
    const assignments = new Map<number, EmployeeItem | null>();
    if (!selectedServiceLines.length) return assignments;

    const onDutyIndexByCategory = new Map<number, number>();

    selectedServiceLines.forEach((line) => {
      const serviceId = Number(line.serviceId || 0);
      if (serviceId <= 0) return;

      const templateEmployeeId = Number(line.employeeId || 0);
      const serviceCategoryId = getServiceCategoryId(line);
      const onDutyForCategory = getOnDutyForLine(line);

      if (!serviceCategoryId) {
        assignments.set(serviceId, null);
        return;
      }

      if (templateEmployeeId > 0) {
        const fromOnDutyTemplate = onDutyForCategory.find(
          (employee) => Number(employee.id || 0) === templateEmployeeId,
        );
        assignments.set(serviceId, fromOnDutyTemplate ?? null);
        return;
      }

      if (!onDutyForCategory.length) {
        assignments.set(serviceId, null);
        return;
      }

      const currentIndex = onDutyIndexByCategory.get(serviceCategoryId) ?? 0;
      const assigned =
        onDutyForCategory[currentIndex % onDutyForCategory.length] ?? null;
      onDutyIndexByCategory.set(serviceCategoryId, currentIndex + 1);
      assignments.set(serviceId, assigned);
    });

    return assignments;
  }, [
    onDutyEmployeesByCategory,
    selectedServiceLines,
    selectedTemplate,
  ]);

  const servicesPrice = useMemo(
    () =>
      selectedServiceLines.reduce(
        (sum, item) => sum + getServiceLinePrice(item),
        0,
      ),
    [selectedServiceLines, isSelectedTemplateProgramming],
  );

  const productsPrice = useMemo(
    () =>
      productLines.reduce(
        (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0),
        0,
      ),
    [productLines],
  );

  const totalPrice = servicesPrice + productsPrice;
  const printedAt = useMemo(() => new Date().toLocaleString(), [hasCalculated]);

  const workshopSteps = [
    { key: "vehicle", label: t("operatorPage.workshop.workflow.vehicle") },
    { key: "order", label: t("operatorPage.workshop.workflow.orderDetails") },
    { key: "referral", label: t("operatorPage.workshop.workflow.referral") },
    { key: "services", label: t("operatorPage.workshop.workflow.services") },
    { key: "products", label: t("operatorPage.workshop.workflow.products") },
  ] as const;

  const [currentStep, setCurrentStep] = useState<number>(1);

  const stepCompletion = {
    1: Boolean(
      selectedVehicle ||
        (brandId && modelId && fuelTypeId && engineId && location && year),
    ),
    2: Boolean(
      vinCode.trim() &&
        mileageKm.trim() &&
        Number(mileageKm) > 0 &&
        customerPhone.trim() &&
        orderComment.trim(),
    ),
    3: true,
    4: Boolean(selectedTemplate && selectedServiceLines.length > 0),
    5: true,
  } as const;

  const gotoStep = (step: number) => {
    if (step > 1 && !stepCompletion[1]) {
      toast.error(t("operatorPage.workshop.error.requiredVehicleFields"));
      return;
    }

    setCurrentStep(Math.min(workshopSteps.length, Math.max(1, step)));
  };

  const goToNextStep = () => {
    if (currentStep === 1 && !stepCompletion[1]) {
      toast.error(t("operatorPage.workshop.error.requiredVehicleFields"));
      return;
    }

    if (currentStep === 4 && !stepCompletion[4]) {
      toast.error(t("operatorPage.workshop.error.selectAtLeastOneService"));
      return;
    }

    if (currentStep < workshopSteps.length) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const addProductLine = () => {
    const stockId = Number(selectedProductId || 0);
    if (!stockId) return;

    const selected = filteredProductOptions.find((item) => item.stockId === stockId);
    if (!selected) return;

    setProductLines((prev) => {
      const existing = prev.find((line) => line.shopStockId === stockId);
      if (existing) {
        return prev.map((line) =>
          line.shopStockId === stockId
            ? { ...line, quantity: line.quantity + 1 }
            : line,
        );
      }

      return [
        ...prev,
        {
          productId: selected.productId,
          shopStockId: selected.stockId,
          sku: selected.sku,
          code: selected.code,
          unitPrice: selected.salePrice,
          quantity: 1,
        },
      ];
    });

    setSelectedProductId("");
    setHasCalculated(false);
  };

  const updateQuantity = (shopStockId: number, quantity: string) => {
    const value = Number(quantity);
    if (Number.isNaN(value) || value < 0) return;

    setProductLines((prev) =>
      prev.map((line) =>
        line.shopStockId === shopStockId
          ? { ...line, quantity: value }
          : line,
      ),
    );
    setHasCalculated(false);
  };

  const removeLine = (shopStockId: number) => {
    setProductLines((prev) => prev.filter((line) => line.shopStockId !== shopStockId));
    setHasCalculated(false);
  };

  const createEstimate = async () => {
    if (!selectedTemplate || !hasCalculated) return null;

    if (
      !vinCode.trim() ||
      !mileageKm.trim() ||
      Number(mileageKm) <= 0 ||
      !customerPhone.trim() ||
      !orderComment.trim()
    ) {
      toast.error(t("operatorPage.workshop.error.requiredOrderFields"));
      return null;
    }

    const services = selectedServiceLines
      .map((item) => {
        const serviceId = Number(item.serviceId || 0);
        const assignedEmployeeId = Number(
          (selectedEmployeeByServiceId[serviceId] ?? assignedEmployeeByServiceId.get(serviceId)?.id) || 0,
        );

        return {
          serviceId,
          customerPrice: getServiceLinePrice(item),
          employeeId:
            Number(item.employeeId || 0) ||
            assignedEmployeeId ||
            undefined,
        };
      })
      .filter((item) => item.serviceId > 0);

    if (!services.length) {
      toast.error(t("operatorPage.workshop.error.estimateNeedsServices"));
      return null;
    }

    const estimate = await onSubmit({
      vehicleDefinitionId: resolvedVehicleDefinitionId || selectedTemplate.id,
      vehicleBrandId: selectedTemplate.brandId,
      vehicleModelId: selectedTemplate.modelId,
      vehicleYear: selectedTemplate.year,
      vehicleFuelTypeId: selectedTemplate.fuelTypeId,
      vehicleEngineId: selectedTemplate.engineId,
      location: selectedTemplate.location,
      vinCode: vinCode.trim(),
      mileage: Number(mileageKm),
      customerPhone: customerPhone.trim(),
      notes: orderComment.trim(),
      ...(referralPersonId ? { referralPersonId: Number(referralPersonId) } : {}),
      services,
      products: productLines.map((line) => ({
        shopStockId: line.shopStockId,
        productId: line.productId,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
    });

    return estimate ?? null;
  };

  const resetWorkshopState = (options?: { keepEstimate?: boolean }) => {
    setBrandId(0);
    setModelId(0);
    setFuelTypeId(0);
    setEngineId(0);
    setLocation("");
    setYear("");
    setVinCode("");
    setMileageKm("");
    setCustomerPhone("");
    setReferralPersonId("");
    setOrderComment("");
    setSelectedCategoryPath([]);
    setSelectedProductId("");
    setProductLines([]);
    setSelectedServiceIds([]);
    setOnDutyEmployeesByCategory({});
    // When keepEstimate is true, preserve `createdEstimate` so printing remains available
    if (!options?.keepEstimate) {
      setHasCalculated(false);
      setCreatedEstimate(null);
    }
  };

  const handleCalculate = () => {
    if (!brandId || !modelId || !fuelTypeId || !engineId || !location || !year) {
      toast.error(t("operatorPage.workshop.error.requiredVehicleFields"));
      return;
    }

    if (!selectedTemplate) {
      toast.error(t("operatorPage.workshop.error.templateNotFound"));
      return;
    }

    if (!selectedServiceLines.length) {
      toast.error(t("operatorPage.workshop.error.selectAtLeastOneService"));
      return;
    }

    setHasCalculated(true);
  };

  const handleCreateOrder = async () => {
    if (!selectedTemplate || !hasCalculated) return;

    const estimate = await createEstimate();
    if (estimate?.estimateNumber) {
      setCreatedEstimate(estimate);
      setIsOrderSuccessOpen(true);
    }
  };

  const handlePrintCheck = () => {
    if (!createdEstimate?.estimateNumber) {
      toast.error(t("operatorPage.workshop.error.createBeforePrint"));
      return;
    }

    // Print only after order creation so receipt includes order number,
    // then clear the workshop state for next order.
    window.print();
    resetWorkshopState();
  };

  return (
    <div className={styles.workshopWorkspace}>
      <header className={styles.workshopHeading}>
        <div className={styles.headingCopy}>
          <span className={styles.workshopEyebrow}>{t("operatorPage.workshop.title")}</span>
          <h2>{t("operatorPage.workshop.workflow.title")}</h2>
        </div>
        <div className={styles.workspaceContext}>
          <div className={styles.workspaceMetaPill}>
            <span>{t("operatorPage.workshop.receipt.cashRegister")}</span>
            <strong>{cashRegisterName || "-"}</strong>
          </div>
          <div className={styles.workspaceMetaPill}>
            <span>{t("operatorPage.workshop.receipt.operator")}</span>
            <strong>{operatorName || "-"}</strong>
          </div>
        </div>
      </header>

      <div className={styles.workspaceSignals}>
        <div className={styles.miniStat}>
          <span>{t("operatorPage.workshop.workflow.vehicle")}</span>
          <strong>
            {selectedTemplate
              ? `${selectedTemplate.brandName} ${selectedTemplate.modelName}`
              : t("operatorPage.workshop.workflow.vehicleNotSelected")}
          </strong>
        </div>
        <div className={styles.miniStat}>
          <span>{t("operatorPage.workshop.workflow.selectedServices", { count: selectedServiceLines.length })}</span>
          <strong>{selectedServiceLines.length}</strong>
        </div>
        <div className={styles.miniStat}>
          <span>{t("operatorPage.workshop.workflow.selectedProducts", { count: productLines.length })}</span>
          <strong>{productLines.length}</strong>
        </div>
      </div>

      <div className={styles.workshopColumns}>
        <div className={styles.workshopMain}>
          <div className={styles.stepperShell}>
            <div className={styles.stepperBar}>
              {workshopSteps.map((step, index) => {
                const stepNumber = index + 1;
                const isActive = currentStep === stepNumber;
                const isDone = currentStep > stepNumber || Boolean(stepCompletion[stepNumber as keyof typeof stepCompletion]);
                const isLocked = stepNumber > 1 && !stepCompletion[1];

                return (
                  <button
                    key={step.key}
                    type="button"
                    className={`${styles.stepPill} ${isActive ? styles.activeStep : ""} ${isDone ? styles.doneStep : ""} ${isLocked ? styles.lockedStep : ""}`}
                    disabled={isLocked}
                    onClick={() => gotoStep(stepNumber)}
                  >
                    <span className={styles.stepNumber}>{stepNumber}</span>
                    <span>{step.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {currentStep === 1 && (
            <section className={`${styles.fieldBlock} ${styles.workshopStep}`}>
              <div className={styles.workshopStepHeader}>
                <span className={styles.workshopStepNumber}>01</span>
                <h3>{t("operatorPage.workshop.workflow.vehicle")}</h3>
              </div>
              <ProgrammerEcuVehicleStep
                lookups={vehicleLookups}
                 modelOptions={vehicleLookups.models}
                yearOptions={(vehicleLookups.years ?? []).map(String)}
                searchText={vehicleSearchText}
                filtersOpen={vehicleFiltersOpen}
                filterCount={vehicleBrandIds.length + vehicleModelIds.length + vehicleTrimIds.length + vehicleFuelIds.length + vehicleEngineIds.length + vehicleMarketIds.length + vehicleDriveIds.length + vehicleYears.length}
                brandIds={vehicleBrandIds}
                modelIds={vehicleModelIds}
                trimNameIds={vehicleTrimIds}
                fuelTypeIds={vehicleFuelIds}
                engineIds={vehicleEngineIds}
                marketIds={vehicleMarketIds}
                driveTypeIds={vehicleDriveIds}
                selectedYears={vehicleYears}
                hpMin={vehicleHpMin}
                hpMax={vehicleHpMax}
                results={vehicleSearchResults}
                selectedVehicles={selectedVehicle ? [selectedVehicle] : []}
                resultPage={vehicleResultPage}
                totalItems={vehicleTotalItems}
                searchMessage=""
                isSearching={isVehicleSearchLoading}
                isLookupLoading={vehicleLookupLoading}
                onSearchTextChange={setVehicleSearchText}
                onFiltersToggle={() => setVehicleFiltersOpen((value) => !value)}
                onFilterChange={(filter, values) => {
                  const setters: Record<string, (value: string[]) => void> = {
                    brand: setVehicleBrandIds,
                    model: setVehicleModelIds,
                    trim: setVehicleTrimIds,
                    fuel: setVehicleFuelIds,
                    engine: setVehicleEngineIds,
                    market: setVehicleMarketIds,
                    drive: setVehicleDriveIds,
                    year: setVehicleYears,
                  };
                   if (filter === "brand") setVehicleModelIds([]);
                  setters[filter]?.(values);
                }}
                onHpChange={(field, value) => field === "min" ? setVehicleHpMin(value) : setVehicleHpMax(value)}
                onClear={clearVehicleSearch}
                onSearch={(page) => void searchVehicles(page)}
                onToggleVehicle={selectVehicle}
                onRemoveVehicle={() => setSelectedVehicle(null)}
                onNext={() => gotoStep(2)}
              />
            </section>
          )}

          {currentStep === 3 && (
            <section className={`${styles.fieldBlock} ${styles.workshopStep}`}>
              <div className={styles.workshopStepHeader}>
                <span className={styles.workshopStepNumber}>02</span>
                <h3>{t("operatorPage.workshop.workflow.referral")}</h3>
              </div>
              <Select
                label={t("operatorPage.workshop.fields.referralPerson")}
                value={referralPersonId}
                onChange={(e) => {
                  setReferralPersonId(e.target.value);
                  setHasCalculated(false);
                }}
                disabled={isReferralPersonsLoading}
                searchable
              >
                <option value="">
                  {isReferralPersonsLoading
                    ? t("operatorPage.workshop.states.loadingReferralPersons")
                    : referralPersons.length
                      ? t("operatorPage.workshop.states.selectReferralPerson")
                      : t("operatorPage.workshop.states.noReferralPersons")}
                </option>
                {referralPersons.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} ({person.code})
                  </option>
                ))}
              </Select>
            </section>
          )}

          {(currentStep === 4 || currentStep === 5) && (
            <section className={`${styles.fieldBlock} ${styles.workshopStep}`}>
              <div className={styles.workshopStepHeader}>
                <span className={styles.workshopStepNumber}>{currentStep === 4 ? "04" : "05"}</span>
                <h3>
                  {t(
                    currentStep === 4
                      ? "operatorPage.workshop.workflow.services"
                      : "operatorPage.workshop.workflow.products",
                  )}
                </h3>
              </div>
              {currentStep === 4 && selectedTemplate && (renderedServiceLines.length > 0 || isProgrammingServicesLoading) && (
                <div className={styles.servicesSelector}>
                  <div className={styles.orderInfoTitle}>{t("operatorPage.workshop.fields.services")}</div>
                  {isSelectedTemplateProgramming && isProgrammingServicesLoading && (
                    <div className={styles.emptyProducts}>
                      {t("operatorPage.workshop.programming.loading")}
                    </div>
                  )}
                  <div className={styles.servicesList}>
                    {renderedServiceLines.map((line) => {
                      const serviceId = Number(line.serviceId || 0);
                      const checked = selectedServiceIds.includes(serviceId);
                      const assignedEmployee = assignedEmployeeByServiceId.get(serviceId) ?? null;
                      const onDutyForService = getOnDutyForLine(line);
                      return (
                        <div key={serviceId} className={styles.serviceLine}>
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(value) => {
                              setSelectedServiceIds((prev) => {
                                if (value) {
                                  return prev.includes(serviceId) ? prev : [...prev, serviceId];
                                }
                                return prev.filter((id) => id !== serviceId);
                              });
                              setHasCalculated(false);
                            }}
                          />
                          <div className={styles.serviceLineText}>
                            <span>{line.serviceName || `#${serviceId}`}</span>
                            <strong>{getServiceLinePrice(line).toLocaleString()} AMD</strong>
                          </div>
                          {checked && (
                            <div className={styles.emptyProducts}>
                              {isOnDutyLoading ? (
                                t("operatorPage.workshop.onDuty.loading")
                              ) : assignedEmployee ? (
                                t("operatorPage.workshop.onDuty.assigned", {
                                  employee: assignedEmployee.fullName,
                                })
                              ) : onDutyForService.length ? (
                                <div>
                                  {onDutyForService.map((emp, idx) => (
                                    <span key={emp.id}>
                                      {emp.fullName}
                                      {idx < onDutyForService.length - 1 ? ", " : ""}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                t("operatorPage.workshop.onDuty.none")
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {currentStep === 4 && !selectedTemplate && (
                <div className={styles.workshopEmptyState}>
                  {t("operatorPage.workshop.states.selectVehicleBeforeServices")}
                </div>
              )}

              {currentStep === 5 && <div className={styles.workshopProductSection}>
                <div className={styles.workshopSubsectionHeader}>
                  <h4>{t("operatorPage.workshop.workflow.products")}</h4>
                  <span>{t("operatorPage.workshop.productCount", { count: productLines.length })}</span>
                </div>
                <div className={styles.productPickerRow}>
                  {selectedCategoryBreadcrumb ? (
                    <div className={styles.categoryBreadcrumb}>
                      {selectedCategoryBreadcrumb}
                    </div>
                  ) : null}

                  {categorySelection.levels.map((options, levelIndex) => (
                    <Select
                      key={`category-level-${levelIndex}`}
                      label={
                        levelIndex === 0
                          ? t("operatorPage.workshop.fields.parentCategory")
                          : t("operatorPage.workshop.fields.categoryLevel", {
                              level: levelIndex + 1,
                            })
                      }
                      value={String(selectedCategoryPath[levelIndex] || "")}
                      onChange={(e) => {
                        const selectedId = Number(e.target.value) || 0;
                        setSelectedCategoryPath((prev) => {
                          const next = prev.slice(0, levelIndex);
                          if (selectedId > 0) {
                            next[levelIndex] = selectedId;
                          }
                          return next;
                        });
                        setSelectedProductId("");
                      }}
                      disabled={
                        isProductsLoading ||
                        isCategoriesLoading ||
                        (levelIndex > 0 && !selectedCategoryPath[levelIndex - 1])
                      }
                      searchable
                    >
                      <option value="">{t("common.select")}</option>
                      {options.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </Select>
                  ))}

                  <Select
                    label={t("operatorPage.workshop.fields.product")}
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    disabled={
                      isProductsLoading ||
                      isCategoriesLoading ||
                      !categorySelection.isComplete
                    }
                    searchable
                  >
                    <option value="">{t("common.select")}</option>
                    {filteredProductOptions.map((item) => (
                      <option key={`${item.stockId}-${item.productId}`} value={item.stockId}>
                        {item.sku} / {item.code} ({item.salePrice})
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={addProductLine}
                    disabled={!selectedProductId}
                  >
                    <span className={styles.buttonContent}>
                      <Plus className={styles.buttonIcon} size={14} />
                      {t("operatorPage.workshop.actions.addProduct")}
                    </span>
                  </Button>
                  {productLines.length === 0 ? (
                    <div className={styles.emptyProducts}>{t("operatorPage.workshop.emptyProducts")}</div>
                  ) : (
                    productLines.map((line) => (
                      <div key={line.shopStockId} className={styles.productLine}>
                        <div className={styles.productLineMain}>
                          <div className={styles.productCode}>{line.code}</div>
                          <TextField
                            type="number"
                            value={String(line.quantity)}
                            onChange={(e) => updateQuantity(line.shopStockId, e.target.value)}
                            label={t("operatorPage.workshop.fields.quantity")}
                          />
                        </div>
                        <div className={styles.productLineMeta}>
                          <div className={styles.productPrice}>{line.unitPrice.toLocaleString()} AMD</div>
                          <Button
                            type="button"
                            variant="secondary"
                            className={styles.removeProductButton}
                            onClick={() => removeLine(line.shopStockId)}
                            aria-label={t("operatorPage.workshop.actions.removeProduct")}
                            title={t("operatorPage.workshop.actions.removeProduct")}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>}
            </section>
          )}

          {currentStep === 2 && (
            <section className={`${styles.fieldBlock} ${styles.workshopStep}`}>
              <div className={styles.workshopStepHeader}>
                <span className={styles.workshopStepNumber}>02</span>
                <h3>{t("operatorPage.workshop.workflow.orderDetails")}</h3>
              </div>
              <div className={styles.orderInfoBlock}>
                <div className={styles.orderInfoTitle}>{t("operatorPage.workshop.orderInfo.title")}</div>
                <div className={styles.gridTwo}>
                  <TextField
                    label={t("operatorPage.workshop.fields.vinCode")}
                    value={vinCode}
                    onChange={(e) => setVinCode(e.target.value.toUpperCase())}
                    placeholder={t("operatorPage.workshop.placeholders.vinCode")}
                    className={styles.workshopField}
                    inputClassName={styles.placeholderSoft}
                  />
                  <TextField
                    type="number"
                    label={t("operatorPage.workshop.fields.mileageKm")}
                    value={mileageKm}
                    onChange={(e) => setMileageKm(e.target.value)}
                    placeholder={t("operatorPage.workshop.placeholders.mileageKm")}
                    className={styles.workshopField}
                    inputClassName={styles.placeholderSoft}
                  />
                  <div>
                    <label className={sharedStyles.fieldLabel}>{t("operatorPage.workshop.fields.customerPhone")}</label>
                    <CountryPhoneInput
                      phone={customerPhone}
                      selectedCountry={selectedCountry}
                      onCountryChange={(c) => {
                        setSelectedCountry(c);
                        setCustomerPhone("");
                      }}
                      onPhoneChange={(full) => setCustomerPhone(full)}
                    />
                  </div>
                </div>
                <Textarea
                  label={t("operatorPage.workshop.commentLabel")}
                  value={orderComment}
                  onChange={(e) => setOrderComment(e.target.value)}
                  placeholder={t("operatorPage.workshop.placeholders.comment")}
                  rows={4}
                  className={styles.workshopTextarea}
                />
              </div>
            </section>
          )}

          <div className={styles.stepNavigation}>
            <Button type="button" variant="secondary" onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))} disabled={currentStep === 1}>
              <span className={styles.buttonContent}>
                <ArrowLeft className={styles.buttonIcon} size={16} />
              {t("common.back")}
              </span>
            </Button>
            {currentStep < workshopSteps.length ? (
              <Button type="button" variant="primary" className={styles.actionPrimary} onClick={goToNextStep}>
                <span className={styles.buttonContent}>
                {t("common.next")}
                  <ArrowRight className={styles.buttonIcon} size={16} />
                </span>
              </Button>
            ) : (
              <Button type="button" variant="primary" className={styles.actionPrimary} onClick={handleCalculate}>
                <span className={styles.buttonContent}>
                  <Calculator className={styles.buttonIcon} size={16} />
                  {t("operatorPage.workshop.actions.calculate")}
                </span>
              </Button>
            )}
          </div>
        </div>

        <aside className={styles.workshopSummary}>
          <div className={styles.summaryHeading}>
            <div className={styles.summaryTitleWrap}>
              <CarFront className={styles.summaryTitleIcon} size={16} />
              <span>{t("operatorPage.workshop.workflow.summary")}</span>
            </div>
            {createdEstimate?.estimateNumber && (
              <strong>{createdEstimate.estimateNumber}</strong>
            )}
          </div>
          <div className={styles.summaryVehicle}>
            <span>{t("operatorPage.workshop.workflow.vehicle")}</span>
            <strong className={selectedTemplate ? styles.summaryVehicleName : styles.summaryVehicleEmpty}>
              {selectedTemplate
                ? `${selectedTemplate.brandName} ${selectedTemplate.modelName}`
                : t("operatorPage.workshop.workflow.vehicleNotSelected")}
            </strong>
            {selectedTemplate && (
              <small>{[selectedTemplate.year, selectedTemplate.location].filter(Boolean).join(" · ")}</small>
            )}
          </div>
          <div className={styles.summaryCounts}>
            <div className={styles.summaryCountRow}>
              <span className={`${styles.summaryCountIcon} ${styles.summaryServiceIcon}`} aria-hidden="true">
                <Wrench size={15} />
              </span>
              <span className={styles.summaryCountLabel}>{t("operatorPage.workshop.workflow.selectedServices", { count: selectedServiceLines.length })}</span>
              <strong className={styles.summaryCountValue}>{servicesPrice.toLocaleString()} AMD</strong>
            </div>
            <div className={styles.summaryCountRow}>
              <span className={`${styles.summaryCountIcon} ${styles.summaryProductIcon}`} aria-hidden="true">
                <Package size={15} />
              </span>
              <span className={styles.summaryCountLabel}>{t("operatorPage.workshop.workflow.selectedProducts", { count: productLines.length })}</span>
              <strong className={styles.summaryCountValue}>{productsPrice.toLocaleString()} AMD</strong>
            </div>
          </div>
          {selectedServiceLines.length > 0 && (
            <div className={styles.selectedServicesBreakdown}>
              <div className={styles.selectedServicesTitle}>
                {t("operatorPage.workshop.receipt.servicesSection")}
              </div>
              <div className={styles.selectedServicesList}>
                {selectedServiceLines.map((line) => (
                  <div key={line.serviceId} className={styles.selectedServiceRow}>
                    <span>{line.serviceName || `#${line.serviceId}`}</span>
                    <strong>{getServiceLinePrice(line).toLocaleString()} AMD</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div ref={resultsRef} className={styles.summaryTotal}>
            <span>{t("operatorPage.workshop.totalAmount")}</span>
            <strong>{totalPrice.toLocaleString()} AMD</strong>
          </div>
          <div className={styles.summaryActions}>
            <Button
              variant="secondary"
              className={styles.summaryCalculateButton}
              onClick={handleCalculate}
              disabled={vehicleTemplatesLoading || isSubmitting}
            >
              <span className={styles.buttonContent}>
                <Calculator className={styles.buttonIcon} size={14} />
                {t("operatorPage.workshop.actions.calculate")}
              </span>
            </Button>
            <Button
              variant="primary"
              onClick={handleCreateOrder}
              disabled={!hasCalculated || isSubmitting}
              className={`${styles.submitButton} ${styles.actionPrimary} ${styles.summaryCreateButton}`}
            >
              <span className={styles.buttonContent}>
                {isSubmitting ? (
                  <Wrench className={styles.buttonIcon} size={14} />
                ) : (
                  <CheckCheck className={styles.buttonIcon} size={14} />
                )}
                {isSubmitting ? t("common.saving") : t("operatorPage.workshop.createOrder")}
              </span>
            </Button>
            <Button
              variant="secondary"
              className={styles.summaryPrintButton}
              onClick={handlePrintCheck}
              disabled={!createdEstimate?.estimateNumber}
            >
              <span className={styles.buttonContent}>
                <Printer className={styles.buttonIcon} size={14} />
                {t("operatorPage.workshop.actions.printCheck")}
              </span>
            </Button>
          </div>
        </aside>
      </div>

      {hasCalculated && (
        <div className={styles.printArea}>
          <div className={styles.receiptBlock}>
            <div className={styles.receiptHeader}>
              <div>
                <div className={styles.receiptTitle}>{t("operatorPage.workshop.receipt.title")}</div>
                <div className={styles.receiptSubtitle}>{t("operatorPage.workshop.receipt.subtitle")}</div>
                <div className={styles.receiptHeaderMeta}>
                  <span>
                    {t("operatorPage.workshop.receipt.cashRegister")}: {cashRegisterName || "-"}
                  </span>
                  <span>
                    {t("operatorPage.workshop.receipt.operator")}: {operatorName || "-"}
                  </span>
                  <span>
                    {t("operatorPage.workshop.receipt.estimateNumber")}: {createdEstimate?.estimateNumber || "-"}
                  </span>
                </div>
              </div>
              <div className={styles.receiptMeta}>{printedAt}</div>
            </div>

            <div className={styles.receiptSection}>
              <div className={styles.receiptSectionTitle}>{t("operatorPage.workshop.receipt.vehicleSection")}</div>
              <div className={styles.receiptGrid}>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.brand")}</span>
                  <strong>{brandOptions.find((item) => item.id === brandId)?.name || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.model")}</span>
                  <strong>{modelOptions.find((item) => item.id === modelId)?.name || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.year")}</span>
                  <strong>{year || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.location")}</span>
                  <strong>{location || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.fuelType")}</span>
                  <strong>{fuelTypeOptions.find((item) => item.id === fuelTypeId)?.name || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.engine")}</span>
                  <strong>{engineOptions.find((item) => item.id === engineId)?.name || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.vinCode")}</span>
                  <strong>{vinCode || "-"}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.mileageKm")}</span>
                  <strong>{mileageKm || "-"} km</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>{t("operatorPage.workshop.fields.customerPhone")}</span>
                  <strong>{customerPhone || "-"}</strong>
                </div>
              </div>
            </div>

            {selectedServiceLines.length > 0 && (
              <div className={styles.receiptSection}>
                <div className={styles.receiptSectionTitle}>{t("operatorPage.workshop.receipt.servicesSection")}</div>
                <div className={styles.receiptProductsList}>
                  {selectedServiceLines.map((line) => {
                      const serviceId = Number(line.serviceId || 0);
                      const assignedEmployee = assignedEmployeeByServiceId.get(serviceId);
                      const employeeLabel = assignedEmployee?.fullName || "-";

                      return (
                        <div key={line.serviceId} className={styles.receiptProductRow}>
                          <div className={styles.receiptProductCode}>{line.serviceName || `#${line.serviceId}`}</div>
                          <div className={styles.receiptProductMeta}>
                            <span>
                              {t("operatorPage.workshop.receipt.assignedEmployee")}: {employeeLabel}
                            </span>
                            <strong>{getServiceLinePrice(line).toLocaleString()} AMD</strong>
                          </div>
                        </div>
                      );
                  })}
                </div>
              </div>
            )}

            {productLines.length > 0 && (
              <div className={styles.receiptSection}>
                <div className={styles.receiptSectionTitle}>{t("operatorPage.workshop.receipt.productsSection")}</div>
                <div className={styles.receiptProductsList}>
                  {productLines.map((line) => (
                    <div key={line.productId} className={styles.receiptProductRow}>
                      <div className={styles.receiptProductCode}>{line.code}</div>
                      <div className={styles.receiptProductMeta}>
                        <span>{t("operatorPage.workshop.receipt.productSku")}: {line.sku || "-"}</span>
                        <span>{t("operatorPage.workshop.fields.quantity")}: {line.quantity}</span>
                        <span>{line.unitPrice.toLocaleString()} AMD</span>
                        <strong>{(line.quantity * line.unitPrice).toLocaleString()} AMD</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.receiptSection}>
              <div className={styles.receiptSectionTitle}>{t("operatorPage.workshop.receipt.summarySection")}</div>
              <div className={styles.receiptRow}>
                <span>{t("operatorPage.workshop.receipt.serviceTotal")}</span>
                <strong>{servicesPrice.toLocaleString()} AMD</strong>
              </div>
              <div className={styles.receiptRow}>
                <span>{t("operatorPage.workshop.receipt.productsTotal")}</span>
                <strong>{productsPrice.toLocaleString()} AMD</strong>
              </div>
              <div className={`${styles.receiptRow} ${styles.receiptTotal}`}>
                <span>{t("operatorPage.workshop.totalAmount")}</span>
                <strong>{totalPrice.toLocaleString()} AMD</strong>
              </div>
            </div>

            <div className={styles.receiptSection}>
              <div className={styles.receiptSectionTitle}>{t("operatorPage.workshop.commentLabel")}</div>
              <div className={styles.receiptComment}>{orderComment || "-"}</div>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={isOrderSuccessOpen}
        onOpenChange={setIsOrderSuccessOpen}
        title={t("operatorPage.workshop.success.orderCreated")}
        confirmText={t("operatorPage.success.continue")}
        cancelText={t("common.close")}
        confirmVariant="primary"
        confirmClassName={styles.orderSuccessButton}
        cancelClassName={styles.orderSuccessCloseButton}
        confirmIcon={<ClipboardCheck size={17} aria-hidden="true" />}
        onConfirm={() => setIsOrderSuccessOpen(false)}
        onCancel={() => setIsOrderSuccessOpen(false)}
        className={styles.orderSuccessModal}
      >
        <div className={styles.orderSuccessContent}>
          <div className={styles.orderSuccessIcon} aria-hidden="true">
            <CheckCircle2 size={40} strokeWidth={1.8} />
          </div>
          <div className={styles.orderSuccessDetail}>
            <span>{t("operatorPage.workshop.receipt.estimateNumber")}</span>
            <strong>{createdEstimate?.estimateNumber}</strong>
          </div>
          <div className={`${styles.orderSuccessDetail} ${styles.orderSuccessTotal}`}>
            <span>{t("operatorPage.workshop.totalAmount")}</span>
            <strong>{totalPrice.toLocaleString()} AMD</strong>
          </div>
        </div>
      </ConfirmationModal>
    </div>
  );
};
