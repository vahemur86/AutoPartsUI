import { useTranslation } from "react-i18next";

import {
  Boxes,
  Tag,
  ClipboardCheck,
  Warehouse,
  Coins,
  Package,
  PackageCheck,
  Box,
  Store,
  Receipt,
} from "lucide-react";

import { ReportsWorkspace, type ReportNavSection } from "@/pages/Reports/ReportsWorkspace";

export const Warehouses = () => {
  const { t } = useTranslation();

  const navigationSections: ReportNavSection[] = [
    {
      key: "powderLots",
      title: t("warehouses.navigationGroups.powderLots"),
      items: [
        {
          path: "/total-batches",
          label: t("warehouses.navigation.totalBatches"),
          icon: Boxes,
          permissionKey: "warehouses.total-batches.view",
        },
        {
          path: "/powder-packages",
          label: t("warehouses.navigation.powderPackages"),
          icon: PackageCheck,
          permissionKey: "warehouses.powder-packages.view",
        },
        {
          path: "/batches-to-sale",
          label: t("warehouses.navigation.batchesToSale"),
          icon: Tag,
          permissionKey: "warehouses.batches-to-sale.view",
        },
        {
          path: "/sold-batches",
          label: t("warehouses.navigation.soldBatches"),
          icon: ClipboardCheck,
          permissionKey: "warehouses.sold-batches.view",
        },
        {
          path: "/adjusted-sales",
          label: t("warehouses.navigation.adjustedSales"),
          icon: Receipt,
          permissionKey: "warehouses.adjusted-sales.view",
        },
      ],
    },
    {
      key: "productsAndStock",
      title: t("warehouses.navigationGroups.productsAndStock"),
      items: [
        {
          path: "/add-product",
          label: t("warehouses.navigation.receiving"),
          icon: Package,
          permissionKey: "warehouses.receiving.view",
        },
        {
          path: "/products",
          label: t("warehouses.navigation.products"),
          icon: Box,
          permissionKey: "warehouses.products.view",
        },
        {
          path: "/transfer-to-shop",
          label: t("warehouses.navigation.transferToShop"),
          icon: Store,
          permissionKey: "warehouses.transfer-to-shop.view",
        },
      ],
    },
    {
      key: "financial",
      title: t("warehouses.navigationGroups.financial"),
      items: [
        {
          path: "/profit",
          label: t("warehouses.navigation.profit"),
          icon: Coins,
          permissionKey: "warehouses.profit.view",
        },
      ],
    },
  ];

  return (
    <ReportsWorkspace
      sections={navigationSections}
      basePath="/warehouses"
      title={t("header.warehouses")}
      eyebrow={t("header.locations")}
      icon={Warehouse}
    />
  );
};
