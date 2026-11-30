import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { WarehouseReceiving } from "@/components/warehouses/WarehouseReceiving";
import { WarehouseExpenseTypes } from "@/components/warehouses/WarehouseExpenseTypes";
import { Tab, TabGroup } from "@/ui-kit";
import styles from "./AddProduct.module.css";
import tabsStyles from "../WarehouseTabs.module.css";

type ReceivingTab = "receipt" | "expenseTypes";

export const AddProduct = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: ReceivingTab =
    searchParams.get("tab") === "expenses" ? "expenseTypes" : "receipt";
  const [visitedTabs, setVisitedTabs] = useState<Record<ReceivingTab, boolean>>({
    receipt: activeTab === "receipt",
    expenseTypes: activeTab === "expenseTypes",
  });

  useEffect(() => {
    setVisitedTabs((current) => ({ ...current, [activeTab]: true }));
  }, [activeTab]);

  const selectTab = (tab: ReceivingTab) => {
    setVisitedTabs((current) => ({ ...current, [tab]: true }));
    setSearchParams(tab === "expenseTypes" ? { tab: "expenses" } : {}, {
      replace: true,
    });
  };

  return (
    <div className={styles.page}>
      <div className={tabsStyles.tabNavigation}>
        <TabGroup
          role="tablist"
          aria-label={t("warehouses.receiving.tabs.label")}
        >
          <Tab
            variant="segmented"
            text={t("warehouses.receiving.tabs.receipt")}
            active={activeTab === "receipt"}
            id="warehouse-receipt-tab"
            aria-controls="warehouse-receipt-panel"
            onClick={() => selectTab("receipt")}
          />
          <Tab
            variant="segmented"
            text={t("warehouses.receiving.tabs.expenseTypes")}
            active={activeTab === "expenseTypes"}
            id="warehouse-expense-types-tab"
            aria-controls="warehouse-expense-types-panel"
            onClick={() => selectTab("expenseTypes")}
          />
        </TabGroup>
      </div>

      <section
        id="warehouse-receipt-panel"
        role="tabpanel"
        aria-labelledby="warehouse-receipt-tab"
        hidden={activeTab !== "receipt"}
      >
        {visitedTabs.receipt && <WarehouseReceiving />}
      </section>
      <section
        id="warehouse-expense-types-panel"
        role="tabpanel"
        aria-labelledby="warehouse-expense-types-tab"
        hidden={activeTab !== "expenseTypes"}
      >
        {visitedTabs.expenseTypes && <WarehouseExpenseTypes />}
      </section>
    </div>
  );
};
