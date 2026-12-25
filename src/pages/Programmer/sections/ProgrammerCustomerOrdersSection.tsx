import { useEffect, useMemo, useRef, useState } from "react";
import { CarFront, Check, ChevronDown, ClipboardList, CreditCard, Phone, Plus, RefreshCw, Search, UserPlus, Users, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import type { VehicleEcuServiceDto } from "@/types/ecu";
import { programmerServiceOrdersService, type ProgrammerCustomer } from "@/services/programmerServiceOrders";
import type { ProgrammerServiceOrder } from "@/types/programmerServiceOrders";
import styles from "../ProgrammerPortal.module.css";

type Props = { serviceCatalog: VehicleEcuServiceDto[] };

export const ProgrammerCustomerOrdersSection = ({ serviceCatalog }: Props) => {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState<ProgrammerCustomer[]>([]);
  const [orders, setOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [vinCode, setVinCode] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");
  const [isServiceMenuOpen, setIsServiceMenuOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentOrderId, setPaymentOrderId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<0 | 1>(0);
  const [paymentComment, setPaymentComment] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<"orders" | "debts">("orders");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const servicePickerRef = useRef<HTMLDivElement>(null);

  const customerOrders = useMemo(() => orders.filter((order) => order.agentId === null), [orders]);
  const activeServices = useMemo(() => serviceCatalog.filter((service) => service.isActive), [serviceCatalog]);
  const filteredServices = useMemo(() => {
    const query = serviceSearch.trim().toLocaleLowerCase();
    if (!query) return activeServices;
    return activeServices.filter((service) => `${service.vehicleName} ${service.ecuManufacturer} ${service.ecuModel} ${service.serviceName}`.toLocaleLowerCase().includes(query));
  }, [activeServices, serviceSearch]);
  const selectedService = activeServices.find((service) => String(service.id) === serviceId);
  const serviceLabel = selectedService ? `${selectedService.vehicleName} · ${selectedService.ecuManufacturer} ${selectedService.ecuModel} · ${selectedService.serviceName}` : "";
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredCustomerOrders = useMemo(() => customerOrders.filter((order) => !normalizedSearch || `${order.customerName ?? ""} ${order.customerPhone ?? ""} ${order.vinCode ?? ""} ${order.serviceName ?? ""}`.toLocaleLowerCase().includes(normalizedSearch)), [customerOrders, normalizedSearch]);
  const customerDebts = useMemo(() => {
    const debts = new Map<string, { name: string; phone: string; balance: number; orders: number }>();
    customerOrders.filter((order) => order.balanceAmd > 0).forEach((order) => {
      const key = order.programmerCustomerId ?? order.customerPhone ?? order.id;
      const current = debts.get(key) ?? { name: order.customerName ?? "—", phone: order.customerPhone ?? "—", balance: 0, orders: 0 };
      current.balance += order.balanceAmd;
      current.orders += 1;
      debts.set(key, current);
    });
    return Array.from(debts.values()).sort((left, right) => right.balance - left.balance);
  }, [customerOrders]);
  const totalCustomerDebt = customerDebts.reduce((sum, customer) => sum + customer.balance, 0);

  const load = async () => {
    try {
      const [customerList, orderPage] = await Promise.all([
        programmerServiceOrdersService.getProgrammerCustomers(),
        programmerServiceOrdersService.getForProgrammer(undefined, undefined, 1, 100),
      ]);
      setCustomers(customerList);
      setOrders(orderPage.results);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.customerOrders.loadFailed", { defaultValue: "Failed to load customer orders." }));
    }
  };

  const submitPayment = async (order: ProgrammerServiceOrder) => {
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > order.balanceAmd) {
      toast.error(t("programmerPortal.customerOrders.paymentAmountInvalid", { defaultValue: "Enter an amount within the outstanding balance." }));
      return;
    }
    try {
      setIsPaying(true);
      await programmerServiceOrdersService.submitProgrammerPayment({ amountAmd: amount, method: paymentMethod, paymentDate: new Date().toISOString(), receiptReference: null, comment: paymentComment.trim() || null, agentId: null, orderId: order.id });
      toast.success(t("programmerPortal.customerOrders.paymentCreated", { defaultValue: "Payment recorded successfully." }));
      setPaymentOrderId(null);
      setPaymentAmount("");
      setPaymentComment("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.customerOrders.paymentFailed", { defaultValue: "Failed to record payment." }));
    } finally {
      setIsPaying(false);
    }
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if (servicePickerRef.current && !servicePickerRef.current.contains(event.target as Node)) setIsServiceMenuOpen(false);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);

  const selectCustomer = (value: string) => {
    setCustomerId(value);
    const customer = customers.find((item) => item.id === value);
    setName(customer?.name ?? "");
    setPhone(customer?.phone ?? "");
    setNotes(customer?.notes ?? "");
  };

  const createOrder = async () => {
    if (!serviceId || !vinCode.trim() || !name.trim() || !phone.trim()) {
      toast.error(t("programmerPortal.customerOrders.required", { defaultValue: "Enter customer name, phone, service and VIN." }));
      return;
    }
    try {
      setIsSaving(true);
      await programmerServiceOrdersService.createCustomerOrder({
        customerId: customerId || null,
        customerName: customerId ? null : name.trim(),
        customerPhone: customerId ? null : phone.trim(),
        vehicleEcuServiceId: Number(serviceId),
        vinCode: vinCode.trim().toUpperCase(),
        notes: notes.trim() || null,
      });
      toast.success(t("programmerPortal.customerOrders.created", { defaultValue: "Customer order created." }));
      setServiceId("");
      setVinCode("");
      setCustomerId("");
      setName("");
      setPhone("");
      setNotes("");
      setServiceSearch("");
      setIsServiceMenuOpen(false);
      setIsDrawerOpen(false);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.customerOrders.createFailed", { defaultValue: "Failed to create customer order." }));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.customerOrdersWorkspace}>
      <section className={`${styles.panel} ${styles.customerOrdersHero}`}>
        <div className={styles.customerOrdersHeroCopy}><span className={styles.eyebrow}>{t("programmerPortal.customerOrders.eyebrow", { defaultValue: "Customer workspace" })}</span><h3>{t("programmerPortal.customerOrders.title", { defaultValue: "My customer orders" })}</h3></div>
        <div className={styles.customerOrdersHeroVisual}><Users size={21} /><strong>{customers.length}</strong><span>{t("programmerPortal.customerOrders.customersCount", { defaultValue: "saved customers" })}</span></div>
      </section>

      <nav className={styles.customerOrdersTabs} aria-label={t("programmerPortal.customerOrders.title", { defaultValue: "Customer workspace" })}><button type="button" className={activeWorkspaceTab === "orders" ? styles.customerOrdersTabActive : undefined} onClick={() => setActiveWorkspaceTab("orders")}><ClipboardList size={15} />{t("programmerPortal.customerOrders.ordersTab", { defaultValue: "Orders" })}<span>{customerOrders.length}</span></button><button type="button" className={activeWorkspaceTab === "debts" ? styles.customerOrdersTabActive : undefined} onClick={() => setActiveWorkspaceTab("debts")}><CreditCard size={15} />{t("programmerPortal.customerOrders.debtsTab", { defaultValue: "Debts" })}<span>{customerDebts.length}</span></button></nav>

      {activeWorkspaceTab === "debts" && <section className={`${styles.panel} ${styles.customerDebtPanel}`}>
        <div className={styles.customerDebtHeader}><div><span className={styles.eyebrow}>{t("programmerPortal.customerOrders.debtEyebrow", { defaultValue: "Payment follow-up" })}</span><h3>{t("programmerPortal.customerOrders.debtTitle", { defaultValue: "Customers who owe me" })}</h3><p>{t("programmerPortal.customerOrders.debtDescription", { defaultValue: "See outstanding balances and follow up with customers." })}</p></div><strong>{totalCustomerDebt.toLocaleString()} AMD</strong></div>
        {customerDebts.length === 0 ? <div className={styles.customerDebtEmpty}>{t("programmerPortal.customerOrders.noDebts", { defaultValue: "No outstanding customer balances." })}</div> : <div className={styles.customerDebtList}>{customerDebts.map((customer) => <div className={styles.customerDebtRow} key={`${customer.name}-${customer.phone}`}><div><strong>{customer.name}</strong><span>{customer.phone} · {customer.orders} {t("programmerPortal.customerOrders.ordersShort", { defaultValue: "orders" })}</span></div><b>{customer.balance.toLocaleString()} AMD</b></div>)}</div>}
      </section>}

      {activeWorkspaceTab === "orders" && <section className={styles.customerOrdersToolbar}><div><h3>{t("programmerPortal.customerOrders.ordersTitle", { defaultValue: "Customer orders" })}</h3><span>{filteredCustomerOrders.length} {t("programmerPortal.customerOrders.ordersCount", { defaultValue: "orders" })}</span></div><div className={styles.customerOrdersToolbarActions}><div className={styles.customerOrdersSearch}><Search size={16} /><input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={t("programmerPortal.customerOrders.searchPlaceholder", { defaultValue: "Search by name, phone or VIN..." })} /></div><button type="button" className={styles.iconButton} onClick={() => void load()} aria-label={t("common.refresh", { defaultValue: "Refresh" })}><RefreshCw size={17} /></button><button type="button" className={styles.buttonPrimary} onClick={() => setIsDrawerOpen(true)}><Plus size={16} />{t("programmerPortal.customerOrders.create", { defaultValue: "Create customer order" })}</button></div></section>}

      {activeWorkspaceTab === "orders" && <section className={styles.customerOrdersGrid}>
        {filteredCustomerOrders.map((order) => {
          const isExpanded = expandedOrderId === order.id || paymentOrderId === order.id;
          return <article className={`${styles.customerOrderCard} ${isExpanded ? styles.customerOrderCardExpanded : ""}`} key={order.id}>
            <div className={styles.customerOrderCardTop}>
              <div className={styles.customerOrderAvatar}><UserPlus size={19} /></div>
              <div><strong>{order.customerName || "—"}</strong><span><Phone size={13} />{order.customerPhone || "—"}</span></div>
              <span className={styles.customerOrderStatus}>{order.status === 3 ? t("programmerServiceOrders.statusCompleted", { defaultValue: "Completed" }) : t("programmerServiceOrders.statusConfirmed", { defaultValue: "Confirmed" })}</span>
              <button type="button" className={styles.customerOrderExpandButton} aria-expanded={isExpanded} aria-label={t("programmerPortal.customerOrders.toggleDetails", { defaultValue: "Show order details" })} onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}><ChevronDown size={17} /></button>
            </div>
            <div className={styles.customerOrderSummary}>
              <div><span>{t("programmerPortal.customerOrders.service", { defaultValue: "Service" })}</span><strong>{order.serviceName || "—"}</strong></div>
              <div><span>{t("programmerPortal.customerOrders.balance", { defaultValue: "Outstanding" })}</span><strong>{order.balanceAmd.toLocaleString()} {order.currency}</strong></div>
            </div>
            {isExpanded && <div className={styles.customerOrderDetails}>
              <div className={styles.customerOrderMeta}>
                <div><span>{t("programmerPortal.customerOrders.vin", { defaultValue: "VIN code" })}</span><strong>{order.vinCode || "—"}</strong></div>
                <div><span>{t("programmerPortal.customerOrders.price", { defaultValue: "Price" })}</span><strong>{order.programmerPriceSnapshot?.toLocaleString()} {order.currency}</strong></div>
                <div><span>{t("programmerPortal.customerOrders.paid", { defaultValue: "Paid" })}</span><strong>{order.paidAmountAmd.toLocaleString()} {order.currency}</strong></div>
              </div>
              {order.balanceAmd > 0 && <div className={styles.customerOrderPayment}>{paymentOrderId === order.id ? <><input type="number" min="0.01" max={order.balanceAmd} step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} placeholder={t("programmerPortal.customerOrders.paymentAmount", { defaultValue: "Amount" })} /><select value={paymentMethod} onChange={(event) => setPaymentMethod(Number(event.target.value) as 0 | 1)}><option value={0}>{t("programmerPortal.customerOrders.cash", { defaultValue: "Cash" })}</option><option value={1}>{t("programmerPortal.customerOrders.bankTransfer", { defaultValue: "Bank transfer" })}</option></select><input value={paymentComment} onChange={(event) => setPaymentComment(event.target.value)} placeholder={t("programmerPortal.customerOrders.paymentComment", { defaultValue: "Payment note" })} /><button type="button" className={styles.buttonPrimary} onClick={() => void submitPayment(order)} disabled={isPaying}><CreditCard size={15} />{t("programmerPortal.customerOrders.savePayment", { defaultValue: "Save payment" })}</button></> : <button type="button" className={styles.buttonSecondary} onClick={() => { setPaymentOrderId(order.id); setExpandedOrderId(order.id); setPaymentAmount(String(order.balanceAmd)); }}><CreditCard size={15} />{t("programmerPortal.customerOrders.recordPayment", { defaultValue: "Record payment" })}</button>}</div>}
              <div className={styles.customerOrderFooter}><span><ClipboardList size={14} />{new Date(order.createdAt).toLocaleDateString()}</span><CarFront size={16} /></div>
            </div>}
          </article>;
        })}
        {filteredCustomerOrders.length === 0 && <div className={styles.customerOrdersEmpty}><ClipboardList size={34} /><strong>{searchQuery ? t("programmerPortal.customerOrders.noSearchResults", { defaultValue: "No matching orders" }) : t("programmerPortal.customerOrders.emptyTitle", { defaultValue: "No customer orders yet" })}</strong><span>{searchQuery ? t("programmerPortal.customerOrders.noSearchResultsDescription", { defaultValue: "Try another name, phone number or VIN." }) : t("programmerPortal.customerOrders.empty", { defaultValue: "Create your first customer order to see it here." })}</span><button type="button" className={styles.buttonPrimary} onClick={() => setIsDrawerOpen(true)}><Plus size={16} />{t("programmerPortal.customerOrders.create", { defaultValue: "Create customer order" })}</button></div>}
      </section>}

       {isDrawerOpen && <div className={styles.customerOrderDrawerBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setIsDrawerOpen(false); }}><aside className={styles.customerOrderDrawer} role="dialog" aria-modal="true" aria-labelledby="customer-order-title" onMouseDown={(event) => event.stopPropagation()}><div className={styles.agentDrawerHeader}><div className={styles.agentDrawerIcon}><UserPlus size={20} /></div><div className={styles.agentDrawerHeading}><span>{t("programmerPortal.customerOrders.eyebrow", { defaultValue: "Customer workspace" })}</span><h2 id="customer-order-title">{t("programmerPortal.customerOrders.createTitle", { defaultValue: "Create customer order" })}</h2></div><button type="button" className={styles.agentDrawerClose} onClick={() => setIsDrawerOpen(false)} disabled={isSaving}><X size={18} /></button></div><div className={styles.customerOrderDrawerBody}><p className={styles.agentDrawerDescription}>{t("programmerPortal.customerOrders.drawerDescription", { defaultValue: "Choose an existing customer or enter a new customer profile." })}</p><label className={styles.customerOrderField}><span>{t("programmerPortal.customerOrders.customer", { defaultValue: "Customer" })}</span><select value={customerId} onChange={(event) => selectCustomer(event.target.value)}><option value="">{t("programmerPortal.customerOrders.newCustomer", { defaultValue: "New customer" })}</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}</select></label><div className={styles.customerOrderFieldGrid}><label className={styles.customerOrderField}><span>{t("programmerPortal.customerOrders.name", { defaultValue: "Customer name" })}</span><input value={name} onChange={(event) => { setName(event.target.value); setCustomerId(""); }} /></label><label className={styles.customerOrderField}><span>{t("programmerPortal.customerOrders.phone", { defaultValue: "Phone" })}</span><input type="tel" value={phone} onChange={(event) => { setPhone(event.target.value); setCustomerId(""); }} /></label></div><div className={styles.customerOrderField} ref={servicePickerRef}><span>{t("programmerPortal.customerOrders.service", { defaultValue: "Service" })}</span><div className={styles.searchableSelect}><div className={styles.searchableSelectControl}><Search size={16} /><input value={isServiceMenuOpen ? serviceSearch : serviceLabel} placeholder={t("common.select", { defaultValue: "Search service..." })} onFocus={() => { setIsServiceMenuOpen(true); setServiceSearch(""); }} onChange={(event) => { setServiceSearch(event.target.value); setIsServiceMenuOpen(true); }} aria-expanded={isServiceMenuOpen} aria-controls="customer-service-options" /><button type="button" onClick={() => setIsServiceMenuOpen((open) => !open)} aria-label={t("common.select", { defaultValue: "Select service" })}><ChevronDown size={16} /></button></div>{isServiceMenuOpen && <div className={styles.searchableSelectMenu} id="customer-service-options" role="listbox">{filteredServices.map((service) => { const value = String(service.id); const label = `${service.vehicleName} · ${service.ecuManufacturer} ${service.ecuModel} · ${service.serviceName}`; return <button type="button" role="option" aria-selected={value === serviceId} className={styles.searchableSelectOption} key={service.id} onClick={() => { setServiceId(value); setServiceSearch(""); setIsServiceMenuOpen(false); }}><span>{label}</span>{value === serviceId && <Check size={15} />}</button>; })}{filteredServices.length === 0 && <span className={styles.searchableSelectEmpty}>{t("programmerPortal.customerOrders.noServices", { defaultValue: "No services found" })}</span>}</div>}</div></div><label className={styles.customerOrderField}><span>{t("programmerPortal.customerOrders.vin", { defaultValue: "VIN code" })}</span><input value={vinCode} onChange={(event) => setVinCode(event.target.value.toUpperCase())} /></label><label className={styles.customerOrderField}><span>{t("programmerPortal.customerOrders.notes", { defaultValue: "Notes" })}</span><textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} /></label></div><div className={styles.agentDrawerFooter}><button type="button" className={styles.buttonSecondary} onClick={() => setIsDrawerOpen(false)} disabled={isSaving}>{t("common.cancel", { defaultValue: "Cancel" })}</button><button type="button" className={styles.buttonPrimary} onClick={() => void createOrder()} disabled={isSaving}><Plus size={16} />{t("programmerPortal.customerOrders.create", { defaultValue: "Create customer order" })}</button></div></aside></div>}
    </div>
  );
};