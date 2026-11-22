import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertCircle,
  Banknote,
  CalendarDays,
  CreditCard,
  Eye,
  RefreshCw,
  RotateCcw,
  Store,
  Wallet,
} from "lucide-react";

import type { CashRegister, CombinedCashboxReport, OpenSession, ZReport } from "@/types/cash";
import type { POSSaleDetails, POSSaleSummary, POSSalesReportResponse } from "@/types/posSale";
import { getCombinedCashboxReport, getZReports } from "@/services/settings/cash/cashboxSessions";
import { getOpenSessions } from "@/services/settings/cash/dashboard";
import { getPOSSaleDetails, getPOSSalesReport } from "@/services/shops/posSale";
import { getApiErrorMessage } from "@/utils";
import { getIanaLocalDayRange, toLocalDateKey } from "@/utils/dailyTransactionsDate";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchCashRegisters } from "@/store/slices/cash/registersSlice";
import { fetchShops } from "@/store/slices/shopsSlice";
import { Button, DataTable, DatePicker, Modal, Select, Table, TableBody, TableCell, TableHeader, TableRow } from "@/ui-kit";

import styles from "./DailyTransactions.module.css";

const PAGE_SIZE = 20;
type RegisterFilter = number | "all";
type SessionFilter = number | "all";

interface CashboxSummary {
  register: CashRegister;
  report: CombinedCashboxReport;
}

interface SessionOption {
  sessionId: number;
  registerId: number;
  openedAt: string;
  closedAt: string | null;
  isOpen: boolean;
}

interface DailyTransactionsProps {
  initialShopId: number | "";
  initialRegisterId: number | "";
  onShopChange: (shopId: number | "") => void;
  onRegisterChange: (registerId: number | "") => void;
}

const getToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : getApiErrorMessage(error, fallback);

const formatSaleTime = (value: string, includeDate = false) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, includeDate
    ? { dateStyle: "medium", timeStyle: "short" }
    : { hour: "2-digit", minute: "2-digit" });
};

export const DailyTransactions = ({
  initialShopId,
  initialRegisterId,
  onShopChange,
  onRegisterChange,
}: DailyTransactionsProps) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { shops, isLoading: shopsLoading, error: shopsError } = useAppSelector((state) => state.shops);
  const {
    cashRegisters,
    isLoading: registersLoading,
    error: registersError,
  } = useAppSelector((state) => state.cashRegisters);

  const [selectedDate, setSelectedDate] = useState<Date>(getToday);
  const [selectedShopId, setSelectedShopId] = useState<number | "">(initialShopId);
  const [selectedRegisterId, setSelectedRegisterId] = useState<RegisterFilter>(
    initialRegisterId === "" ? "all" : initialRegisterId,
  );
  const [selectedSessionId, setSelectedSessionId] = useState<SessionFilter>("all");
  const [pageNumber, setPageNumber] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [salesReport, setSalesReport] = useState<POSSalesReportResponse | null>(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesError, setSalesError] = useState<string | null>(null);
  const [cashboxSummaries, setCashboxSummaries] = useState<CashboxSummary[]>([]);
  const [cashboxLoading, setCashboxLoading] = useState(false);
  const [cashboxError, setCashboxError] = useState<string | null>(null);
  const [zReports, setZReports] = useState<ZReport[]>([]);
  const [openSessions, setOpenSessions] = useState<OpenSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [selectedSale, setSelectedSale] = useState<POSSaleSummary | null>(null);
  const [saleDetails, setSaleDetails] = useState<POSSaleDetails | null>(null);
  const [saleDetailsLoading, setSaleDetailsLoading] = useState(false);
  const [saleDetailsError, setSaleDetailsError] = useState<string | null>(null);
  const [saleDetailsRetryKey, setSaleDetailsRetryKey] = useState(0);

  const selectedShop = shops.find((shop) => shop.id === selectedShopId);
  const shopRegisters = useMemo(
    () => cashRegisters.filter((register) => register.shopId === selectedShopId),
    [cashRegisters, selectedShopId],
  );
  const dateKey = toLocalDateKey(selectedDate);
  const dateRange = useMemo(
    () => getIanaLocalDayRange(selectedDate),
    [selectedDate],
  );

  useEffect(() => {
    setSelectedShopId(initialShopId);
  }, [initialShopId]);

  useEffect(() => {
    setSelectedRegisterId(initialRegisterId === "" ? "all" : initialRegisterId);
  }, [initialRegisterId]);

  useEffect(() => {
    if (selectedShopId === "" && shops.length === 1) {
      setSelectedShopId(shops[0].id);
      onShopChange(shops[0].id);
    }
  }, [onShopChange, selectedShopId, shops]);

  useEffect(() => {
    if (!shops.length && !shopsLoading && !shopsError) {
      dispatch(fetchShops());
    }
    if (!cashRegisters.length && !registersLoading && !registersError) {
      dispatch(fetchCashRegisters(undefined));
    }
  }, [
    cashRegisters.length,
    dispatch,
    registersError,
    registersLoading,
    shops.length,
    shopsError,
    shopsLoading,
  ]);

  useEffect(() => {
    let active = true;
    if (selectedShopId === "") {
      setSalesReport(null);
      setSalesError(null);
      setSalesLoading(false);
      return () => {
        active = false;
      };
    }

    setSalesReport(null);
    setSalesError(null);
    setSalesLoading(true);
    getPOSSalesReport({
      shopId: selectedShopId,
      ...(selectedRegisterId !== "all" ? { cashRegisterId: selectedRegisterId } : {}),
      ...(selectedSessionId !== "all" ? { cashSessionId: selectedSessionId } : {}),
      ...dateRange,
      pageNumber,
      pageSize: PAGE_SIZE,
    })
      .then((report) => {
        if (active) setSalesReport(report);
      })
      .catch((error: unknown) => {
        if (active) {
          setSalesError(
            getErrorMessage(error, t("cashbox.dailyTransactions.errors.sales")),
          );
        }
      })
      .finally(() => {
        if (active) setSalesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    dateRange,
    pageNumber,
    refreshKey,
    selectedRegisterId,
    selectedSessionId,
    selectedShopId,
    t,
  ]);

  useEffect(() => {
    let active = true;
    if (selectedShopId === "") {
      setCashboxSummaries([]);
      setCashboxError(null);
      setCashboxLoading(false);
      return () => {
        active = false;
      };
    }

    const registers = selectedRegisterId === "all"
      ? shopRegisters
      : shopRegisters.filter((register) => register.id === selectedRegisterId);

    setCashboxSummaries([]);
    setCashboxError(null);
    if (!registers.length) {
      setCashboxLoading(false);
      return () => {
        active = false;
      };
    }

    setCashboxLoading(true);
    Promise.all(
      registers.map(async (register) => ({
        register,
        report: await getCombinedCashboxReport({
          cashRegisterId: register.id,
          dateFrom: dateKey,
          dateTo: dateKey,
        }),
      })),
    )
      .then((summaries) => {
        if (active) setCashboxSummaries(summaries);
      })
      .catch((error: unknown) => {
        if (active) {
          setCashboxError(
            getErrorMessage(error, t("cashbox.dailyTransactions.errors.cashbox")),
          );
        }
      })
      .finally(() => {
        if (active) setCashboxLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    dateKey,
    refreshKey,
    selectedRegisterId,
    selectedShopId,
    shopRegisters,
    t,
  ]);

  useEffect(() => {
    let active = true;
    if (selectedShopId === "") {
      setZReports([]);
      setOpenSessions([]);
      setSessionsError(null);
      setSessionsLoading(false);
      return () => {
        active = false;
      };
    }

    setZReports([]);
    setOpenSessions([]);
    setSessionsError(null);
    setSessionsLoading(true);
    const cashRegisterId =
      selectedRegisterId === "all" ? undefined : selectedRegisterId;
    const [zReportsRequest, openSessionsRequest] = [
      getZReports({
        fromDate: dateRange.fromDate,
        toDate: dateRange.toDate,
        cashRegisterId,
        page: 1,
        pageSize: 100,
      }),
      getOpenSessions({ shopId: selectedShopId, cashRegisterId }),
    ];

    Promise.allSettled([zReportsRequest, openSessionsRequest])
      .then(([zResult, openResult]) => {
        if (!active) return;
        const failures: string[] = [];
        if (zResult.status === "fulfilled") {
          setZReports(zResult.value.results ?? []);
        } else {
          failures.push(
            getErrorMessage(zResult.reason, t("cashbox.dailyTransactions.errors.sessions")),
          );
        }
        if (openResult.status === "fulfilled") {
          setOpenSessions(openResult.value);
        } else {
          failures.push(
            getErrorMessage(openResult.reason, t("cashbox.dailyTransactions.errors.sessions")),
          );
        }
        if (failures.length) setSessionsError(failures.join(" · "));
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    dateRange,
    refreshKey,
    selectedRegisterId,
    selectedShopId,
    t,
  ]);

  useEffect(() => {
    let active = true;
    if (!selectedSale) {
      setSaleDetails(null);
      setSaleDetailsError(null);
      setSaleDetailsLoading(false);
      return () => {
        active = false;
      };
    }

    setSaleDetails(null);
    setSaleDetailsError(null);
    setSaleDetailsLoading(true);
    getPOSSaleDetails(
      selectedSale.id,
      selectedRegisterId === "all" ? undefined : selectedRegisterId,
    )
      .then((details) => {
        if (active) setSaleDetails(details);
      })
      .catch((error: unknown) => {
        if (active) {
          setSaleDetailsError(
            getErrorMessage(error, t("cashbox.dailyTransactions.errors.saleDetails")),
          );
        }
      })
      .finally(() => {
        if (active) setSaleDetailsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [saleDetailsRetryKey, selectedRegisterId, selectedSale, t]);

  const sessionOptions = useMemo(() => {
    const byId = new Map<number, SessionOption>();

    for (const report of zReports) {
      byId.set(report.sessionId, {
        sessionId: report.sessionId,
        registerId: report.cashBoxId,
        openedAt: report.openedAt,
        closedAt: report.closedAt,
        isOpen: false,
      });
    }
    for (const session of openSessions) {
      byId.set(session.sessionId, {
        sessionId: session.sessionId,
        registerId: session.cashBoxId,
        openedAt: session.openedAt,
        closedAt: null,
        isOpen: true,
      });
    }

    return [...byId.values()]
      .filter((session) =>
        selectedRegisterId === "all" || session.registerId === selectedRegisterId
      )
      .sort((left, right) => right.sessionId - left.sessionId);
  }, [openSessions, selectedRegisterId, zReports]);

  const formatMoney = useCallback(
    (amount: number) =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "AMD",
        maximumFractionDigits: 0,
      }).format(amount),
    [],
  );

  const openSaleDetails = useCallback((sale: POSSaleSummary) => {
    setSelectedSale(sale);
  }, []);

  const columns = useMemo<ColumnDef<POSSaleSummary>[]>(() => [
    {
      accessorKey: "saleDateTime",
      header: t("cashbox.dailyTransactions.table.time"),
      cell: ({ row }) => formatSaleTime(row.original.saleDateTime),
    },
    {
      accessorKey: "id",
      header: t("cashbox.dailyTransactions.table.saleId"),
      cell: ({ row }) => <span className={styles.saleId}>#{row.original.id}</span>,
    },
    {
      accessorKey: "itemsCount",
      header: t("cashbox.dailyTransactions.table.itemsCount"),
    },
    {
      id: "payment",
      header: t("cashbox.dailyTransactions.table.payment"),
      enableSorting: false,
      cell: ({ row }) => (
        <span className={styles.paymentCell}>
          <span>{t("cashbox.dailyTransactions.payment.cash")}: {formatMoney(row.original.cashPaid)}</span>
          <span>{t("cashbox.dailyTransactions.payment.nonCash")}: {formatMoney(row.original.nonCashPaid)}</span>
        </span>
      ),
    },
    {
      accessorKey: "totalAmount",
      header: t("cashbox.dailyTransactions.table.amount"),
      cell: ({ row }) => <strong className={styles.saleAmount}>{formatMoney(row.original.totalAmount)}</strong>,
    },
    {
      id: "details",
      header: t("cashbox.dailyTransactions.table.details"),
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          variant="secondary"
          size="small"
          className={styles.detailsButton}
          aria-label={t("cashbox.dailyTransactions.table.openDetails", { id: row.original.id })}
          onClick={() => openSaleDetails(row.original)}
        >
          <Eye size={15} aria-hidden="true" />
          {t("cashbox.dailyTransactions.table.details")}
        </Button>
      ),
    },
  ], [formatMoney, openSaleDetails, t]);

  const handleShopChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const shopId = event.target.value ? Number(event.target.value) : "";
    setSelectedShopId(shopId);
    onShopChange(shopId);
    setSelectedRegisterId("all");
    onRegisterChange("");
    setSelectedSessionId("all");
    setPageNumber(1);
  };

  const handleRegisterChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    const registerId = value === "all" ? "all" : Number(value);
    setSelectedRegisterId(registerId);
    onRegisterChange(registerId === "all" ? "" : registerId);
    setSelectedSessionId("all");
    setPageNumber(1);
  };

  const handleSessionChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    setSelectedSessionId(value === "all" ? "all" : Number(value));
    setPageNumber(1);
  };

  const handleDateChange = (date: Date | null) => {
    if (!date) return;
    setSelectedDate(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
    setSelectedSessionId("all");
    setPageNumber(1);
  };

  const handleReset = () => {
    setSelectedDate(getToday());
    const shopId = shops.length === 1 ? shops[0].id : "";
    setSelectedShopId(shopId);
    onShopChange(shopId);
    setSelectedRegisterId("all");
    onRegisterChange("");
    setSelectedSessionId("all");
    setPageNumber(1);
  };

  const handleReferenceRetry = () => {
    if (!shops.length || shopsError) dispatch(fetchShops());
    if (!cashRegisters.length || registersError) dispatch(fetchCashRegisters(undefined));
  };

  const refresh = () => setRefreshKey((current) => current + 1);
  const sales = salesReport?.sales ?? [];
  const totalPages = Math.max(1, Math.ceil((salesReport?.totalCount ?? 0) / PAGE_SIZE));
  const hasSelectionError = !!shopsError || !!registersError;
  const isRefreshing = salesLoading || cashboxLoading || sessionsLoading;

  return (
    <section className={styles.dailyTransactions} aria-labelledby="daily-transactions-heading">
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.headingIcon} aria-hidden="true">
            <Wallet size={19} />
          </span>
          <div>
            <h2 id="daily-transactions-heading">{t("cashbox.dailyTransactions.title")}</h2>
            <p>{t("cashbox.dailyTransactions.description")}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="small"
          className={styles.refreshButton}
          onClick={refresh}
          disabled={isRefreshing || selectedShopId === ""}
          aria-label={t("cashbox.dailyTransactions.refresh")}
        >
          <RefreshCw size={15} className={isRefreshing ? styles.spinning : ""} aria-hidden="true" />
          {t("cashbox.dailyTransactions.refresh")}
        </Button>
      </header>

      <section className={styles.filters} aria-label={t("common.filters")}>
        <div className={styles.filterGrid}>
          <Select
            label={t("cashbox.dailyTransactions.filters.shop")}
            value={selectedShopId === "" ? "" : String(selectedShopId)}
            onChange={handleShopChange}
            placeholder={t("cashbox.dailyTransactions.filters.selectShop")}
            disabled={shopsLoading}
            searchable
          >
            {shops.map((shop) => (
              <option key={shop.id} value={shop.id}>{shop.code}</option>
            ))}
          </Select>

          <Select
            label={t("cashbox.dailyTransactions.filters.register")}
            value={String(selectedRegisterId)}
            onChange={handleRegisterChange}
            disabled={selectedShopId === "" || registersLoading}
          >
            <option value="all">{t("cashbox.dailyTransactions.filters.allRegisters")}</option>
            {shopRegisters.map((register) => (
              <option key={register.id} value={register.id}>{register.code}</option>
            ))}
          </Select>

          <Select
            label={t("cashbox.dailyTransactions.filters.session")}
            value={String(selectedSessionId)}
            onChange={handleSessionChange}
            disabled={selectedShopId === "" || sessionsLoading}
          >
            <option value="all">{t("cashbox.dailyTransactions.filters.allSessions")}</option>
            {sessionOptions.map((session) => {
              const register = shopRegisters.find((item) => item.id === session.registerId);
              const status = session.isOpen
                ? t("cashbox.dailyTransactions.filters.openSession")
                : t("cashbox.dailyTransactions.filters.closedSession");
              const sessionPeriod = `${formatSaleTime(session.openedAt, true)}${
                session.closedAt ? ` – ${formatSaleTime(session.closedAt, true)}` : ""
              }`;
              return (
                <option key={session.sessionId} value={session.sessionId}>
                  {`#${session.sessionId} · ${register?.code ?? `#${session.registerId}`} · ${status} · ${sessionPeriod}`}
                </option>
              );
            })}
          </Select>

          <div className={styles.dateFilter}>
            <label className={styles.filterLabel}>
              <CalendarDays size={14} aria-hidden="true" />
              {t("cashbox.dailyTransactions.filters.date")}
            </label>
            <DatePicker
              selected={selectedDate}
              onChange={handleDateChange}
              dateFormat="MM/dd/yyyy"
              placeholder={t("cashbox.dailyTransactions.filters.date")}
              showMonthDropdown
              showYearDropdown
              dropdownMode="select"
            />
          </div>
        </div>

        <div className={styles.filterActions}>
          <Button variant="secondary" size="small" onClick={handleReset}>
            <RotateCcw size={14} aria-hidden="true" />
            {t("cashbox.dailyTransactions.reset")}
          </Button>
        </div>
      </section>

      {hasSelectionError && (
        <div className={styles.errorState} role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{shopsError || registersError}</span>
          <Button variant="secondary" size="small" onClick={handleReferenceRetry}>
            {t("cashbox.dailyTransactions.retry")}
          </Button>
        </div>
      )}
      {(shopsLoading || registersLoading) && (
        <div className={styles.inlineNotice} role="status" aria-live="polite">
          <RefreshCw size={14} className={styles.spinning} aria-hidden="true" />
          {t("common.loading")}
        </div>
      )}

      {selectedShopId === "" ? (
        <div className={styles.emptyState}>
          <Store size={23} aria-hidden="true" />
          <strong>
            {shops.length
              ? t("cashbox.dailyTransactions.selectShopTitle")
              : shopsLoading
                ? t("common.loading")
                : t("cashbox.dailyTransactions.noShops")}
          </strong>
          {shops.length > 0 && (
            <span>{t("cashbox.dailyTransactions.selectShopPrompt")}</span>
          )}
        </div>
      ) : (
        <>
          <section className={styles.summaryGrid} aria-label={t("cashbox.dailyTransactions.summary.title")}>
            <article className={`${styles.summaryCard} ${styles.posSummary}`}>
              <span className={styles.summaryIcon}><Store size={17} aria-hidden="true" /></span>
              <span className={styles.summaryLabel}>{t("cashbox.dailyTransactions.summary.posGrandTotal")}</span>
              <strong>{salesReport ? formatMoney(salesReport.grandTotal) : salesLoading ? t("common.loading") : "—"}</strong>
              <small>{selectedShop?.code ?? `#${selectedShopId}`}</small>
            </article>
            {cashboxLoading && cashboxSummaries.length === 0 ? (
              <article className={`${styles.summaryCard} ${styles.cashSummary}`}>
                <span className={styles.summaryIcon}><Banknote size={17} aria-hidden="true" /></span>
                <span className={styles.summaryLabel}>{t("cashbox.dailyTransactions.summary.cashTotal")}</span>
                <strong>{t("common.loading")}</strong>
              </article>
            ) : cashboxSummaries.map(({ register, report }) => (
              <article className={`${styles.summaryCard} ${styles.cashSummary}`} key={`cash-${register.id}`}>
                <span className={styles.summaryIcon}><Banknote size={17} aria-hidden="true" /></span>
                <span className={styles.summaryLabel}>{t("cashbox.dailyTransactions.summary.cashTotal")}</span>
                <strong>{formatMoney(report.cash.cashInAmd)}</strong>
                <small>{register.code}</small>
              </article>
            ))}
            {cashboxLoading && cashboxSummaries.length === 0 ? (
              <article className={`${styles.summaryCard} ${styles.nonCashSummary}`}>
                <span className={styles.summaryIcon}><CreditCard size={17} aria-hidden="true" /></span>
                <span className={styles.summaryLabel}>{t("cashbox.dailyTransactions.summary.nonCashTotal")}</span>
                <strong>{t("common.loading")}</strong>
              </article>
            ) : cashboxSummaries.map(({ register, report }) => (
              <article className={`${styles.summaryCard} ${styles.nonCashSummary}`} key={`noncash-${register.id}`}>
                <span className={styles.summaryIcon}><CreditCard size={17} aria-hidden="true" /></span>
                <span className={styles.summaryLabel}>{t("cashbox.dailyTransactions.summary.nonCashTotal")}</span>
                <strong>{formatMoney(report.nonCash.totalNonCashAmd)}</strong>
                <small>{register.code}</small>
              </article>
            ))}
          </section>
          {selectedSessionId !== "all" && (
            <p className={styles.summaryScopeNote}>
              {t("cashbox.dailyTransactions.summary.sessionScopeNote")}
            </p>
          )}

          {salesError && (
            <div className={styles.errorState} role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{salesError}</span>
              <Button variant="secondary" size="small" onClick={refresh}>{t("cashbox.dailyTransactions.retry")}</Button>
            </div>
          )}
          {cashboxError && (
            <div className={styles.errorState} role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{cashboxError}</span>
              <Button variant="secondary" size="small" onClick={refresh}>{t("cashbox.dailyTransactions.retry")}</Button>
            </div>
          )}
          {!shopRegisters.length && !registersLoading && !registersError && (
            <div className={styles.inlineNotice} role="status">
              <AlertCircle size={14} aria-hidden="true" />
              {t("cashbox.dailyTransactions.noRegisters")}
            </div>
          )}

          <section className={styles.salesSection} aria-labelledby="daily-sales-heading" aria-busy={salesLoading}>
            <header className={styles.salesHeader}>
              <div>
                <h3 id="daily-sales-heading">{t("cashbox.dailyTransactions.salesTitle")}</h3>
                <p>{t("cashbox.dailyTransactions.salesDescription", { date: selectedDate.toLocaleDateString() })}</p>
              </div>
              {salesReport && (
                <span className={styles.countBadge}>
                  {t("cashbox.dailyTransactions.salesCount", { count: salesReport.totalCount })}
                </span>
              )}
            </header>

            {sessionsError && (
              <div className={styles.sessionNotice} role="status">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{sessionsError}</span>
                <Button variant="secondary" size="small" onClick={refresh}>{t("cashbox.dailyTransactions.retry")}</Button>
              </div>
            )}

            {salesError ? null : (
              <>
                <div className={styles.desktopTable}>
                  <DataTable
                    columns={columns}
                    data={sales}
                    pageSize={PAGE_SIZE}
                    manualPagination
                    pageCount={totalPages}
                    pageIndex={pageNumber - 1}
                    onPaginationChange={(index) => setPageNumber(index + 1)}
                    canNextPage={pageNumber < totalPages}
                    fitContainer
                    isLoading={salesLoading}
                    loadingText={t("cashbox.dailyTransactions.loading")}
                    noResultsText={t("cashbox.dailyTransactions.emptySales")}
                    paginationLabel={`${t("common.page")} ${salesReport?.pageNumber ?? pageNumber} ${t("common.of")} ${totalPages}`}
                  />
                </div>
                <div className={styles.mobileSales} aria-live="polite">
                  {salesLoading ? (
                    <div className={styles.emptyState}>{t("cashbox.dailyTransactions.loading")}</div>
                  ) : sales.length ? sales.map((sale) => (
                    <article className={styles.saleCard} key={sale.id}>
                      <div className={styles.saleCardHeader}>
                        <span className={styles.saleTime}>{formatSaleTime(sale.saleDateTime)}</span>
                        <span className={styles.saleId}>#{sale.id}</span>
                      </div>
                      <div className={styles.mobileMetrics}>
                        <span>{t("cashbox.dailyTransactions.table.itemsCount")}<strong>{sale.itemsCount}</strong></span>
                        <span>{t("cashbox.dailyTransactions.table.amount")}<strong>{formatMoney(sale.totalAmount)}</strong></span>
                      </div>
                      <div className={styles.mobilePayments}>
                        <span>{t("cashbox.dailyTransactions.payment.cash")}: {formatMoney(sale.cashPaid)}</span>
                        <span>{t("cashbox.dailyTransactions.payment.nonCash")}: {formatMoney(sale.nonCashPaid)}</span>
                      </div>
                      <Button
                        variant="secondary"
                        size="small"
                        className={styles.mobileDetailsButton}
                        onClick={() => openSaleDetails(sale)}
                      >
                        <Eye size={15} aria-hidden="true" />
                        {t("cashbox.dailyTransactions.table.details")}
                      </Button>
                    </article>
                  )) : (
                    <div className={styles.emptyState}>{t("cashbox.dailyTransactions.emptySales")}</div>
                  )}
                  {salesReport && salesReport.totalCount > PAGE_SIZE && (
                    <div className={styles.mobilePagination}>
                      <Button
                        variant="secondary"
                        size="small"
                        disabled={pageNumber <= 1 || salesLoading}
                        onClick={() => setPageNumber((current) => Math.max(1, current - 1))}
                      >
                        {t("common.previous")}
                      </Button>
                      <span>
                        {t("common.page")} {pageNumber} {t("common.of")} {totalPages}
                      </span>
                      <Button
                        variant="secondary"
                        size="small"
                        disabled={pageNumber >= totalPages || salesLoading}
                        onClick={() => setPageNumber((current) => Math.min(totalPages, current + 1))}
                      >
                        {t("common.next")}
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </>
      )}

      <Modal
        open={selectedSale !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSale(null);
        }}
        title={t("cashbox.dailyTransactions.details.title", {
          id: selectedSale?.id ?? "",
        })}
        width="760px"
      >
        {saleDetailsLoading ? (
          <div className={styles.detailState} aria-live="polite">{t("cashbox.dailyTransactions.loadingDetails")}</div>
        ) : saleDetailsError ? (
          <div className={styles.detailError} role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{saleDetailsError}</span>
            <Button
              variant="secondary"
              size="small"
              onClick={() => setSaleDetailsRetryKey((current) => current + 1)}
            >
              {t("cashbox.dailyTransactions.retry")}
            </Button>
          </div>
        ) : saleDetails ? (
          <div className={styles.saleDetails}>
            <dl className={styles.detailMetadata}>
              <div><dt>{t("cashbox.dailyTransactions.details.saleId")}</dt><dd>#{saleDetails.id}</dd></div>
              <div><dt>{t("cashbox.dailyTransactions.details.date")}</dt><dd>{formatSaleTime(saleDetails.saleDateTime, true)}</dd></div>
              <div><dt>{t("cashbox.dailyTransactions.details.shop")}</dt><dd>{shops.find((shop) => shop.id === saleDetails.shopId)?.code ?? `#${saleDetails.shopId}`}</dd></div>
              <div><dt>{t("cashbox.dailyTransactions.details.register")}</dt><dd>{shopRegisters.find((register) => register.id === saleDetails.cashRegisterId)?.code ?? `#${saleDetails.cashRegisterId}`}</dd></div>
              <div><dt>{t("cashbox.dailyTransactions.details.session")}</dt><dd>#{saleDetails.cashSessionId}</dd></div>
              <div><dt>{t("cashbox.dailyTransactions.details.cashier")}</dt><dd>{saleDetails.cashierUserId ?? "—"}</dd></div>
              {saleDetails.customerId != null && <div><dt>{t("cashbox.dailyTransactions.details.customer")}</dt><dd>#{saleDetails.customerId}</dd></div>}
              {saleDetails.agentId && <div><dt>{t("cashbox.dailyTransactions.details.agent")}</dt><dd>{saleDetails.agentId}</dd></div>}
              {saleDetails.agentContractId && <div><dt>{t("cashbox.dailyTransactions.details.agentContract")}</dt><dd>{saleDetails.agentContractId}</dd></div>}
              <div>
                <dt>{t("cashbox.dailyTransactions.details.saleType")}</dt>
                <dd>{saleDetails.isAgentCredit
                  ? t("cashbox.dailyTransactions.details.agentCredit")
                  : t("cashbox.dailyTransactions.details.regularSale")}</dd>
              </div>
              {saleDetails.agentProductTermsVersion != null && (
                <div><dt>{t("cashbox.dailyTransactions.details.agentTermsVersion")}</dt><dd>{saleDetails.agentProductTermsVersion}</dd></div>
              )}
              {saleDetails.agentContractDiscountPercent != null && (
                <div><dt>{t("cashbox.dailyTransactions.details.agentDiscountPercent")}</dt><dd>{saleDetails.agentContractDiscountPercent}%</dd></div>
              )}
            </dl>

            <section className={styles.detailPayments} aria-label={t("cashbox.dailyTransactions.details.paymentBreakdown")}>
              <h3>{t("cashbox.dailyTransactions.details.paymentBreakdown")}</h3>
              <div><span>{t("cashbox.dailyTransactions.details.subtotal")}</span><strong>{formatMoney(saleDetails.subtotal)}</strong></div>
              <div><span>{t("cashbox.dailyTransactions.details.discount")}</span><strong>{formatMoney(saleDetails.discountAmount)}</strong></div>
              <div><span>{t("cashbox.dailyTransactions.payment.cash")}</span><strong>{formatMoney(saleDetails.cashPaid)}</strong></div>
              <div><span>{t("cashbox.dailyTransactions.payment.nonCash")}</span><strong>{formatMoney(saleDetails.nonCashPaid)}</strong></div>
              {saleDetails.nonCashPaymentReference && <div><span>{t("cashbox.dailyTransactions.details.paymentReference")}</span><strong>{saleDetails.nonCashPaymentReference}</strong></div>}
              <div><span>{t("cashbox.dailyTransactions.details.change")}</span><strong>{formatMoney(saleDetails.changeAmount)}</strong></div>
              <div className={styles.detailGrandTotal}><span>{t("cashbox.dailyTransactions.details.total")}</span><strong>{formatMoney(saleDetails.totalAmount)}</strong></div>
            </section>

            <section className={styles.detailItems} aria-label={t("cashbox.dailyTransactions.details.items")}>
              <h3>{t("cashbox.dailyTransactions.details.items")}</h3>
              {(saleDetails.items ?? []).length ? (
                <div className={styles.detailItemsTableWrap}>
                  <Table className={styles.detailItemsTable}>
                    <TableHeader>
                      <TableRow>
                        <TableCell asHeader>{t("cashbox.dailyTransactions.details.product")}</TableCell>
                        <TableCell asHeader>{t("cashbox.dailyTransactions.details.quantity")}</TableCell>
                        <TableCell asHeader>{t("cashbox.dailyTransactions.details.unitPrice")}</TableCell>
                        <TableCell asHeader>{t("cashbox.dailyTransactions.details.originalPrice")}</TableCell>
                        <TableCell asHeader>{t("cashbox.dailyTransactions.details.lineTotal")}</TableCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(saleDetails.items ?? []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>{item.productCode || item.productSku || `#${item.productId}`}</TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{formatMoney(item.unitPrice)}</TableCell>
                          <TableCell>{formatMoney(item.originalUnitPrice)}</TableCell>
                          <TableCell>{formatMoney(item.lineTotal)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className={styles.emptyItems}>{t("cashbox.dailyTransactions.details.noItems")}</div>
              )}
            </section>
          </div>
        ) : (
          <div className={styles.detailState}>{t("cashbox.dailyTransactions.details.empty")}</div>
        )}
      </Modal>
    </section>
  );
};
