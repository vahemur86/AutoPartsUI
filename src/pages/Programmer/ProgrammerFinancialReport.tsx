import { Fragment, useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, CalendarDays, ChevronDown, CircleDollarSign, ClipboardList, Download, RefreshCw, Scale, SlidersHorizontal, WalletCards } from "lucide-react";
import { useTranslation } from "react-i18next";
import { programmerServiceOrdersService } from "@/services/programmerServiceOrders";
import type { ProgrammerServiceOrder, ProgrammerServiceOrderStatus } from "@/types/programmerServiceOrders";
import { programmerAgentAssignmentsService } from "@/services/programmerAgentAssignments";
import type { ProgrammerAgentAssignment } from "@/services/programmerAgentAssignments";
import styles from "./ProgrammerFinancialReport.module.css";

type SourceFilter = "all" | "agent" | "own" | "operator";
type StatusFilter = "all" | `${ProgrammerServiceOrderStatus}`;
type PeriodGrouping = "day" | "week" | "month";

const statusKeys: Record<ProgrammerServiceOrderStatus, string> = {
  0: "New",
  1: "Confirmed",
  2: "InProgress",
  3: "Completed",
  4: "Cancelled",
};

const statusTranslationKeys: Record<ProgrammerServiceOrderStatus, string> = {
  0: "statusNew",
  1: "statusConfirmed",
  2: "statusInProgress",
  3: "statusCompleted",
  4: "statusCancelled",
};

const formatMoney = (value: number) => `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AMD`;

const toCsvCell = (value: string | number) => {
  const safeValue = String(value).replace(/[\r\n]+/g, " ");
  return `"${safeValue.replace(/"/g, '""')}"`;
};

export const ProgrammerFinancialReport = () => {
  const { t, i18n } = useTranslation();
  const [orders, setOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [agents, setAgents] = useState<ProgrammerAgentAssignment[]>([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [agentFilter, setAgentFilter] = useState("all");
  const [periodGrouping, setPeriodGrouping] = useState<PeriodGrouping>("day");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [expandedOrderIds, setExpandedOrderIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      programmerServiceOrdersService.getAllForProgrammer(),
      programmerAgentAssignmentsService.getMine(),
    ]).then(([allOrders, allAgents]) => {
      if (!active) return;
      setOrders(allOrders);
      setAgents(allAgents);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : t("programmerPortal.report.loadFailed"));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refreshKey, t]);

  const agentNames = useMemo(() => new Map(agents.map((agent) => [agent.agentId, `${agent.firstName ?? ""} ${agent.lastName ?? ""}`.trim() || agent.agentCode])), [agents]);
  const filteredOrders = useMemo(() => orders.filter((order) => {
    const date = order.createdAt.slice(0, 10);
    if (fromDate && date < fromDate) return false;
    if (toDate && date > toDate) return false;
    if (sourceFilter === "agent" && !order.agentId) return false;
    if (sourceFilter === "own" && (!order.programmerCustomerId || order.agentId)) return false;
    if (sourceFilter === "operator" && (order.agentId || order.programmerCustomerId)) return false;
    if (agentFilter !== "all" && order.agentId !== agentFilter) return false;
    if (statusFilter !== "all" && order.status !== Number(statusFilter)) return false;
    return true;
  }), [agentFilter, fromDate, orders, sourceFilter, statusFilter, toDate]);

  const totals = useMemo(() => filteredOrders.reduce((summary, order) => {
    summary.orders += 1;
    if (order.status === 0) summary.newOrders += 1;
    if (order.status === 1) summary.confirmedOrders += 1;
    if (order.status === 2) summary.inProgressOrders += 1;
    if (order.status === 3) summary.completedOrders += 1;
    if (order.status === 4) summary.cancelledOrders += 1;
    if (order.status !== 0 && order.status !== 4) {
      summary.revenue += order.programmerPriceSnapshot ?? 0;
      summary.received += order.paidAmountAmd ?? 0;
      summary.outstanding += order.balanceAmd ?? 0;
      if (order.agentId) summary.agentMargin += Math.max(0, (order.sellingPriceSnapshot ?? 0) - (order.programmerPriceSnapshot ?? 0));
    }
    return summary;
  }, { orders: 0, newOrders: 0, confirmedOrders: 0, inProgressOrders: 0, completedOrders: 0, cancelledOrders: 0, revenue: 0, received: 0, outstanding: 0, agentMargin: 0 }), [filteredOrders]);

  const getPeriodKey = (value: string) => {
    const date = new Date(value);
    if (periodGrouping === "month") return value.slice(0, 7);
    if (periodGrouping === "week") {
      const start = new Date(date);
      const day = start.getDay() || 7;
      start.setDate(start.getDate() - day + 1);
      return start.toISOString().slice(0, 10);
    }
    return value.slice(0, 10);
  };

  const periodRows = useMemo(() => {
    const groups = new Map<string, { key: string; revenue: number; received: number; margin: number; orders: number }>();
    filteredOrders.forEach((order) => {
      if (order.status === 0 || order.status === 4) return;
      const key = getPeriodKey(order.createdAt);
      const group = groups.get(key) ?? { key, revenue: 0, received: 0, margin: 0, orders: 0 };
      group.orders += 1;
      group.revenue += order.programmerPriceSnapshot ?? 0;
      group.received += order.paidAmountAmd ?? 0;
      group.margin += Math.max(0, (order.sellingPriceSnapshot ?? 0) - (order.programmerPriceSnapshot ?? 0));
      groups.set(key, group);
    });
    return Array.from(groups.values()).sort((left, right) => left.key.localeCompare(right.key));
  }, [filteredOrders, periodGrouping]);

  const agentRows = useMemo(() => {
    const groups = new Map<string, { id: string; name: string; orders: number; revenue: number; received: number; margin: number }>();
    filteredOrders.forEach((order) => {
      if (!order.agentId || order.status === 0 || order.status === 4) return;
      const id = order.agentId;
      const group = groups.get(id) ?? { id, name: agentNames.get(id) ?? id, orders: 0, revenue: 0, received: 0, margin: 0 };
      group.orders += 1;
      group.revenue += order.programmerPriceSnapshot ?? 0;
      group.received += order.paidAmountAmd ?? 0;
      group.margin += Math.max(0, (order.sellingPriceSnapshot ?? 0) - (order.programmerPriceSnapshot ?? 0));
      groups.set(id, group);
    });
    return Array.from(groups.values()).sort((left, right) => right.revenue - left.revenue);
  }, [agentNames, filteredOrders]);

  const exportCsv = () => {
    const headers = [
      t("programmerPortal.report.orderNumber"),
      t("programmerPortal.report.date"),
      t("programmerPortal.report.source"),
      t("programmerPortal.report.agent"),
      t("programmerPortal.report.service"),
      t("programmerPortal.report.status"),
      t("programmerPortal.report.programmerPrice"),
      t("programmerPortal.report.received"),
      t("programmerPortal.report.balance"),
    ];
    const rows = filteredOrders.map((order) => [
      order.id,
      new Date(order.createdAt).toLocaleDateString(i18n.language),
       t(order.agentId ? "programmerPortal.report.agentOrder" : order.programmerCustomerId ? "programmerPortal.report.ownOrder" : "programmerPortal.report.operatorOrder"),
      order.agentId ? agentNames.get(order.agentId) ?? order.agentId : "—",
      [order.vehicleName, order.ecuName, order.serviceName].filter(Boolean).join(" · ") || `#${order.vehicleEcuServiceId}`,
       t(`programmerServiceOrders.${statusTranslationKeys[order.status]}`, { defaultValue: statusKeys[order.status] }),
      order.programmerPriceSnapshot ?? 0,
      order.paidAmountAmd ?? 0,
      order.balanceAmd ?? 0,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `programmer-financial-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const dateLocale = i18n.language === "am"
    ? "hy-AM"
    : i18n.language === "ru"
      ? "ru-RU"
      : "en-US";
  const formatDate = (value: string) => new Date(value).toLocaleDateString(dateLocale, { year: "numeric", month: "short", day: "numeric" });

  return (
    <div className={styles.report}>
      <header className={styles.header}>
        <div><span className={styles.eyebrow}>{t("programmerPortal.report.eyebrow")}</span><h2>{t("programmerPortal.report.title")}</h2><p>{t("programmerPortal.report.description")}</p></div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.secondaryButton} onClick={exportCsv} disabled={loading || filteredOrders.length === 0}><Download size={16} />{t("programmerPortal.report.export")}</button>
          <button type="button" className={styles.secondaryButton} onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}><RefreshCw size={16} className={loading ? styles.spinning : undefined} />{t("common.refresh")}</button>
        </div>
      </header>

      <section className={styles.filters} aria-label={t("programmerPortal.report.filters")}>
        <div className={styles.filterHeader}><div><SlidersHorizontal size={17} /><div><strong>{t("programmerPortal.report.filters")}</strong><span>{t("programmerPortal.report.filterDescription", { defaultValue: "Refine the report by date, order source, agent, or status." })}</span></div></div></div>
        <div className={styles.filterGrid}>
          <label><span>{t("programmerPortal.report.fromDate")}</span><div className={styles.filterControl}><CalendarDays size={15} /><input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></div></label>
          <label><span>{t("programmerPortal.report.toDate")}</span><div className={styles.filterControl}><CalendarDays size={15} /><input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></div></label>
       <label><span>{t("programmerPortal.report.orderType")}</span><div className={styles.filterControl}><select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value as SourceFilter)}><option value="all">{t("programmerPortal.report.allSources")}</option><option value="agent">{t("programmerPortal.report.agentOrder")}</option><option value="own">{t("programmerPortal.report.ownOrder")}</option><option value="operator">{t("programmerPortal.report.operatorOrder", { defaultValue: "Operator order" })}</option></select><ChevronDown size={15} /></div></label>
          <label><span>{t("programmerPortal.report.agent")}</span><div className={styles.filterControl}><select value={agentFilter} onChange={(event) => setAgentFilter(event.target.value)}><option value="all">{t("programmerPortal.report.allAgents", { defaultValue: "All agents" })}</option>{agents.map((agent) => <option key={agent.agentId} value={agent.agentId}>{agentNames.get(agent.agentId) ?? agent.agentCode}</option>)}</select><ChevronDown size={15} /></div></label>
          <label><span>{t("programmerPortal.report.status")}</span><div className={styles.filterControl}><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}><option value="all">{t("programmerPortal.report.allStatuses")}</option>{([0, 1, 2, 3, 4] as const).map((status) => <option key={status} value={status}>{t(`programmerServiceOrders.${statusTranslationKeys[status]}`, { defaultValue: statusKeys[status] })}</option>)}</select><ChevronDown size={15} /></div></label>
        </div>
      </section>

      {error && <div className={styles.error} role="alert">{error}</div>}
      {loading ? <div className={styles.emptyState} role="status">{t("common.loading")}</div> : !error && <>
        <section className={styles.metrics} aria-label={t("programmerPortal.report.summary")}>
           <article className={`${styles.metricCard} ${styles.metricOrders}`}><div className={styles.metricTop}><span>{t("programmerPortal.report.totalOrders")}</span><ClipboardList size={18} /></div><strong>{totals.orders.toLocaleString(i18n.language)}</strong><small>{t("programmerPortal.report.orderBreakdown", { new: totals.newOrders, confirmed: totals.confirmedOrders, inProgress: totals.inProgressOrders, completed: totals.completedOrders, cancelled: totals.cancelledOrders })}</small></article>
            <article className={`${styles.metricCard} ${styles.metricRevenue}`}><div className={styles.metricTop}><span>{t("programmerPortal.report.programmerRevenue")}</span><CircleDollarSign size={18} /></div><strong>{formatMoney(totals.revenue)}</strong><small>{t("programmerPortal.report.allSources")}</small></article>
           <article className={`${styles.metricCard} ${styles.metricReceived}`}><div className={styles.metricTop}><span>{t("programmerPortal.report.received")}</span><ArrowDownToLine size={18} /></div><strong>{formatMoney(totals.received)}</strong><small>{t("programmerPortal.report.fromOrderSnapshots")}</small></article>
           <article className={`${styles.metricCard} ${styles.metricOutstanding}`}><div className={styles.metricTop}><span>{t("programmerPortal.report.outstanding")}</span><Scale size={18} /></div><strong>{formatMoney(totals.outstanding)}</strong><small>{t("programmerPortal.report.fromOrderSnapshots")}</small></article>
           <article className={`${styles.metricCard} ${styles.metricMargin}`}><div className={styles.metricTop}><span>{t("programmerPortal.report.agentMargin")}</span><CircleDollarSign size={18} /></div><strong>{formatMoney(totals.agentMargin)}</strong><small>{t("programmerPortal.report.marginDescription")}</small></article>
        </section>

         <section className={styles.insightsGrid}>
           <article className={styles.insightPanel}>
             <div className={styles.insightHeading}><div><h3>{t("programmerPortal.report.periodPerformance")}</h3><span>{t("programmerPortal.report.performanceDescription")}</span></div><select value={periodGrouping} onChange={(event) => setPeriodGrouping(event.target.value as PeriodGrouping)}><option value="day">{t("programmerPortal.report.byDay")}</option><option value="week">{t("programmerPortal.report.byWeek")}</option><option value="month">{t("programmerPortal.report.byMonth")}</option></select></div>
             {periodRows.length === 0 ? <div className={styles.insightEmpty}>{t("programmerPortal.report.noPerformanceData")}</div> : <div className={styles.insightList}>{periodRows.map((row) => <div className={styles.insightRow} key={row.key}><strong>{row.key}</strong><span>{row.orders} {t("programmerPortal.report.ordersShort")}</span><div className={styles.insightAmounts}><b>{t("programmerPortal.report.revenueShort")}: {formatMoney(row.revenue)}</b><em>{t("programmerPortal.report.receivedShort")}: {formatMoney(row.received)}</em><i>{t("programmerPortal.report.marginShort")}: {formatMoney(row.margin)}</i></div></div>)}</div>}
           </article>
           <article className={styles.insightPanel}>
             <div className={styles.insightHeading}><div><h3>{t("programmerPortal.report.agentPerformance")}</h3><span>{t("programmerPortal.report.agentPerformanceDescription")}</span></div></div>
             {agentRows.length === 0 ? <div className={styles.insightEmpty}>{t("programmerPortal.report.noPerformanceData")}</div> : <div className={styles.insightList}>{agentRows.map((row) => <div className={styles.insightRow} key={row.id}><div className={styles.insightAgent}><strong>{row.name}</strong><span>{row.orders} {t("programmerPortal.report.ordersShort")}</span></div><div className={styles.insightAmounts}><b>{t("programmerPortal.report.revenueShort")}: {formatMoney(row.revenue)}</b><em>{t("programmerPortal.report.receivedShort")}: {formatMoney(row.received)}</em><i>{t("programmerPortal.report.marginShort")}: {formatMoney(row.margin)}</i></div></div>)}</div>}
           </article>
         </section>

        <section className={styles.tablePanel}>
          <div className={styles.tableHeading}><div><h3>{t("programmerPortal.report.ordersTitle")}</h3><span>{t("programmerPortal.report.matchingOrders", { count: filteredOrders.length })}</span></div><WalletCards size={20} aria-hidden="true" /></div>
          {filteredOrders.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.report.noOrders")}</div> : <div className={styles.tableScroll}><table>
             <thead><tr><th>{t("programmerPortal.report.date")}</th><th>{t("programmerPortal.report.orderNumber")}</th><th>{t("programmerPortal.report.service")}</th><th>{t("programmerPortal.report.status")}</th><th>{t("programmerPortal.report.programmerPrice")}</th><th aria-label={t("common.details", { defaultValue: "Details" })} /></tr></thead>
             <tbody>{filteredOrders.map((order) => {
               const isExpanded = expandedOrderIds.has(order.id);
               return <Fragment key={order.id}>
                 <tr className={isExpanded ? styles.expandedRow : undefined}>
                   <td>{formatDate(order.createdAt)}</td>
                   <td><span className={styles.orderId}>{order.id}</span></td>
                   <td><strong>{[order.vehicleName, order.ecuName, order.serviceName].filter(Boolean).join(" · ") || `#${order.vehicleEcuServiceId}`}</strong></td>
                    <td><span className={styles.statusBadge} data-status={order.status}>{t(`programmerServiceOrders.${statusTranslationKeys[order.status]}`, { defaultValue: statusKeys[order.status] })}</span></td>
                   <td>{order.programmerPriceSnapshot == null ? "—" : formatMoney(order.programmerPriceSnapshot)}</td>
                   <td><button type="button" className={styles.detailsButton} aria-expanded={isExpanded} onClick={() => setExpandedOrderIds((current) => { const next = new Set(current); if (next.has(order.id)) next.delete(order.id); else next.add(order.id); return next; })}><span>{t("common.details", { defaultValue: "Details" })}</span><ChevronDown size={16} /></button></td>
                 </tr>
                 {isExpanded && <tr key={`${order.id}-details`} className={styles.detailsRow}><td colSpan={6}><div className={styles.detailsGrid}>
                   <div><span>{t("programmerPortal.report.orderType")}</span><strong><span className={`${styles.sourceBadge} ${order.agentId ? styles.agentBadge : styles.ownBadge}`}>{t(order.agentId ? "programmerPortal.report.agentOrder" : "programmerPortal.report.ownOrder")}</span></strong></div>
                   <div><span>{t("programmerPortal.report.agent")}</span><strong>{order.agentId ? <span className={styles.agentName}>{agentNames.get(order.agentId) ?? order.agentId}</span> : "—"}</strong></div>
                   <div><span>{t("programmerPortal.report.received")}</span><strong>{formatMoney(order.paidAmountAmd ?? 0)}</strong></div>
                   <div><span>{t("programmerPortal.report.balance")}</span><strong>{formatMoney(order.balanceAmd ?? 0)}</strong></div>
                 </div></td></tr>}
               </Fragment>;
             })}</tbody>
          </table></div>}
        </section>
      </>}
    </div>
  );
};
