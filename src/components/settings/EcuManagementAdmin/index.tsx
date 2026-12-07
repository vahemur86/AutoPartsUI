import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { CarFront, Cpu, Link2, CircleDollarSign, Wrench } from "lucide-react";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import { ProgrammingPricingAdmin } from "@/components/settings/ProgrammingPricingAdmin";
import {
  approveEcu,
  approveEcuProgrammerPricing,
  approveVehicleEcuLink,
  getAllEcuPricing,
  getAllVehicleEcuLinks,
  getAllVehicleEcuServices,
  rejectEcu,
  rejectVehicleEcuLink,
  rejectEcuProgrammerPricing,
  searchEcus,
  updateEcuPricingSellingPrice,
} from "@/services/ecu";
import type {
  EcuDto,
  EcuProgrammerPricingDto,
  VehicleEcuDto,
  VehicleEcuServiceDto,
} from "@/types/ecu";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
  TextField,
  Tab,
  TabGroup,
} from "@/ui-kit";

import styles from "@/components/settings/ProgrammingPricingAdmin/ProgrammingPricingAdmin.module.css";

type EcuManagementAdminProps = {
  canUpdate: boolean;
};

type ProgrammerAdminSection = "ecus" | "vehicleLinks" | "serviceLinks" | "ecuPricing" | "programmerPricing";

export const EcuManagementAdmin = ({ canUpdate }: EcuManagementAdminProps) => {
  const { t } = useTranslation();
  const [ecus, setEcus] = useState<EcuDto[]>([]);
  const [pricing, setPricing] = useState<EcuProgrammerPricingDto[]>([]);
  const [vehicleLinks, setVehicleLinks] = useState<VehicleEcuDto[]>([]);
  const [serviceLinks, setServiceLinks] = useState<VehicleEcuServiceDto[]>([]);
  const [activeSection, setActiveSection] = useState<ProgrammerAdminSection>("ecus");
  const [isLoading, setIsLoading] = useState(false);
  const [ecuRejectId, setEcuRejectId] = useState<number | null>(null);
  const [ecuRejectReason, setEcuRejectReason] = useState("");
  const [pricingRejectId, setPricingRejectId] = useState<number | null>(null);
  const [pricingRejectReason, setPricingRejectReason] = useState("");
  const [searchText, setSearchText] = useState("");
  const [editingPricingId, setEditingPricingId] = useState<number | null>(null);
  const [editingSellingPrice, setEditingSellingPrice] = useState("");
  const [savingPricingId, setSavingPricingId] = useState<number | null>(null);

  const load = async () => {
    setIsLoading(true);
    try {
      const [ecuData, pricingData, vehicleLinkData, serviceLinkData] = await Promise.all([
        searchEcus(),
        getAllEcuPricing(),
        getAllVehicleEcuLinks(),
        getAllVehicleEcuServices(),
      ]);
      setEcus(ecuData);
      setPricing(pricingData);
      setVehicleLinks(vehicleLinkData);
      setServiceLinks(serviceLinkData);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleApproveEcu = async (id: number) => {
    setIsLoading(true);
    try {
      await approveEcu(id);
      await load();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.approveFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectEcu = async (id: number) => {
    if (!ecuRejectReason.trim()) {
      toast.error(t("ecuPage.messages.rejectReasonRequired"));
      return;
    }

    setIsLoading(true);
    try {
      await rejectEcu(id, ecuRejectReason);
      setEcuRejectId(null);
      setEcuRejectReason("");
      await load();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.rejectFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprovePricing = async (id: number) => {
    setIsLoading(true);
    try {
      await approveEcuProgrammerPricing(id);
      await load();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.approveFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectPricing = async (id: number) => {
    if (!pricingRejectReason.trim()) {
      toast.error(t("ecuPage.messages.rejectReasonRequired"));
      return;
    }

    setIsLoading(true);
    try {
      await rejectEcuProgrammerPricing(id, pricingRejectReason);
      setPricingRejectId(null);
      setPricingRejectReason("");
      await load();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.rejectFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveVehicleLink = async (id: number) => {
    setIsLoading(true);
    try {
      await approveVehicleEcuLink(id);
      await load();
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectVehicleLink = async (id: number) => {
    const reason = window.prompt(t("ecuPage.messages.rejectReasonRequired"));
    if (!reason?.trim()) return;
    setIsLoading(true);
    try {
      await rejectVehicleEcuLink(id, reason);
      await load();
    } finally {
      setIsLoading(false);
    }
  };

  const serviceLinkById = new Map(serviceLinks.map((link) => [link.id, link]));
  const query = searchText.trim().toLocaleLowerCase();
  const matchesQuery = (...values: Array<string | number | null | undefined>) =>
    !query || values.some((value) => String(value ?? "").toLocaleLowerCase().includes(query));
  const filteredEcus = ecus.filter((ecu) => matchesQuery(ecu.manufacturer, ecu.model, ecu.hardwareNumber, ecu.softwareNumber));
  const filteredVehicleLinks = vehicleLinks.filter((link) => matchesQuery(link.vehicleName, link.ecuManufacturer, link.ecuModel, link.hardwareNumber, link.softwareNumber));
  const filteredServiceLinks = serviceLinks.filter((link) => matchesQuery(link.vehicleName, link.ecuManufacturer, link.ecuModel, link.serviceName, link.hardwareNumber, link.softwareNumber));
  const filteredPricing = pricing.filter((entry) => {
    const serviceLink = serviceLinkById.get(entry.vehicleEcuServiceId);
    return matchesQuery(
      serviceLink?.vehicleName ?? `Vehicle #${entry.vehicleDefinitionId}`,
      entry.ecuManufacturer,
      entry.ecuModel,
      entry.hardwareNumber,
      entry.softwareNumber,
      entry.serviceName,
      entry.programmerUsername,
      entry.status,
    );
  });

  const startEditingSellingPrice = (entry: EcuProgrammerPricingDto) => {
    setEditingPricingId(entry.id);
    setEditingSellingPrice(String(entry.sellingPrice));
  };

  const cancelEditingSellingPrice = () => {
    setEditingPricingId(null);
    setEditingSellingPrice("");
  };

  const saveSellingPrice = async (id: number) => {
    const sellingPrice = Number(editingSellingPrice);
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      toast.error(t("ecuPage.messages.invalidSellingPrice"));
      return;
    }

    setSavingPricingId(id);
    try {
      const updated = await updateEcuPricingSellingPrice(id, sellingPrice);
      setPricing((current) => current.map((entry) => entry.id === id ? updated : entry));
      cancelEditingSellingPrice();
      toast.success(t("ecuPage.messages.sellingPriceUpdated"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("ecuPage.messages.sellingPriceUpdateFailed"));
    } finally {
      setSavingPricingId(null);
    }
  };

  const ecuStatus = (status: number) => [
    t("programmerPortal.ecu.statusPending"),
    t("programmerPortal.ecu.statusApproved"),
    t("programmerPortal.ecu.statusRejected"),
    t("programmerPortal.ecu.statusInactive"),
  ][status] ?? "-";
  const pricingStatus = (status: number) => [
    t("ecuPage.statusSubmitted"),
    t("programmerPortal.ecu.statusApproved"),
    t("programmerPortal.ecu.statusRejected"),
    t("programmerPortal.ecu.statusInactive"),
  ][status] ?? "-";

  return (
    <section className={styles.wrapper}>
      <div className={styles.hero}>
        <div>
          <p className={styles.badge}>{t("ecuPage.admin.badge")}</p>
          <h2 className={styles.title}>{t("ecuPage.admin.title")}</h2>
          <p className={styles.subtitle}>{t("ecuPage.admin.subtitle")}</p>
        </div>
      </div>

      <div className={styles.adminTabs}>
        <TabGroup>
          <Tab variant="segmented" active={activeSection === "ecus"} text={t("ecuPage.admin.ecuCatalog")} icon={<Cpu size={16} />} onClick={() => setActiveSection("ecus")} />
          <Tab variant="segmented" active={activeSection === "vehicleLinks"} text={t("ecuPage.admin.vehicleLinks")} icon={<CarFront size={16} />} onClick={() => setActiveSection("vehicleLinks")} />
          <Tab variant="segmented" active={activeSection === "serviceLinks"} text={t("ecuPage.admin.serviceLinks")} icon={<Link2 size={16} />} onClick={() => setActiveSection("serviceLinks")} />
          <Tab variant="segmented" active={activeSection === "ecuPricing"} text={t("ecuPage.admin.pricingSubmissions")} icon={<CircleDollarSign size={16} />} onClick={() => setActiveSection("ecuPricing")} />
          <Tab variant="segmented" active={activeSection === "programmerPricing"} text={t("ecuPage.admin.programmerPricing")} icon={<Wrench size={16} />} onClick={() => setActiveSection("programmerPricing")} />
        </TabGroup>
      </div>

      {activeSection !== "programmerPricing" && <div className={styles.filtersCard}>
        <TextField
          label={t("ecuPage.admin.search")}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder={t("ecuPage.admin.searchPlaceholder")}
        />
      </div>}

      {activeSection === "programmerPricing" ? (
        <ProgrammingPricingAdmin canUpdate={canUpdate} />
      ) : isLoading ? <PrpServiceLoader /> : (
        <>
          {activeSection === "ecus" && <div className={styles.tablePanel}>
            <h3>{t("ecuPage.admin.ecuCatalog")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell asHeader>{t("ecuPage.fields.manufacturer")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.fields.model")}</TableCell>
                  <TableCell asHeader>HW</TableCell>
                  <TableCell asHeader>SW</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                  <TableCell asHeader>{t("common.actions")}</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEcus.map((ecu) => (
                  <TableRow key={ecu.id}>
                    <TableCell>{ecu.manufacturer}</TableCell>
                    <TableCell>{ecu.model}</TableCell>
                    <TableCell>{ecu.hardwareNumber ?? "-"}</TableCell>
                    <TableCell>{ecu.softwareNumber ?? "-"}</TableCell>
                    <TableCell>{ecuStatus(ecu.approvalStatus)}</TableCell>
                    <TableCell>
                      {ecu.approvalStatus === 0 && (
                        ecuRejectId === ecu.id ? (
                          <>
                            <TextField value={ecuRejectReason} onChange={(event) => setEcuRejectReason(event.target.value)} />
                            <Button size="small" variant="secondary" onClick={() => void handleRejectEcu(ecu.id)}>{t("common.reject")}</Button>
                            <Button size="small" variant="secondary" onClick={() => setEcuRejectId(null)}>{t("common.cancel")}</Button>
                          </>
                        ) : (
                          <>
                            <Button size="small" variant="primary" onClick={() => void handleApproveEcu(ecu.id)}>{t("common.approve")}</Button>
                            <Button size="small" variant="secondary" onClick={() => setEcuRejectId(ecu.id)}>{t("common.reject")}</Button>
                          </>
                        )
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>}

          {activeSection === "vehicleLinks" && <div className={styles.tablePanel}>
            <h3>{t("ecuPage.admin.vehicleLinks")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell asHeader>{t("ecuPage.table.vehicle")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.ecu")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                  <TableCell asHeader>{t("common.actions")}</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredVehicleLinks.map((link) => (
                  <TableRow key={link.id}>
                    <TableCell>{link.vehicleName || `Vehicle #${link.vehicleDefinitionId}`}</TableCell>
                    <TableCell>{link.ecuManufacturer} {link.ecuModel}</TableCell>
                    <TableCell>{ecuStatus(link.approvalStatus)}</TableCell>
                    <TableCell>
                      {link.approvalStatus === 0 && (
                        <>
                          <Button size="small" variant="primary" onClick={() => void handleApproveVehicleLink(link.id)}>{t("common.approve")}</Button>
                          <Button size="small" variant="secondary" onClick={() => void handleRejectVehicleLink(link.id)}>{t("common.reject")}</Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>}

          {activeSection === "serviceLinks" && <div className={styles.tablePanel}>
            <h3>{t("ecuPage.admin.serviceLinks")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell asHeader>{t("ecuPage.table.vehicle")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.ecu")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.service")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredServiceLinks.map((link) => (
                  <TableRow key={link.id}>
                    <TableCell>{link.vehicleName || `Vehicle #${link.vehicleDefinitionId}`}</TableCell>
                    <TableCell>{link.ecuManufacturer} {link.ecuModel}</TableCell>
                    <TableCell>{link.serviceName}</TableCell>
                    <TableCell>{link.isActive ? t("common.active") : ecuStatus(link.approvalStatus)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>}

          {activeSection === "ecuPricing" && <div className={styles.tablePanel}>
            <h3>{t("ecuPage.admin.pricingSubmissions")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell asHeader>{t("ecuPage.table.vehicle")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.ecu")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.service")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.programmer")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.programmerPrice")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.sellingPrice")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.profit")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                  <TableCell asHeader>{t("common.actions")}</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPricing.map((entry) => {
                  const serviceLink = serviceLinkById.get(entry.vehicleEcuServiceId);
                  const isEditing = editingPricingId === entry.id;

                  return (
                    <TableRow key={entry.id}>
                      <TableCell>{serviceLink?.vehicleName || `Vehicle #${entry.vehicleDefinitionId}`}</TableCell>
                      <TableCell>
                        <div>{entry.ecuManufacturer} {entry.ecuModel}</div>
                        {(entry.hardwareNumber || entry.softwareNumber) && (
                          <small>{[entry.hardwareNumber, entry.softwareNumber].filter(Boolean).join(" · ")}</small>
                        )}
                      </TableCell>
                      <TableCell>{entry.serviceName}</TableCell>
                      <TableCell>{entry.programmerUsername}</TableCell>
                      <TableCell>{entry.programmerPrice.toFixed(2)} {entry.currency}</TableCell>
                      <TableCell>
                        {isEditing ? (
                          <div className={styles.priceEditControls}>
                            <TextField
                              type="number"
                              min="0"
                              step="0.01"
                              value={editingSellingPrice}
                              onChange={(event) => setEditingSellingPrice(event.target.value)}
                            />
                            <Button size="small" variant="primary" disabled={savingPricingId === entry.id} onClick={() => void saveSellingPrice(entry.id)}>
                              {t("common.save")}
                            </Button>
                            <Button size="small" variant="secondary" disabled={savingPricingId === entry.id} onClick={cancelEditingSellingPrice}>
                              {t("common.cancel")}
                            </Button>
                          </div>
                        ) : (
                          <div className={styles.priceDisplay}>
                            <span>{entry.sellingPrice.toFixed(2)} {entry.currency}</span>
                            {canUpdate && <Button size="small" variant="secondary" onClick={() => startEditingSellingPrice(entry)}>
                              {t("ecuPage.actions.editSellingPrice")}
                            </Button>}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className={styles.profitMetric}>
                        {(entry.sellingPrice - entry.programmerPrice).toFixed(2)} {entry.currency}
                      </TableCell>
                      <TableCell>{pricingStatus(entry.status)}</TableCell>
                      <TableCell>
                        {entry.status === 0 && (
                          pricingRejectId === entry.id ? (
                            <>
                              <TextField value={pricingRejectReason} onChange={(event) => setPricingRejectReason(event.target.value)} />
                              <Button size="small" variant="secondary" onClick={() => void handleRejectPricing(entry.id)}>{t("common.reject")}</Button>
                              <Button size="small" variant="secondary" onClick={() => setPricingRejectId(null)}>{t("common.cancel")}</Button>
                            </>
                          ) : (
                            <>
                              <Button size="small" variant="primary" onClick={() => void handleApprovePricing(entry.id)}>{t("common.approve")}</Button>
                              <Button size="small" variant="secondary" onClick={() => setPricingRejectId(entry.id)}>{t("common.reject")}</Button>
                            </>
                          )
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>}
        </>
      )}
    </section>
  );
};
