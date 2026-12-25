import { useEffect, useMemo, useState } from "react";
import { RefreshCw, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import type { VehicleEcuServiceDto } from "@/types/ecu";
import { programmerServiceOrdersService, type ProgrammerCustomer } from "@/services/programmerServiceOrders";
import type { ProgrammerServiceOrder } from "@/types/programmerServiceOrders";
import styles from "../ProgrammerServiceOrders.module.css";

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
  const [isSaving, setIsSaving] = useState(false);

  const customerOrders = useMemo(() => orders.filter((order) => order.agentId === null), [orders]);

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

  useEffect(() => { void load(); }, []);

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
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("programmerPortal.customerOrders.createFailed", { defaultValue: "Failed to create customer order." }));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <div><h3>{t("programmerPortal.customerOrders.createTitle", { defaultValue: "Create customer order" })}</h3><p>{t("programmerPortal.customerOrders.createDescription", { defaultValue: "Keep your personal customer list and create orders without selecting an Agent." })}</p></div>
          <button type="button" className={styles.iconButton} onClick={() => void load()}><RefreshCw size={17} /></button>
        </div>
        <div className={styles.orderComposer}>
          <label className={styles.formGroup}><span>{t("programmerPortal.customerOrders.customer", { defaultValue: "Customer" })}</span><select className={styles.formInput} value={customerId} onChange={(event) => selectCustomer(event.target.value)}><option value="">{t("programmerPortal.customerOrders.newCustomer", { defaultValue: "New customer" })}</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}</select></label>
          <label className={styles.formGroup}><span>{t("programmerPortal.customerOrders.name", { defaultValue: "Customer name" })}</span><input className={styles.formInput} value={name} onChange={(event) => { setName(event.target.value); setCustomerId(""); }} /></label>
          <label className={styles.formGroup}><span>{t("programmerPortal.customerOrders.phone", { defaultValue: "Phone" })}</span><input className={styles.formInput} value={phone} onChange={(event) => { setPhone(event.target.value); setCustomerId(""); }} /></label>
          <label className={styles.formGroup}><span>{t("programmerPortal.customerOrders.service", { defaultValue: "Service" })}</span><select className={styles.formInput} value={serviceId} onChange={(event) => setServiceId(event.target.value)}><option value="">{t("common.select", { defaultValue: "Select" })}</option>{serviceCatalog.filter((service) => service.isActive).map((service) => <option key={service.id} value={service.id}>{service.vehicleName} · {service.ecuManufacturer} {service.ecuModel} · {service.serviceName}</option>)}</select></label>
          <label className={styles.formGroup}><span>{t("programmerPortal.customerOrders.vin", { defaultValue: "VIN code" })}</span><input className={styles.formInput} value={vinCode} onChange={(event) => setVinCode(event.target.value.toUpperCase())} /></label>
          <label className={styles.formGroup}><span>{t("programmerPortal.customerOrders.notes", { defaultValue: "Notes" })}</span><textarea className={styles.formInput} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          <button type="button" className={styles.buttonPrimary} onClick={() => void createOrder()} disabled={isSaving}><UserPlus size={16} />{t("programmerPortal.customerOrders.create", { defaultValue: "Create customer order" })}</button>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeading}><div><h3>{t("programmerPortal.customerOrders.customersTitle", { defaultValue: "My customers" })}</h3><p>{customers.length} {t("programmerPortal.customerOrders.customersCount", { defaultValue: "saved customers" })}</p></div></div>
        <div className={styles.orderList}>{customerOrders.map((order) => <article className={styles.orderCard} key={order.id}><div className={styles.orderHeading}><strong>{order.customerName || "—"}</strong><span className={styles.status}>{order.status === 3 ? t("programmerServiceOrders.statusCompleted", { defaultValue: "Completed" }) : t("programmerServiceOrders.statusConfirmed", { defaultValue: "Confirmed" })}</span></div><div className={styles.orderDetails}><div><dt>{t("programmerPortal.customerOrders.phone", { defaultValue: "Phone" })}</dt><dd>{order.customerPhone || "—"}</dd></div><div><dt>{t("programmerPortal.customerOrders.vin", { defaultValue: "VIN code" })}</dt><dd>{order.vinCode || "—"}</dd></div><div><dt>{t("programmerServiceOrders.service", { defaultValue: "Service" })}</dt><dd>{order.serviceName || "—"}</dd></div><div><dt>{t("programmerPortal.customerOrders.notes", { defaultValue: "Notes" })}</dt><dd>{order.notes || "—"}</dd></div></div></article>)}{customerOrders.length === 0 && <p className={styles.emptyState}>{t("programmerPortal.customerOrders.empty", { defaultValue: "No customer orders yet." })}</p>}</div>
      </section>
    </div>
  );
};