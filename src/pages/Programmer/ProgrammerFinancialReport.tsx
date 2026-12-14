import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, WalletCards } from "lucide-react";
import { useTranslation } from "react-i18next";
import { programmerServiceOrdersService } from "@/services/programmerServiceOrders";
import type { ProgrammerServiceOrder, ProgrammerServiceOrderStatus } from "@/types/programmerServiceOrders";
import { programmerAgentAssignmentsService } from "@/services/programmerAgentAssignments";
import type { ProgrammerAgentAssignment } from "@/services/programmerAgentAssignments";
import styles from "./ProgrammerFinancialReport.module.css";

type SourceFilter = "all" | "agent" | "own";
type StatusFilter = "all" | `${ProgrammerServiceOrderStatus}`;

const statusKeys: Record<ProgrammerServiceOrderStatus, string> = {
  0: "New",
  1: "Confirmed",
  2: "InProgress",
  3: "Completed",
  4: "Cancelled",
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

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
    if (sourceFilter === "own" && order.agentId) return false;
    if (statusFilter !== "all" && order.status !== Number(statusFilter)) return false;
    return true;
  }), [fromDate, orders, sourceFilter, statusFilter, toDate]);

  const totals = useMemo(() => filteredOrders.reduce((summary, order) => {
    summary.orders += 1;
    if (order.status === 0) summary.newOrders += 1;
    if (order.status === 1) summary.confirmedOrders += 1;
    if (order.status === 2) summary.inProgressOrders += 1;
    if (order.status === 3) summary.completedOrders += 1;
    if (order.status === 4) summary.cancelledOrders += 1;
    if (order.agentId && order.status !== 0 && order.status !== 4) {
      summary.revenue += order.programmerPriceSnapshot ?? 0;
      summary.received += order.paidAmountAmd ?? 0;
      summary.outstanding += order.balanceAmd ?? 0;
    }
    return summary;
  }, { orders: 0, newOrders: 0, confirmedOrders: 0, inProgressOrders: 0, completedOrders: 0, cancelledOrders: 0, revenue: 0, received: 0, outstanding: 0 }), [filteredOrders]);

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
      t(order.agentId ? "programmerPortal.report.agentOrder" : "programmerPortal.report.ownOrder"),
      order.agentId ? agentNames.get(order.agentId) ?? order.agentId : "—",
      [order.vehicleName, order.ecuName, order.serviceName].filter(Boolean).join(" · ") || `#${order.vehicleEcuServiceId}`,
      t(`programmerServiceOrders.status.${statusKeys[order.status]}`, { defaultValue: statusKeys[order.status] }),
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

  const formatDate = (value: string) => new Date(value).toLocaleDateString(i18n.language, { year: "numeric", month: "short", day: "numeric" });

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
        <label>{t("programmerPortal.report.fromDate")}<input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
        <label>{t("programmerPortal.report.toDate")}<input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></label>
        <label>{t("programmerPortal.report.orderType")}<select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value as SourceFilter)}>
          <option value="all">{t("programmerPortal.report.allSources")}</option>
          <option value="agent">{t("programmerPortal.report.agentOrder")}</option>
          <option value="own">{t("programmerPortal.report.ownOrder")}</option>
        </select></label>
        <label>{t("programmerPortal.report.status")}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>
          <option value="all">{t("programmerPortal.report.allStatuses")}</option>
          {([0, 1, 2, 3, 4] as const).map((status) => <option key={status} value={status}>{t(`programmerServiceOrders.status.${statusKeys[status]}`, { defaultValue: statusKeys[status] })}</option>)}
        </select></label>
      </section>

      {error && <div className={styles.error} role="alert">{error}</div>}
      {loading ? <div className={styles.emptyState} role="status">{t("common.loading")}</div> : !error && <>
        <section className={styles.metrics} aria-label={t("programmerPortal.report.summary")}>
          <article className={styles.metricCard}><span>{t("programmerPortal.report.totalOrders")}</span><strong>{totals.orders.toLocaleString(i18n.language)}</strong><small>{t("programmerPortal.report.orderBreakdown", { new: totals.newOrders, confirmed: totals.confirmedOrders, inProgress: totals.inProgressOrders, completed: totals.completedOrders, cancelled: totals.cancelledOrders })}</small></article>
          <article className={styles.metricCard}><span>{t("programmerPortal.report.programmerRevenue")}</span><strong>{formatMoney(totals.revenue)}</strong><small>{t("programmerPortal.report.agentsOnly")}</small></article>
          <article className={styles.metricCard}><span>{t("programmerPortal.report.received")}</span><strong>{formatMoney(totals.received)}</strong><small>{t("programmerPortal.report.fromOrderSnapshots")}</small></article>
          <article className={styles.metricCard}><span>{t("programmerPortal.report.outstanding")}</span><strong>{formatMoney(totals.outstanding)}</strong><small>{t("programmerPortal.report.fromOrderSnapshots")}</small></article>
        </section>

        <section className={styles.tablePanel}>
          <div className={styles.tableHeading}><div><h3>{t("programmerPortal.report.ordersTitle")}</h3><span>{t("programmerPortal.report.matchingOrders", { count: filteredOrders.length })}</span></div><WalletCards size={20} aria-hidden="true" /></div>
          {filteredOrders.length === 0 ? <div className={styles.emptyState}>{t("programmerPortal.report.noOrders")}</div> : <div className={styles.tableScroll}><table>
            <thead><tr><th>{t("programmerPortal.report.date")}</th><th>{t("programmerPortal.report.orderNumber")}</th><th>{t("programmerPortal.report.orderType")}</th><th>{t("programmerPortal.report.agent")}</th><th>{t("programmerPortal.report.service")}</th><th>{t("programmerPortal.report.status")}</th><th>{t("programmerPortal.report.programmerPrice")}</th><th>{t("programmerPortal.report.received")}</th><th>{t("programmerPortal.report.balance")}</th></tr></thead>
            <tbody>{filteredOrders.map((order) => <tr key={order.id}>
              <td>{formatDate(order.createdAt)}</td>
              <td><span className={styles.orderId}>{order.id}</span></td>
              <td><span className={`${styles.sourceBadge} ${order.agentId ? styles.agentBadge : styles.ownBadge}`}>{t(order.agentId ? "programmerPortal.report.agentOrder" : "programmerPortal.report.ownOrder")}</span></td>
              <td>{order.agentId ? <span className={styles.agentName}>{agentNames.get(order.agentId) ?? order.agentId}</span> : "—"}</td>
              <td><strong>{[order.vehicleName, order.ecuName, order.serviceName].filter(Boolean).join(" · ") || `#${order.vehicleEcuServiceId}`}</strong></td>
              <td><span className={styles.statusBadge} data-status={order.status}>{t(`programmerServiceOrders.status.${statusKeys[order.status]}`, { defaultValue: statusKeys[order.status] })}</span></td>
              <td>{order.programmerPriceSnapshot == null ? "—" : formatMoney(order.programmerPriceSnapshot)}</td>
              <td>{formatMoney(order.paidAmountAmd ?? 0)}</td>
              <td>{formatMoney(order.balanceAmd ?? 0)}</td>
            </tr>)}</tbody>
          </table></div>}
        </section>
      </>}
    </div>
  );
};
