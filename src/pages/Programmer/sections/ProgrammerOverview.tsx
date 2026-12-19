import {
  BriefcaseBusiness,
  CarFront,
  CheckCircle2,
  Clock3,
  Cpu,
  ShoppingCart,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EcuProgrammerPricingDto } from "@/types/ecu";
import type { ProgrammerSection } from "../shared/types";
import styles from "../ProgrammerPortal.module.css";

type ProgrammerOverviewProps = {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  ecuEntries: EcuProgrammerPricingDto[];
  legacyEntryCount: number;
  formatMoney: (value: number | null | undefined) => string;
  getStatusClass: (status: number) => string;
  navigateToSection: (section: ProgrammerSection) => void;
};

const StatusIcon = ({ status }: { status: number }) => {
  const Icon = status === 1 ? CheckCircle2 : status === 2 ? XCircle : status === 3 ? BriefcaseBusiness : Clock3;
  return <Icon size={14} strokeWidth={2.2} aria-hidden="true" />;
};

const getStatusLabel = (status: number, t: (key: string) => string) => {
  if (status === 1) return t("programmerPortal.status.approved");
  if (status === 2) return t("programmerPortal.status.rejected");
  if (status === 3) return t("programmerPortal.status.inactive");
  return t("programmerPortal.status.submitted");
};

export const ProgrammerOverview = ({
  pendingCount,
  approvedCount,
  rejectedCount,
  ecuEntries,
  legacyEntryCount,
  formatMoney,
  getStatusClass,
  navigateToSection,
}: ProgrammerOverviewProps) => {
  const { t } = useTranslation();

  return (
    <>
      <div className={styles.kpiGrid}>
        <article className={styles.kpiCard}><Clock3 size={20} /><div><span>{t("programmerPortal.kpi.pending")}</span><strong>{pendingCount}</strong></div></article>
        <article className={styles.kpiCard}><CheckCircle2 size={20} /><div><span>{t("programmerPortal.kpi.approved")}</span><strong>{approvedCount}</strong></div></article>
        <article className={styles.kpiCard}><XCircle size={20} /><div><span>{t("programmerPortal.kpi.rejected")}</span><strong>{rejectedCount}</strong></div></article>
        <article className={styles.kpiCard}><BriefcaseBusiness size={20} /><div><span>{t("programmerPortal.kpi.entries")}</span><strong>{ecuEntries.length + legacyEntryCount}</strong></div></article>
      </div>

      <article className={styles.ecuHero}>
        <div className={styles.ecuHeroVisual} aria-hidden="true">
          <span className={styles.ecuHeroCar}><CarFront size={68} /></span>
          <span className={styles.ecuHeroCore}><Cpu size={34} /></span>
          <span className={`${styles.ecuSignal} ${styles.ecuSignalOne}`} />
          <span className={`${styles.ecuSignal} ${styles.ecuSignalTwo}`} />
          <span className={`${styles.ecuSignal} ${styles.ecuSignalThree}`} />
        </div>
        <div className={styles.ecuHeroCopy}>
          <span>{t("programmerPortal.ecu.heroEyebrow")}</span>
          <h3>{t("programmerPortal.ecu.heroTitle")}</h3>
          <p>{t("programmerPortal.ecu.heroDescription")}</p>
        </div>
      </article>

      <div className={styles.actionGrid}>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("settings")}><Cpu size={22} /><div><strong>{t("programmerPortal.actions.submitEcu")}</strong><span>{t("programmerPortal.actions.submitEcuHint")}</span></div></button>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("agents")}><UserPlus size={22} /><div><strong>{t("programmerPortal.actions.manageAgents")}</strong><span>{t("programmerPortal.actions.manageAgentsHint")}</span></div></button>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("agentOrders")}><ShoppingCart size={22} /><div><strong>{t("programmerPortal.actions.viewAgentOrders")}</strong><span>{t("programmerPortal.actions.viewAgentOrdersHint")}</span></div></button>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("submissions")}><BriefcaseBusiness size={22} /><div><strong>{t("programmerPortal.actions.viewSubmissions")}</strong><span>{t("programmerPortal.actions.viewSubmissionsHint")}</span></div></button>
      </div>

      <article className={styles.panel}>
        <div className={styles.panelHeader}><h3>{t("programmerPortal.recent")}</h3><button type="button" onClick={() => navigateToSection("submissions")}>{t("common.showAll")}</button></div>
        {ecuEntries.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.noSubmissions")}</div> : (
          <div className={styles.submissionList}>{ecuEntries.slice(0, 5).map((entry) => (
            <div className={styles.submissionRow} key={entry.id}>
              <div><strong>{entry.ecuManufacturer} {entry.ecuModel}</strong><span>{entry.serviceName}</span></div>
              <span className={getStatusClass(entry.status)}><StatusIcon status={entry.status} />{getStatusLabel(entry.status, t)}</span>
              <strong>{formatMoney(entry.sellingPrice)}</strong>
            </div>
          ))}</div>
        )}
      </article>
    </>
  );
};
