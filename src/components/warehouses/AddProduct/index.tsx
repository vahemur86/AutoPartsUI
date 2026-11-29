import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PackagePlus, ReceiptText } from "lucide-react";

import { WarehouseReceiving } from "@/components/warehouses/WarehouseReceiving";
import { WarehouseExpenseTypes } from "@/components/warehouses/WarehouseExpenseTypes";
import styles from "./AddProduct.module.css";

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
      <div className={styles.tabBar}>
        <div
          className={styles.tabs}
          role="tablist"
          aria-label={t("warehouses.receiving.tabs.label")}
        >
          <button
            type="button"
            id="warehouse-receipt-tab"
            role="tab"
            aria-selected={activeTab === "receipt"}
            aria-controls="warehouse-receipt-panel"
            className={activeTab === "receipt" ? styles.tabActive : styles.tab}
            onClick={() => selectTab("receipt")}
          >
            <span className={styles.tabIcon}>
              <PackagePlus size={18} aria-hidden="true" />
            </span>
            <span>{t("warehouses.receiving.tabs.receipt")}</span>
          </button>
          <button
            type="button"
            id="warehouse-expense-types-tab"
            role="tab"
            aria-selected={activeTab === "expenseTypes"}
            aria-controls="warehouse-expense-types-panel"
            className={activeTab === "expenseTypes" ? styles.tabActive : styles.tab}
            onClick={() => selectTab("expenseTypes")}
          >
            <span className={styles.tabIcon}>
              <ReceiptText size={18} aria-hidden="true" />
            </span>
            <span>{t("warehouses.receiving.tabs.expenseTypes")}</span>
          </button>
        </div>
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
