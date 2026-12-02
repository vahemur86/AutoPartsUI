import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";

// icons
import {
  Globe,
  Languages,
  Warehouse,
  ShoppingBag,
  Settings2 as SettingsIcon,
  Users,
  Currency,
  CreditCard,
  Percent,
  Tag,
  Wrench,
  Layout,
  DollarSign,
  Coins,
  Building2,
  Boxes,
  WalletCards,
  ArrowRight,
  Camera,
  Gem,
  Activity,
  Mail,
} from "lucide-react";

// components
import { ModuleLayout, type NavItem } from "@/components/common";
import { useEffectivePermissions } from "@/permissions/effectivePermissionsContext";
import { RequirePermission } from "@/permissions/RequirePermission";
import {
  hasAnySettingsPermission,
  SETTINGS_PERMISSION_KEYS,
} from "@/constants/settingsPermissions";
import { SectionHeader } from "@/components/common";
import styles from "./Settings.module.css";

interface SettingsSection {
  key: string;
  title: string;
  description: string;
  icon: typeof SettingsIcon;
  items: NavItem[];
}

const useSettingsNavigation = () => {
  const { t } = useTranslation();
  const { hasPermission } = useEffectivePermissions();
  const groups = {
    system: t("settings.groups.system"),
    organization: t("settings.groups.organization"),
    productsAndCatalysts: t("settings.groups.productsAndCatalysts"),
    customersAndSales: t("settings.groups.customersAndSales"),
    financialSettings: t("settings.groups.financialSettings"),
    integrations: t("settings.groups.integrations"),
  };

  const navigationItems: NavItem[] = [
    {
      path: "/project-languages",
      permissionKey: SETTINGS_PERMISSION_KEYS.projectLanguages,
      label: t("settings.navigation.projectLanguages"),
      icon: Globe,
      group: groups.system,
      groupIcon: SettingsIcon,
    },
    {
      path: "/page-control",
      permissionKey: SETTINGS_PERMISSION_KEYS.pageControl,
      label: t("settings.navigation.pageControl"),
      icon: Layout,
      group: groups.system,
      groupIcon: SettingsIcon,
    },
    {
      path: "/translation",
      permissionKey: SETTINGS_PERMISSION_KEYS.translation,
      label: t("settings.navigation.translation"),
      icon: Languages,
      group: groups.system,
      groupIcon: SettingsIcon,
    },
    {
      path: "/shops",
      permissionKey: SETTINGS_PERMISSION_KEYS.shops,
      label: t("settings.navigation.shops"),
      icon: ShoppingBag,
      group: groups.organization,
      groupIcon: Building2,
    },
    {
      path: "/warehouse",
      permissionKey: SETTINGS_PERMISSION_KEYS.warehouse,
      label: t("settings.navigation.warehouse"),
      icon: Warehouse,
      group: groups.organization,
      groupIcon: Building2,
    },
    {
      path: "/cash-registers",
      permissionKey: SETTINGS_PERMISSION_KEYS.cashRegisters,
      label: t("settings.navigation.cashRegisters"),
      icon: CreditCard,
      group: groups.organization,
      groupIcon: Building2,
    },
    {
      path: "/product-settings",
      permissionKey: SETTINGS_PERMISSION_KEYS.productSettings,
      label: t("settings.navigation.productSettings"),
      icon: SettingsIcon,
      group: groups.productsAndCatalysts,
      groupIcon: Boxes,
    },
    {
      path: "/tags",
      permissionKey: SETTINGS_PERMISSION_KEYS.tags,
      label: t("settings.navigation.tags"),
      icon: Tag,
      group: groups.productsAndCatalysts,
      groupIcon: Boxes,
    },
    {
      path: "/catalyst-pricing",
      permissionKey: SETTINGS_PERMISSION_KEYS.catalystPricing,
      label: t("settings.navigation.catalystPricing"),
      icon: DollarSign,
      group: groups.productsAndCatalysts,
      groupIcon: Boxes,
    },
    {
      path: "/iron-management",
      permissionKey: SETTINGS_PERMISSION_KEYS.ironManagement,
      label: t("settings.navigation.ironManagement"),
      icon: Wrench,
      group: groups.productsAndCatalysts,
      groupIcon: Boxes,
    },
    {
      path: "/customer-types",
      permissionKey: SETTINGS_PERMISSION_KEYS.customerTypes,
      label: t("settings.navigation.customerTypes"),
      icon: Users,
      group: groups.customersAndSales,
      groupIcon: Users,
    },
    {
      path: "/sale-percentages",
      permissionKey: SETTINGS_PERMISSION_KEYS.salePercentages,
      label: t("settings.navigation.salePercentages"),
      icon: Tag,
      group: groups.customersAndSales,
      groupIcon: Users,
    },
    {
      path: "/offer-increase-options",
      permissionKey: SETTINGS_PERMISSION_KEYS.offerIncreaseOptions,
      label: t("settings.navigation.offerIncreaseOptions"),
      icon: Percent,
      group: groups.customersAndSales,
      groupIcon: Users,
    },
    {
      path: "/exchange-rates",
      permissionKey: SETTINGS_PERMISSION_KEYS.exchangeRates,
      label: t("settings.navigation.exchangeRates"),
      icon: Currency,
      group: groups.financialSettings,
      groupIcon: WalletCards,
    },
    {
      path: "/metal-rates",
      permissionKey: SETTINGS_PERMISSION_KEYS.metalRates,
      label: t("settings.navigation.metalRates"),
      icon: Coins,
      group: groups.financialSettings,
      groupIcon: WalletCards,
    },
    {
      path: "/hikvision",
      permissionKey: SETTINGS_PERMISSION_KEYS.hikvision,
      label: t("settings.navigation.hikvision"),
      icon: Camera,
      group: groups.integrations,
      groupIcon: Camera,
    },
    {
      path: "/kitco",
      permissionKey: SETTINGS_PERMISSION_KEYS.kitco,
      label: t("settings.navigation.kitco"),
      icon: Gem,
      group: groups.integrations,
      groupIcon: Camera,
    },
    {
      path: "/rate-am",
      permissionKey: SETTINGS_PERMISSION_KEYS.rateAm,
      label: t("settings.navigation.rateAm"),
      icon: Activity,
      group: groups.integrations,
      groupIcon: Camera,
    },
    {
      path: "/azure-email",
      permissionKey: SETTINGS_PERMISSION_KEYS.azureEmail,
      label: t("settings.navigation.azureEmail"),
      icon: Mail,
      group: groups.integrations,
      groupIcon: Camera,
    },
  ];

  const visibleNavigationItems = navigationItems.filter(
    (item) => item.permissionKey && hasPermission(item.permissionKey),
  );

  const sectionDefinitions = [
    { key: "system", icon: SettingsIcon },
    { key: "organization", icon: Building2 },
    { key: "productsAndCatalysts", icon: Boxes },
    { key: "customersAndSales", icon: Users },
    { key: "financialSettings", icon: WalletCards },
    { key: "integrations", icon: Camera },
  ] as const;

  const sections: SettingsSection[] = sectionDefinitions
    .map(({ key, icon }) => ({
      key,
      title: t(`settings.groups.${key}`),
      description: t(`settings.groupDescriptions.${key}`),
      icon,
      items: visibleNavigationItems.filter((item) => item.group === groups[key]),
    }))
    .filter((section) => section.items.length > 0);

  return { navigationItems: visibleNavigationItems, sections };
};

const SettingsHomeContent = () => {
  const { t } = useTranslation();
  const { sections } = useSettingsNavigation();

  return (
    <div className={styles.settingsHome}>
      <SectionHeader
        title={t("header.settings")}
        icon={<SettingsIcon size={20} />}
      />
      <div className={styles.sectionGrid}>
        {sections.map((section) => {
          const GroupIcon = section.icon;
          return (
            <section
              className={styles.sectionCard}
              data-section={section.key}
              key={section.key}
            >
              <header className={styles.sectionCardHeader}>
                <span className={styles.sectionIcon} aria-hidden="true">
                  <GroupIcon size={19} />
                </span>
                <div className={styles.sectionCopy}>
                  <h2>{section.title}</h2>
                  <p>{section.description}</p>
                </div>
              </header>
              <nav className={styles.sectionLinks} aria-label={section.title}>
                {section.items.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <Link
                      className={styles.sectionLink}
                      key={item.path}
                      to={`/settings${item.path}`}
                    >
                      <ItemIcon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  );
                })}
              </nav>
            </section>
          );
        })}
      </div>
    </div>
  );
};

export const SettingsHome = () => {
  const { hasPermission } = useEffectivePermissions();

  if (hasAnySettingsPermission(hasPermission)) {
    return <SettingsHomeContent />;
  }

  return (
    <RequirePermission permissionKey={SETTINGS_PERMISSION_KEYS.home}>
      <SettingsHomeContent />
    </RequirePermission>
  );
};

export const Settings = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const { navigationItems } = useSettingsNavigation();

  useEffect(() => {
    document.body.classList.add("settings-theme");
    return () => document.body.classList.remove("settings-theme");
  }, []);

  if (pathname === "/settings" || pathname === "/settings/") {
    return <Outlet />;
  }

  return (
    <ModuleLayout
      basePath="/settings"
      navigationItems={navigationItems}
      defaultTitle={t("header.settings")}
      defaultIcon={SettingsIcon}
      appearance="settings"
    />
  );
};
