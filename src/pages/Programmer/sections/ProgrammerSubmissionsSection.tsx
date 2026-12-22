import { CarFront, CheckCircle2, CircleMinus, Clock3, Cpu, XCircle } from "lucide-react";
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
        <div className={styles.submissionEntryList}>
          {ecuEntries.map((entry) => (
            <div className={styles.submissionEntryCard} key={`ecu-${entry.id}`}>
              <div className={styles.submissionEntryIdentity}>
                <div className={styles.submissionEntryIcon}><Cpu size={18} /></div>
                <div className={styles.submissionEntryText}><span className={styles.submissionEntryEyebrow}>ECU</span><strong>{entry.ecuManufacturer} {entry.ecuModel}</strong><span className={styles.submissionEntryService}>{entry.serviceName}</span><small>{[entry.hardwareNumber && `HW ${entry.hardwareNumber}`, entry.softwareNumber && `SW ${entry.softwareNumber}`].filter(Boolean).join(" · ") || `v${entry.version}`}</small></div>
              </div>
              <div className={styles.submissionEntryPrices}><div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(entry.programmerPrice)}</strong></div><div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div></div>
              <span className={getStatusClass(entry.status)}><StatusIcon status={entry.status} />{t(statusLabels[entry.status] ?? "programmerPortal.status.inactive")}</span>
            </div>
          ))}
          {legacyEntries.map((entry) => (
            <div className={styles.submissionEntryCard} key={`legacy-${entry.id}`}>
              <div className={styles.submissionEntryIdentity}>
                <div className={styles.submissionEntryIcon}><CarFront size={18} /></div>
                <div className={styles.submissionEntryText}><span className={styles.submissionEntryEyebrow}>{t("programmerPortal.submissions.legacy")}</span><strong>{entry.vehicleName}</strong><span className={styles.submissionEntryService}>{entry.serviceName}</span></div>
              </div>
              <div className={styles.submissionEntryPrices}><div><span>{t("programmerPortal.pricing.programmerPrice")}</span><strong>{formatMoney(entry.serviceCost)}</strong></div><div><span>{t("programmerPortal.pricing.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div></div>
              <span className={getStatusClass(entry.isActive ? 1 : 3)}><StatusIcon status={entry.isActive ? 1 : 3} />{entry.isActive ? t("common.active") : t("common.inactive")}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};
