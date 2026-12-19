import { CheckCircle2, CircleMinus, Clock3, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EcuProgrammerPricingDto } from "@/types/ecu";
import type { ProgrammingPricingEntry } from "@/types/settings";
import styles from "../ProgrammerPortal.module.css";

type ProgrammerSubmissionsSectionProps = {
  ecuEntries: EcuProgrammerPricingDto[];
  legacyEntries: ProgrammingPricingEntry[];
  formatMoney: (value: number | null | undefined) => string;
  getStatusClass: (status: number) => string;
};

const StatusIcon = ({ status }: { status: number }) => {
  const Icon = status === 1 ? CheckCircle2 : status === 2 ? XCircle : status === 3 ? CircleMinus : Clock3;
  return <Icon size={14} strokeWidth={2.2} aria-hidden="true" />;
};

export const ProgrammerSubmissionsSection = ({ ecuEntries, legacyEntries, formatMoney, getStatusClass }: ProgrammerSubmissionsSectionProps) => {
  const { t } = useTranslation();
  const statusLabels: Record<number, string> = {
    0: "programmerPortal.status.submitted",
    1: "programmerPortal.status.approved",
    2: "programmerPortal.status.rejected",
    3: "programmerPortal.status.inactive",
  };

  return (
    <article className={`${styles.panel} ${styles.submissionAccent}`}>
      <div className={styles.panelHeader}><h3>{t("programmerPortal.submissions.title")}</h3></div>
      {ecuEntries.length === 0 && legacyEntries.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.noSubmissions")}</div> : (
        <div className={styles.submissionTable}>
          {ecuEntries.map((entry) => (
            <div className={styles.submissionTableRow} key={`ecu-${entry.id}`}>
              <div><span className={styles.rowType}>ECU</span><strong>{entry.ecuManufacturer} {entry.ecuModel}</strong><small>{entry.serviceName}{entry.hardwareNumber ? ` · HW ${entry.hardwareNumber}` : ""}</small></div>
              <div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(entry.programmerPrice)}</strong></div>
              <div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div>
              <span className={getStatusClass(entry.status)}><StatusIcon status={entry.status} />{t(statusLabels[entry.status] ?? "programmerPortal.status.inactive")}</span>
            </div>
          ))}
          {legacyEntries.map((entry) => (
            <div className={styles.submissionTableRow} key={`legacy-${entry.id}`}>
              <div><span className={styles.rowType}>{t("programmerPortal.submissions.legacy")}</span><strong>{entry.vehicleName}</strong><small>{entry.serviceName}</small></div>
              <div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(entry.serviceCost)}</strong></div>
              <div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div>
              <span className={getStatusClass(entry.isActive ? 1 : 3)}><StatusIcon status={entry.isActive ? 1 : 3} />{entry.isActive ? t("common.active") : t("common.inactive")}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};
