import { useTranslation } from "react-i18next";

import type { ExpenseAllocationMethod } from "@/types/warehouseReceiving";
import styles from "./AllocationMethodHelp.module.css";

const methodKeys: Record<ExpenseAllocationMethod, string> = {
  1: "equal",
  2: "quantity",
  3: "weight",
  4: "volume",
  5: "purchaseValue",
  6: "manual",
};

interface AllocationMethodHelpProps {
  method: ExpenseAllocationMethod;
}

export const AllocationMethodHelp = ({
  method,
}: AllocationMethodHelpProps) => {
  const { t } = useTranslation();
  const methodKey = methodKeys[method];

  return (
    <div className={styles.help}>
      <p className={styles.description}>
        {t(`warehouses.receiving.methodHelp.${methodKey}`)}
      </p>
      <details className={styles.examples}>
        <summary>{t("warehouses.receiving.methodExamples.title")}</summary>
        <div className={styles.exampleCard}>
          <p className={styles.exampleIntro}>
            {t("warehouses.receiving.methodExamples.expense")}
          </p>
          <p className={styles.exampleText}>
            {t(`warehouses.receiving.methodExamples.${methodKey}`)}
          </p>
          <p className={styles.note}>
            {t("warehouses.receiving.methodExamples.note")}
          </p>
        </div>
      </details>
    </div>
  );
};
