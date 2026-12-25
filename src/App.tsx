import { Provider } from "react-redux";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Protection Wrapper
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { EffectivePermissionsProvider } from "@/permissions/EffectivePermissionsProvider";
import { RequirePermission } from "@/permissions/RequirePermission";
import { RequireAdminPermission } from "@/permissions/RequireAdminPermission";
import { useEffectivePermissions } from "@/permissions/effectivePermissionsContext";
import { getAdminLandingPath } from "@/permissions/adminLanding";
import { adminPermissionsService } from "@/services/adminPermissions";
import type { PageOtpConfigurationItem } from "@/types/adminPermissions";
import {
  LOCATION_DATA_PERMISSION_KEYS,
  LOCATION_PERMISSION_KEYS,
  WAREHOUSE_PAGE_PERMISSION_KEYS,
} from "@/constants/locationPermissions";
import { OPERATIONS_PERMISSION_KEYS } from "@/constants/operationsPermissions";

// Hooks
import { useDefaultLanguage } from "@/hooks/useDefaultLanguage";
import { useIsMobile } from "@/hooks/isMobile";

// Pages
import { Home } from "@/pages/Home/index";
import { Settings, SettingsHome } from "@/pages/Settings/index";
import { Warehouses } from "@/pages/Warehouses/index";
import { Shops } from "@/pages/Shops/index";
import { Login } from "@/pages/Login/index";
import { UserManagement } from "@/pages/Users";
import { AdminPermissions } from "@/pages/AdminPermissions";
import { Customers } from "@/pages/Customers";
import { OperatorPage } from "@/pages/Operator";
import { ShopOperatorPage } from "@/pages/ShopOperator";
import { ProgrammerPortal } from "@/pages/Programmer/ProgrammerPortal";
import { ProgrammerFinancialReport } from "@/pages/Programmer/ProgrammerFinancialReport";
import { Reports, ReportsHome } from "@/pages/Reports";
import { FinanceReports, FinanceReportsHome } from "@/pages/FinanceReports";
import { Products } from "@/pages/Products";
import { ServiceTemplatePage } from "@/pages/ServiceTemplatePage";
import {
  ReferralCommissionDetails,
  ReferralCommissions,
  ReferralPersonCommissionRuleForm,
  ReferralPersonDetails,
  ReferralPersonForm,
  ReferralPersons,
  ReferralWorkspace,
} from "@/pages/ReferralPersons";

// Repayment Rules pages
import {
  RepaymentRules,
  CreateRepaymentRule,
  RepaymentRuleDetails,
  CreateRepaymentRuleVersion,
  RepaymentRuleVersionDetails,
} from "@/pages/RepaymentRules";
import {
  AgentAdvanceDetails,
  AgentAdvancesList,
  AgentContractDetails,
  AgentContractsList,
  CreateAgentContract,
} from "@/pages/AgentContracts";
import {
  CreatePowderDelivery,
  PowderDeliveryDetails,
  PowderDeliveryHistory,
  PowderDeliveriesList,
} from "@/pages/PowderDeliveries";

// Settings components
import { ProjectLanguages } from "@/components/settings/ProjectLanguages";
import { PageControl } from "@/components/settings/PageControl";
import { Translation } from "@/components/settings/Translation";
import { WarehouseSettings } from "@/components/settings/WarehouseSettings";
import { ShopsSettings } from "@/components/settings/ShopsSettings";
import { ProductSettings } from "@/components/settings/ProductSettings";
import { VehicleManagement } from "@/components/settings/VehicleManagement";
import { MetalRates } from "@/components/settings/MetalRates";
import { CatalystBuckets } from "@/components/settings/CatalystBuckets";
import { CustomerTypes } from "@/components/settings/CustomerTypes";
import { ExchangeRates } from "@/components/settings/ExchangeRates";
import { CashRegisters } from "@/components/settings/CashRegisters";
import { OfferIncreaseOptions } from "@/components/settings/OfferOptions";
import { SalePercentages } from "@/components/settings/SalePercentages";
import { IronShopSettings } from "@/components/settings/IronShop";
import { ServiceTasks } from "@/components/settings/ServiceTasks";
import { Tags } from "@/components/settings/Tags";
import { ProgrammingPricingAdmin } from "@/components/settings/ProgrammingPricingAdmin";
import { Hikvision } from "@/components/settings/Hikvision/Hikvision";
import { Kitco } from "@/components/settings/Kitco/Kitco";
import { RateAm } from "@/components/settings/RateAm/RateAm";
import { AzureEmail } from "@/components/settings/AzureEmail/AzureEmail";

// Reports components
import { ZReports } from "@/components/reports/ZReports";
import { BatchReports } from "@/components/reports/BatchReports";
import { OpenSessions } from "@/components/reports/OpenSessions";
import { PowderBatches } from "@/components/reports/PowderBatches";
import { CashboxSessionsReports } from "@/components/reports/CashboxSessionsReports";
import { IronProductsReport } from "@/components/reports/IronProductsReport";
import { IronSaleReport } from "@/components/reports/IronSaleReport";
import { IronPurchasesReport } from "@/components/reports/IronPurchasesReport";
import { WorkshopOrdersReport } from "@/components/reports/WorkshopOrdersReport";
import { ServiceTasksReport } from "@/components/reports/ServiceTasksReport";
import { SpecialLotsReport } from "@/components/reports/SpecialLotsReport";
import { AgentProfitabilityReport } from "@/components/reports/AgentProfitabilityReport";

// Finance Reports components
import { ProfitSummary } from "@/components/financeReports/ProfitSummary";
import { WarehouseProfitSummary } from "@/components/financeReports/WarehouseProfitSummary";
import { ProfitDetailed } from "@/components/financeReports/ProfitDetailed";
import { SaleProfitLookup } from "@/components/financeReports/SaleProfitLookup";
import { WarehouseInventoryStatus } from "@/components/financeReports/WarehouseInventoryStatus";
import { ShopInventoryStatus } from "@/components/financeReports/ShopInventoryStatus";
import { ShopReports } from "@/components/financeReports/ShopReports";
import { ServiceReports } from "@/components/financeReports/ServiceReports";
import { WarehouseReports } from "@/components/financeReports/WarehouseReports";
import { SalesReports } from "@/components/financeReports/SalesReports";
import { DashboardReports } from "@/components/financeReports/DashboardReports";
import { OtherExpensesReports } from "@/components/financeReports/OtherExpensesReports";
import { CashFundsReport } from "@/components/financeReports/CashFundsReport";

// Warehouses components
import { TotalBatches } from "@/components/warehouses/TotalBatches";
import { BatchesToSale } from "@/components/warehouses/BatchesToSale";
import { SoldBatches } from "@/components/warehouses/SoldBatches";
import { ProfitReport } from "@/components/warehouses/ProfitReport";
import { AddProduct } from "@/components/warehouses/AddProduct";
import { WarehouseProducts } from "@/components/warehouses/WarehouseProducts";
import { TransferToShop } from "@/components/warehouses/TransferToShop";
import { PowderPackages } from "@/pages/PowderPackages";

// Products components
import { GeneralProducts } from "@/components/products/General";

// Stores
import { store } from "@/store/store";
import { useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forceLogout } from "@/store/slices/authSlice";
import { useNavigate } from "react-router-dom";

// Styles
import "@/index.css";
import { OtpGateProvider } from "./components/otpGateProvider/OtpGateProvider";
import { CatalystPricings } from "./components/settings/CatalystPricing";
import { AdjustedSales } from "./components/warehouses/AdjustedSales/AdjustedSales";
import { WarehouseReceiving } from "./components/warehouses/WarehouseReceiving";
import { NewCalculator } from "./pages/Calculator";
import { SetPassword } from "./pages/SetPassword/SetPassword";
import { AgentPortalEntry } from "./pages/AgentPortal/AgentPortalEntry";
import { CashierAgentOrderRequests } from "./pages/AgentPortal/CashierAgentOrderRequests";
import { IronCatalystPowderFlow } from "./pages/IronCatalystPowderFlow";
import { CarCatalystPage } from "./pages/CarCatalyst/CarCatalyst";
import { CarCatalystDetails } from "./pages/CarCatalyst/CarCatalystDetails";
import { VehicleAdminPage } from "./pages/VehicleAdmin";
import { CatalyticConverters } from "./pages/CatalyticConverters";
import { CatalyticConverterDetails } from "./pages/CatalyticConverters/CatalyticConverterDetails";
import { CatalyticSuppliers } from "./pages/CatalyticSuppliers";
import { Agents, CreateAgent, EditAgent, AgentDetails, AgentFinancialSummary, ClassifyAgent, AgentTypes, CreateEditAgentType, ClassificationRules, CreateEditClassificationRule, AgentWorkspace, AgentProductCreditPage, AgentProductCreditContractDetails, ProgrammerAgentAssignments } from "./pages/Agents";
import {
  CapitalSourceDetails,
  CapitalSourcesList,
  CreateCapitalSource,
  EditCapitalSource,
} from "./pages/CapitalSources";
import { RepaymentDetails, RepaymentManagement } from "./pages/Repayments";
import { CallingProvider } from "@/components/calling/CallingProvider";

const PermissionAwareProgrammingPricingAdmin = () => {
  const { hasPermission } = useEffectivePermissions();
  return (
    <ProgrammingPricingAdmin
      canUpdate={hasPermission(LOCATION_DATA_PERMISSION_KEYS.workshopProgrammerUpdate)}
    />
  );
};

const AdminLandingRedirect = () => {
  const { t } = useTranslation();
  const { status, permissionKeys } = useEffectivePermissions();
  const { isMobile } = useIsMobile();
  const role = useAppSelector((state) => state.auth.user?.role?.toLowerCase());
  const token = useAppSelector((state) => state.auth.token);
  const isAdmin = role === "admin";
  const [otpCatalog, setOtpCatalog] = useState<PageOtpConfigurationItem[] | null>(null);
  const [otpCatalogError, setOtpCatalogError] = useState(false);

  useEffect(() => {
    if (status !== "ready") return;
    if (!isAdmin) {
      setOtpCatalog([]);
      return;
    }

    let cancelled = false;
    setOtpCatalog(null);
    setOtpCatalogError(false);
    void adminPermissionsService.getPageOtpCatalog()
      .then((items) => { if (!cancelled) setOtpCatalog(items); })
      .catch(() => { if (!cancelled) setOtpCatalogError(true); });
    return () => { cancelled = true; };
  }, [status, isAdmin, token]);

  if (status !== "ready") {
    return <RequirePermission permissionKey="analytics.finance-reports.dashboard.view" />;
  }
  if (isAdmin && otpCatalogError) {
    return (
      <div role="alert">
        {t("pageOtp.catalogLoadError", {
          defaultValue: "Unable to load page OTP settings. Please reload and try again.",
        })}
      </div>
    );
  }
  if (isAdmin && otpCatalog === null) {
    return <div role="status">{t("common.loading")}</div>;
  }

  const otpProtectedPermissionKeys = new Set(
    otpCatalog?.filter((item) => item.enabled).map((item) => item.permissionKey) ?? [],
  );
  const landingPath = getAdminLandingPath(permissionKeys, isMobile, otpProtectedPermissionKeys);
  return landingPath ? (
    <Navigate to={landingPath} replace />
  ) : (
    <RequirePermission permissionKey="analytics.finance-reports.dashboard.view" />
  );
};

const toastOptions = {
  position: "top-right",
  autoClose: 3000,
  hideProgressBar: true,
  closeOnClick: true,
  pauseOnFocusLoss: true,
  draggable: true,
  pauseOnHover: true,
  theme: "dark",
  toastClassName: "success-toast",
  icon: ({ type }: { type?: string }) =>
    type === "success" ? (
      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 28, height: 28, borderRadius: 999, background: "rgba(42, 168, 72, 0.18)", color: "#7ae39a", fontSize: 18, fontWeight: 700 }}>✓</span>
    ) : (
      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 28, height: 28, borderRadius: 999, background: "rgba(255,255,255,0.08)", color: "#fff", fontSize: 18 }}>•</span>
    ),
} as const;

/**
 * Component to initialize default language on app load
 */
const LanguageInitializer = () => {
  useDefaultLanguage();
  return null;
};

export const App = () => {
  const AuthEventListener = () => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
      const handler = (event: Event) => {
        const reason = (event as CustomEvent<{ reason?: string }>).detail?.reason;
        toast.error(
          t(
            reason === "deactivated"
              ? "auth.sessionExpired.deactivated"
              : "auth.sessionExpired.unauthorized",
          ),
          { toastId: "auth-session-expired" },
        );
        dispatch(forceLogout());
        event.preventDefault();
        if (window.location.pathname !== "/login") {
          navigate("/login", { replace: true });
        }
      };

      window.addEventListener("auth:logout", handler);
      return () => window.removeEventListener("auth:logout", handler);
    }, [dispatch, navigate, t]);

    return null;
  };

  return (
    <Provider store={store}>
      <BrowserRouter>
        <OtpGateProvider>
          <LanguageInitializer />
          <AuthEventListener />
          <EffectivePermissionsProvider>
          <CallingProvider>
          <Routes>
            {/* PUBLIC ROUTE */}
            <Route path="/login" element={<Login />} />

            <Route path="/set-password" element={<SetPassword />} />

            <Route
              element={<ProtectedRoute allowedRoles={["Agent"]} />}
            >
              <Route path="/agent-portal/ecu/*" element={<AgentPortalEntry />} />
              <Route path="/agent-portal/*" element={<AgentPortalEntry />} />
            </Route>

            {/* OPERATOR / CASHIER SPECIFIC ROUTES */}
            <Route
              element={
                <ProtectedRoute allowedRoles={["Operator", "Cashier", "Programmer"]} />
              }
            >
              <Route path="/operator" element={<OperatorPage />} />
              <Route path="/shop-operator" element={<ShopOperatorPage />} />
              <Route
                path="/shop-operator/agent-order-requests"
                element={
                  <ProtectedRoute allowedRoles={["Cashier"]} />
                }
              >
                <Route index element={<CashierAgentOrderRequests />} />
              </Route>
              <Route path="/programmer/*" element={<ProgrammerPortal />} />
            </Route>

            {/* ADMIN & SUPERADMIN SPECIFIC ROUTES */}
            <Route
              element={
                <ProtectedRoute allowedRoles={["Admin", "SuperAdmin"]} />
              }
            >
              <Route path="/" element={<Home />}>
                <Route index element={<AdminLandingRedirect />} />

                <Route
                  path="settings"
                  element={
                    <RequirePermission permissionKey="management.view">
                      <Settings />
                    </RequirePermission>
                  }
                >
                  <Route
                    index
                    element={
                      <RequirePermission permissionKey="settings.view">
                        <SettingsHome />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="project-languages"
                    element={
                      <RequirePermission permissionKey="settings.project-languages.view">
                        <ProjectLanguages />
                      </RequirePermission>
                    }
                  />
                  <Route element={<ProtectedRoute allowedRoles={["SuperAdmin"]} />}>
                    <Route
                      path="page-control"
                      element={
                        <RequirePermission permissionKey="settings.page-control.view">
                          <PageControl />
                        </RequirePermission>
                      }
                    />
                  </Route>
                  <Route
                    path="translation"
                    element={
                      <RequirePermission permissionKey="settings.translation.view">
                        <Translation />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="warehouse"
                    element={
                      <RequirePermission permissionKey="settings.warehouse.view">
                        <WarehouseSettings />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="shops"
                    element={
                      <RequirePermission permissionKey="settings.shops.view">
                        <ShopsSettings />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="product-settings"
                    element={
                      <RequirePermission permissionKey="settings.product-settings.view">
                        <ProductSettings />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="vehicle-management"
                    element={
                      <RequirePermission permissionKey="settings.vehicle-management.view">
                        <VehicleManagement />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="metal-rates"
                    element={
                      <RequirePermission permissionKey="settings.metal-rates.view">
                        <MetalRates />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="catalyst-buckets"
                    element={
                      <RequirePermission permissionKey="settings.catalyst-buckets.view">
                        <CatalystBuckets />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="catalyst-pricing"
                    element={
                      <RequirePermission permissionKey="settings.catalyst-pricing.view">
                        <CatalystPricings />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="car-catalyst"
                    element={
                      <RequirePermission permissionKey="settings.car-catalyst.view">
                        <CarCatalystPage />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="car-catalyst/details"
                    element={
                      <RequirePermission permissionKey="settings.car-catalyst.view">
                        <CarCatalystDetails />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="exchange-rates"
                    element={
                      <RequirePermission permissionKey="settings.exchange-rates.view">
                        <ExchangeRates />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="customer-types"
                    element={
                      <RequirePermission permissionKey="settings.customer-types.view">
                        <CustomerTypes />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="cash-registers"
                    element={
                      <RequirePermission permissionKey="settings.cash-registers.view">
                        <CashRegisters />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="tags"
                    element={
                      <RequirePermission permissionKey="settings.tags.view">
                        <Tags />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="offer-increase-options"
                    element={
                      <RequirePermission permissionKey="settings.offer-increase-options.view">
                        <OfferIncreaseOptions />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="sale-percentages"
                    element={
                      <RequirePermission permissionKey="settings.sale-percentages.view">
                        <SalePercentages />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="programming-pricing"
                    element={
                      <RequirePermission permissionKey="settings.programming-pricing.view">
                        <PermissionAwareProgrammingPricingAdmin />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="iron-management"
                    element={
                      <RequirePermission permissionKey="settings.iron-management.view">
                        <IronShopSettings />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="hikvision"
                    element={
                      <RequirePermission permissionKey="settings.hikvision.view">
                        <Hikvision />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="kitco"
                    element={
                      <RequirePermission permissionKey="settings.kitco.view">
                        <Kitco />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="rate-am"
                    element={
                      <RequirePermission permissionKey="settings.rate-am.view">
                        <RateAm />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="azure-email"
                    element={
                      <RequirePermission permissionKey="settings.azure-email.view">
                        <AzureEmail />
                      </RequirePermission>
                    }
                  />
                  <Route
                    path="iron-catalyst-powder-flow"
                    element={
                      <RequirePermission permissionKey="settings.iron-catalyst-powder-flow.view">
                        <IronCatalystPowderFlow />
                      </RequirePermission>
                    }
                  />
                </Route>

                  <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.parent} />}>
                    <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.vehicleAdmin} />}>
                      <Route path="admin/vehicle-dictionaries" element={<VehicleAdminPage />} />
                      <Route path="admin/vehicle-dictionaries/:dictionary" element={<VehicleAdminPage />} />
                      <Route path="admin/vehicle-definitions" element={<VehicleAdminPage />} />
                    </Route>
                    <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.serviceTasks} />}>
                      <Route path="service-tasks" element={<ServiceTasks />} />
                    </Route>
                    <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.carCatalyst} />}>
                      <Route path="car-catalyst" element={<CarCatalystPage />} />
                      <Route path="car-catalyst/details" element={<CarCatalystDetails />} />
                    </Route>
                    <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.catalyticConverters} />}>
                      <Route path="catalytic-converters" element={<CatalyticConverters />} />
                      <Route path="catalytic-converters/:id" element={<CatalyticConverterDetails />} />
                    </Route>
                  </Route>

                <Route element={<RequirePermission permissionKey="analytics.view" />}>
                  <Route element={<RequirePermission permissionKey="analytics.reports.view" />}>
                    <Route path="reports" element={<Reports />}>
                      <Route index element={<ReportsHome />} />
                      <Route path="z-reports" element={<ZReports />} />
                      <Route path="batch-reports" element={<BatchReports />} />
                      <Route path="open-sessions" element={<OpenSessions />} />
                      <Route path="powder-batches" element={<PowderBatches />} />
                      <Route
                        path="cashbox-sessions-reports"
                        element={<CashboxSessionsReports />}
                      />
                      <Route
                        path="iron-products-reports"
                        element={<IronProductsReport />}
                      />
                      <Route path="iron-sale" element={<IronSaleReport />} />
                      <Route path="iron-purchases" element={<IronPurchasesReport />} />
                      <Route path="workshop-orders" element={<WorkshopOrdersReport />} />
                      <Route path="service-task-reports" element={<ServiceTasksReport />} />
                      <Route path="special-lots" element={<SpecialLotsReport />} />
                      <Route path="programmer-orders" element={<ProgrammerFinancialReport />} />
                    </Route>
                  </Route>
                </Route>

                <Route element={<RequirePermission permissionKey="analytics.view" />}>
                  <Route path="finance-reports">
                    <Route element={<RequirePermission permissionKey="analytics.finance-reports.view" />}>
                      <Route index element={<FinanceReportsHome />} />
                      <Route element={<FinanceReports />}>
                        <Route path="shop-reports" element={<ShopReports />} />
                        <Route path="service-reports" element={<ServiceReports />} />
                        <Route path="warehouse-reports" element={<WarehouseReports />} />
                        <Route path="sales-reports" element={<SalesReports />} />
                        <Route path="profit-summary" element={<ProfitSummary />} />
                        <Route path="warehouse-profit" element={<WarehouseProfitSummary />} />
                        <Route path="profit-detailed" element={<ProfitDetailed />} />
                        <Route path="sale-profit" element={<SaleProfitLookup />} />
                        <Route
                          path="warehouse-inventory"
                          element={<WarehouseInventoryStatus />}
                        />
                        <Route path="shop-inventory" element={<ShopInventoryStatus />} />
                        <Route path="other-expenses" element={<OtherExpensesReports />} />
                        <Route element={<ProtectedRoute allowedRoles={["SuperAdmin"]} />}>
                          <Route path="cash-funds" element={<CashFundsReport />} />
                        </Route>
                      </Route>
                    </Route>
                    <Route element={<RequirePermission permissionKey="analytics.finance-reports.dashboard.view" />}>
                      <Route path="dashboard" element={<DashboardReports />} />
                    </Route>
                  </Route>
                </Route>

                <Route
                  path="warehouses"
                  element={
                    <RequirePermission permissionKey={LOCATION_PERMISSION_KEYS.parent}>
                      <RequirePermission permissionKey={LOCATION_PERMISSION_KEYS.warehouses}>
                        <Warehouses />
                      </RequirePermission>
                    </RequirePermission>
                  }
                >
                  <Route
                    index
                    element={<Navigate to="total-batches" replace />}
                  />
                  <Route
                    path="receiving"
                    element={<Navigate to="/warehouses/add-product" replace />}
                  />
                  <Route
                    path="expense-types"
                    element={<Navigate to="/warehouses/add-product?tab=expenses" replace />}
                  />
                  <Route
                    path="total-batches"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.totalBatches}><TotalBatches /></RequirePermission>}
                  />
                  <Route
                    path="powder-packages"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.powderPackages}><PowderPackages /></RequirePermission>}
                  />
                  <Route
                    path="batches-to-sale"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.batchesToSale}><BatchesToSale /></RequirePermission>}
                  />
                  <Route
                    path="sold-batches"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.soldBatches}><SoldBatches /></RequirePermission>}
                  />
                  <Route
                    path="adjusted-sales"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.adjustedSales}><AdjustedSales /></RequirePermission>}
                  />
                  <Route
                    path="profit"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.profit}><ProfitReport /></RequirePermission>}
                  />
                  <Route
                    path="add-product"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.receiving}><AddProduct /></RequirePermission>}
                  />
                  <Route
                    path="products"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.products}><WarehouseProducts /></RequirePermission>}
                  />
                  <Route
                    path="transfer-to-shop"
                    element={<RequirePermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.transferToShop}><TransferToShop /></RequirePermission>}
                  />
                </Route>

                <Route element={<RequirePermission permissionKey="management.view" />}>
                  <Route element={<RequirePermission permissionKey="products.catalog.view" />}>
                    <Route path="products" element={<Products />}>
                      <Route
                        index
                        element={<Navigate to="products-list" replace />}
                      />
                      <Route path="products-list" element={<GeneralProducts />} />
                    </Route>
                  </Route>
                </Route>

                <Route
                  path="users"
                  element={
                    <RequirePermission permissionKey="management.view">
                      <UserManagement />
                    </RequirePermission>
                  }
                />
                <Route element={<ProtectedRoute allowedRoles={["SuperAdmin"]} />}>
                  <Route
                    path="admin/permissions"
                    element={<AdminPermissions />}
                  />
                </Route>
                <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.parent} />}>
                  <Route
                    path="agents"
                    element={
                      <RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.agents}>
                        <AgentWorkspace />
                      </RequirePermission>
                    }
                  >
                  <Route index element={<Agents />} />
                  <Route path="new" element={<CreateAgent />} />
                  <Route path="programmer-agents" element={<ProgrammerAgentAssignments />} />
                  <Route path="profitability" element={<AgentProfitabilityReport />} />
                  <Route path=":id" element={<AgentDetails />} />
                  <Route path=":id/financial-summary" element={<AgentFinancialSummary />} />
                  <Route path=":id/profitability" element={<AgentProfitabilityReport />} />
                  <Route path=":id/edit" element={<EditAgent />} />
                  <Route path=":id/classify" element={<ClassifyAgent />} />
                  <Route path=":id/powder-deliveries" element={<PowderDeliveryHistory kind="agent" />} />
                  <Route path="types" element={<AgentTypes />} />
                  <Route path="types/new" element={<CreateEditAgentType />} />
                  <Route path="types/:id" element={<CreateEditAgentType />} />
                  <Route path="classification-rules" element={<ClassificationRules />} />
                  <Route path="classification-rules/new" element={<CreateEditClassificationRule />} />
                  <Route path="classification-rules/:id" element={<CreateEditClassificationRule />} />
                  <Route path="contracts" element={<AgentContractsList />} />
                  <Route path="contracts/create/cash-powder" element={<CreateAgentContract />} />
                  <Route path="contracts/create/product-credit" element={<CreateAgentContract productCreditMode />} />
                  <Route path="rules" element={<RepaymentRules />} />
                  <Route path="rules/create" element={<CreateRepaymentRule />} />
                  <Route path="rules/:id/versions/create" element={<CreateRepaymentRuleVersion />} />
                  <Route path="rules/versions/:versionId" element={<RepaymentRuleVersionDetails />} />
                  <Route path="rules/:id" element={<RepaymentRuleDetails />} />
                  <Route path="cash-powder/contracts" element={<AgentContractsList />} />
                  <Route path="cash-powder/contracts/create" element={<CreateAgentContract />} />
                  <Route path="cash-powder/contracts/:id/edit" element={<CreateAgentContract />} />
                  <Route path="cash-powder/contracts/:id/powder-deliveries" element={<PowderDeliveryHistory kind="contract" />} />
                  <Route path="cash-powder/contracts/:id" element={<AgentContractDetails />} />
                  <Route path="cash-powder/advances" element={<AgentAdvancesList />} />
                  <Route path="cash-powder/advances/:id" element={<AgentAdvanceDetails />} />
                  <Route path="cash-powder/deliveries" element={<PowderDeliveriesList />} />
                  <Route path="cash-powder/deliveries/create" element={<CreatePowderDelivery />} />
                  <Route path="cash-powder/deliveries/:id" element={<PowderDeliveryDetails />} />
                  <Route path="cash-powder/repayments" element={<RepaymentManagement />} />
                  <Route path="cash-powder/repayments/:id" element={<RepaymentDetails />} />
                  <Route path="cash-powder/rules" element={<RepaymentRules type="Dust" />} />
                  <Route path="cash-powder/rules/create" element={<CreateRepaymentRule type="Dust" />} />
                  <Route path="cash-powder/rules/:id" element={<RepaymentRuleDetails />} />
                  <Route path="cash-powder/rules/:id/versions/create" element={<CreateRepaymentRuleVersion />} />
                  <Route path="cash-powder/rules/versions/:versionId" element={<RepaymentRuleVersionDetails />} />
                  <Route path="product-credit/rules" element={<RepaymentRules type="ProductCredit" />} />
                  <Route path="product-credit/rules/create" element={<CreateRepaymentRule type="ProductCredit" />} />
                  <Route path="product-credit/rules/:id" element={<RepaymentRuleDetails />} />
                  <Route path="product-credit/rules/:id/versions/create" element={<CreateRepaymentRuleVersion />} />
                  <Route path="product-credit/rules/versions/:versionId" element={<RepaymentRuleVersionDetails />} />
                  <Route path="product-credit/contracts" element={<AgentProductCreditPage view="contracts" />} />
                  <Route path="product-credit/contracts/create" element={<CreateAgentContract productCreditMode />} />
                  <Route path="product-credit/contracts/:id/edit" element={<CreateAgentContract productCreditMode />} />
                  <Route path="product-credit/contracts/:id" element={<AgentProductCreditContractDetails />} />
                  <Route path="product-credit/advances" element={<AgentProductCreditPage view="advances" />} />
                  <Route path="product-credit/sales" element={<AgentProductCreditPage view="sales" />} />
                  <Route path="product-credit/debt" element={<AgentProductCreditPage view="debt" />} />
                  <Route path="product-credit/payments" element={<AgentProductCreditPage view="payments" />} />
                </Route>
                  <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.agents} />}>
                    <Route path="agent-types" element={<Navigate to="/agents/types" replace />} />
                <Route path="agent-types/new" element={<CreateEditAgentType />} />
                <Route path="agent-types/:id" element={<CreateEditAgentType />} />
                <Route path="agent-classification-rules" element={<Navigate to="/agents/classification-rules" replace />} />
                <Route path="agent-classification-rules/new" element={<CreateEditClassificationRule />} />
                <Route path="agent-classification-rules/:id" element={<CreateEditClassificationRule />} />
                
                {/* Repayment Rules under Agents business logic */}
                <Route path="agents/repayment-rules" element={<Navigate to="/agents/rules" replace />} />
                <Route path="agents/repayment-rules/create" element={<Navigate to="/agents/rules/create" replace />} />
                <Route path="agents/repayment-rules/:id/versions/create" element={<CreateRepaymentRuleVersion />} />
                <Route path="agents/repayment-rules/versions/:versionId" element={<RepaymentRuleVersionDetails />} />
                <Route path="agents/repayment-rules/:id" element={<RepaymentRuleDetails />} />
                <Route path="agent-contracts" element={<Navigate to="/agents/contracts" replace />} />
                <Route path="agent-contracts/create" element={<Navigate to="/agents/contracts/create/cash-powder" replace />} />
                <Route path="agent-contracts/:id/edit" element={<CreateAgentContract />} />
                <Route path="agent-contracts/:id" element={<AgentContractDetails />} />
                <Route path="agent-contracts/:id/powder-deliveries" element={<PowderDeliveryHistory kind="contract" />} />
                <Route path="repayments" element={<Navigate to="/agents/cash-powder/repayments" replace />} />
                <Route path="repayments/:id" element={<RepaymentDetails />} />
                <Route path="agent-advances" element={<Navigate to="/agents/cash-powder/advances" replace />} />
                <Route path="agent-advances/:id" element={<AgentAdvanceDetails />} />
                <Route path="powder-deliveries" element={<Navigate to="/agents/cash-powder/deliveries" replace />} />
                <Route path="powder-deliveries/create" element={<CreatePowderDelivery />} />
                <Route path="powder-deliveries/:id" element={<PowderDeliveryDetails />} />
                  </Route>
                </Route>
                <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.parent} />}>
                  <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.carCatalyst} />}>
                    <Route
                      path="carCatalyst"
                      element={<Navigate to="/car-catalyst" replace />}
                    />
                  </Route>
                </Route>
                <Route element={<RequirePermission permissionKey="management.view" />}>
                  <Route element={<RequirePermission permissionKey="customers.view" />}>
                    <Route path="customers" element={<Customers />} />
                  </Route>
                </Route>
                <Route element={<RequirePermission permissionKey="analytics.view" />}>
                  <Route element={<RequirePermission permissionKey="analytics.capital-sources.view" />}>
                    <Route path="capital-sources" element={<CapitalSourcesList />} />
                    <Route path="capital-sources/create" element={<CreateCapitalSource />} />
                    <Route path="capital-sources/:id" element={<CapitalSourceDetails />} />
                    <Route path="capital-sources/:id/edit" element={<EditCapitalSource />} />
                  </Route>
                </Route>
                <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.parent} />}>
                  <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.referrals} />}>
                    <Route element={<ReferralWorkspace />}>
                      <Route path="referral-persons" element={<ReferralPersons />} />
                      <Route path="referral-persons/create" element={<ReferralPersonForm />} />
                      <Route path="referral-persons/:id" element={<ReferralPersonDetails />} />
                      <Route path="referral-persons/:id/edit" element={<ReferralPersonForm />} />
                      <Route path="referral-persons/:personId/commission-rules/new" element={<ReferralPersonCommissionRuleForm />} />
                      <Route path="commissions" element={<ReferralCommissions />} />
                      <Route path="commissions/:id" element={<ReferralCommissionDetails />} />
                    </Route>
                  </Route>
                  <Route element={<RequirePermission permissionKey={OPERATIONS_PERMISSION_KEYS.catalyticSuppliers} />}>
                    <Route path="catalytic-suppliers" element={<CatalyticSuppliers />} />
                  </Route>
                </Route>
                <Route element={<RequirePermission permissionKey="calculator.view" />}>
                  <Route path="calculator" element={<NewCalculator />} />
                </Route>
                <Route
                  path="service-templates"
                  element={
                    <RequirePermission permissionKey={LOCATION_PERMISSION_KEYS.parent}>
                      <RequirePermission permissionKey={LOCATION_PERMISSION_KEYS.workshop}>
                        <ServiceTemplatePage />
                      </RequirePermission>
                    </RequirePermission>
                  }
                />
              </Route>
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={["Admin", "SuperAdmin", "Warehouse"]}
                />
              }
            >
              <Route element={<Home />}>
                <Route
                  path="/warehouse-receiving"
                  element={
                    <RequireAdminPermission permissionKey={LOCATION_PERMISSION_KEYS.parent}>
                      <RequireAdminPermission permissionKey={WAREHOUSE_PAGE_PERMISSION_KEYS.receiving}>
                        <WarehouseReceiving />
                      </RequireAdminPermission>
                    </RequireAdminPermission>
                  }
                />
                <Route
                  path="/shops"
                  element={
                    <RequireAdminPermission permissionKey={LOCATION_PERMISSION_KEYS.parent}>
                      <RequireAdminPermission permissionKey={LOCATION_PERMISSION_KEYS.shops}>
                        <Shops />
                      </RequireAdminPermission>
                    </RequireAdminPermission>
                  }
                />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </CallingProvider>
          </EffectivePermissionsProvider>
          <ToastContainer {...toastOptions} />
        </OtpGateProvider>
      </BrowserRouter>
    </Provider>
  );
};
