import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  BriefcaseBusiness,
  CarFront,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Cpu,
  RefreshCw,
  Scale,
  ShoppingCart,
  TrendingUp,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EcuProgrammerPricingDto } from "@/types/ecu";
import type { ProgrammerServiceOrder } from "@/types/programmerServiceOrders";
import { programmerServiceOrdersService } from "@/services/programmerServiceOrders";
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
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === "am" ? "hy-AM" : i18n.language === "ru" ? "ru-RU" : "en-US";
  const [orders, setOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [isFinancialLoading, setIsFinancialLoading] = useState(true);
  const [financialError, setFinancialError] = useState(false);

  useEffect(() => {
    let active = true;
    void programmerServiceOrdersService.getAllForProgrammer()
      .then((data) => { if (active) setOrders(data); })
      .catch(() => { if (active) setFinancialError(true); })
      .finally(() => { if (active) setIsFinancialLoading(false); });
    return () => { active = false; };
  }, []);

  const financialSummary = useMemo(() => orders.reduce((summary, order) => {
    if (!order.agentId || order.status === 0 || order.status === 4) return summary;
    summary.orders += 1;
    summary.income += order.programmerPriceSnapshot ?? 0;
    summary.received += order.paidAmountAmd ?? 0;
    summary.outstanding += order.balanceAmd ?? 0;
    summary.margin += Math.max(0, (order.sellingPriceSnapshot ?? 0) - (order.programmerPriceSnapshot ?? 0));
    return summary;
  }, { orders: 0, income: 0, received: 0, outstanding: 0, margin: 0 }), [orders]);

  const recentPeriods = useMemo(() => {
    const groups = new Map<string, { key: string; income: number; received: number; margin: number }>();
    orders.forEach((order) => {
      if (!order.agentId || order.status === 0 || order.status === 4) return;
      const key = order.createdAt.slice(0, 10);
      const row = groups.get(key) ?? { key, income: 0, received: 0, margin: 0 };
      row.income += order.programmerPriceSnapshot ?? 0;
      row.received += order.paidAmountAmd ?? 0;
      row.margin += Math.max(0, (order.sellingPriceSnapshot ?? 0) - (order.programmerPriceSnapshot ?? 0));
      groups.set(key, row);
    });
    return Array.from(groups.values()).sort((a, b) => b.key.localeCompare(a.key)).slice(0, 5);
  }, [orders]);

  const topAgents = useMemo(() => {
    const groups = new Map<string, { name: string; income: number; orders: number }>();
    orders.forEach((order) => {
      if (!order.agentId || order.status === 0 || order.status === 4) return;
      const row = groups.get(order.agentId) ?? { name: order.agentName ?? order.agentCode ?? order.agentId, income: 0, orders: 0 };
      row.income += order.programmerPriceSnapshot ?? 0;
      row.orders += 1;
      groups.set(order.agentId, row);
    });
    return Array.from(groups.values()).sort((a, b) => b.income - a.income).slice(0, 4);
  }, [orders]);

  return (
    <>
      <div className={styles.kpiGrid}>
        <article className={styles.kpiCard}><Clock3 size={20} /><div><span>{t("programmerPortal.kpi.pending")}</span><strong>{pendingCount}</strong></div></article>
        <article className={styles.kpiCard}><CheckCircle2 size={20} /><div><span>{t("programmerPortal.kpi.approved")}</span><strong>{approvedCount}</strong></div></article>
        <article className={styles.kpiCard}><XCircle size={20} /><div><span>{t("programmerPortal.kpi.rejected")}</span><strong>{rejectedCount}</strong></div></article>
        <article className={styles.kpiCard}><BriefcaseBusiness size={20} /><div><span>{t("programmerPortal.kpi.entries")}</span><strong>{ecuEntries.length + legacyEntryCount}</strong></div></article>
      </div>

      <article className={styles.overviewFinancePanel}>
        <div className={styles.overviewFinanceHeader}>
          <div><span className={styles.overviewFinanceEyebrow}><TrendingUp size={14} />{t("programmerPortal.overviewFinance.eyebrow")}</span><h3>{t("programmerPortal.overviewFinance.title")}</h3><p>{t("programmerPortal.overviewFinance.description")}</p></div>
          <button type="button" className={styles.overviewFinanceLink} onClick={() => navigateToSection("report")}><span>{t("programmerPortal.overviewFinance.openReport")}</span><ArrowDownToLine size={15} /></button>
        </div>
        {isFinancialLoading ? <div className={styles.overviewFinanceLoading}><RefreshCw size={17} className={styles.overviewSpin} />{t("common.loading")}</div> : financialError ? <div className={styles.overviewFinanceEmpty}>{t("programmerPortal.overviewFinance.loadFailed")}</div> : (
          <>
            <div className={styles.overviewFinanceMetrics}>
              <div><CircleDollarSign size={17} /><span>{t("programmerPortal.overviewFinance.income")}</span><strong>{formatMoney(financialSummary.income)}</strong></div>
              <div><ArrowDownToLine size={17} /><span>{t("programmerPortal.overviewFinance.received")}</span><strong>{formatMoney(financialSummary.received)}</strong></div>
              <div><Scale size={17} /><span>{t("programmerPortal.overviewFinance.outstanding")}</span><strong>{formatMoney(financialSummary.outstanding)}</strong></div>
              <div><TrendingUp size={17} /><span>{t("programmerPortal.overviewFinance.margin")}</span><strong>{formatMoney(financialSummary.margin)}</strong></div>
            </div>
            <div className={styles.overviewFinanceColumns}>
              <div className={styles.overviewFinanceList}><h4>{t("programmerPortal.overviewFinance.recentDays")}</h4>{recentPeriods.length === 0 ? <span className={styles.overviewFinanceEmpty}>{t("programmerPortal.overviewFinance.noData")}</span> : recentPeriods.map((row) => <div className={styles.overviewFinanceRow} key={row.key}><strong>{row.key}</strong><span>{formatMoney(row.income)}</span><em>{formatMoney(row.received)}</em></div>)}</div>
              <div className={styles.overviewFinanceList}><h4>{t("programmerPortal.overviewFinance.topAgents")}</h4>{topAgents.length === 0 ? <span className={styles.overviewFinanceEmpty}>{t("programmerPortal.overviewFinance.noData")}</span> : topAgents.map((row) => <div className={styles.overviewFinanceRow} key={row.name}><strong>{row.name}</strong><span>{row.orders} {t("programmerPortal.overviewFinance.ordersShort")}</span><em>{formatMoney(row.income)}</em></div>)}</div>
            </div>
          </>
        )}
      </article>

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
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("ecu")}><Cpu size={22} /><div><strong>{t("programmerPortal.actions.submitEcu")}</strong><span>{t("programmerPortal.actions.submitEcuHint")}</span></div></button>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("agents")}><UserPlus size={22} /><div><strong>{t("programmerPortal.actions.manageAgents")}</strong><span>{t("programmerPortal.actions.manageAgentsHint")}</span></div></button>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("agentOrders")}><ShoppingCart size={22} /><div><strong>{t("programmerPortal.actions.viewAgentOrders")}</strong><span>{t("programmerPortal.actions.viewAgentOrdersHint")}</span></div></button>
        <button type="button" className={styles.actionCard} onClick={() => navigateToSection("submissions")}><BriefcaseBusiness size={22} /><div><strong>{t("programmerPortal.actions.viewSubmissions")}</strong><span>{t("programmerPortal.actions.viewSubmissionsHint")}</span></div></button>
      </div>

      <article className={styles.panel}>
        <div className={styles.panelHeader}><h3>{t("programmerPortal.recent")}</h3><button type="button" onClick={() => navigateToSection("submissions")}>{t("common.showAll")}</button></div>
        {ecuEntries.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.noSubmissions")}</div> : (
           <div className={styles.submissionList}>{ecuEntries.slice(0, 5).map((entry) => (
             <article className={styles.submissionCard} key={entry.id}>
               <div className={styles.submissionCardHeader}><div className={styles.submissionRowIdentity}><div className={styles.submissionRowIcon}><Cpu size={17} /></div><div><strong>{entry.ecuManufacturer} {entry.ecuModel}</strong><span>{entry.serviceName}</span></div></div><span className={getStatusClass(entry.status)}><StatusIcon status={entry.status} />{getStatusLabel(entry.status, t)}</span></div>
               <div className={styles.submissionCardMeta}><div><span>{t("programmerPortal.overviewFinance.submissionDate")}</span><strong>{new Date(entry.submittedAt).toLocaleDateString(dateLocale, { year: "numeric", month: "short", day: "numeric" })}</strong></div><div><span>{t("programmerPortal.overviewFinance.programmerPrice")}</span><strong>{formatMoney(entry.programmerPrice)}</strong></div><div><span>{t("programmerPortal.overviewFinance.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div></div>
             </article>
          ))}</div>
        )}
      </article>
    </>
  );
};
