import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import {
  approveEcu,
  approveEcuProgrammerPricing,
  approveVehicleEcuLink,
  approveVehicleEcuService,
  getAllEcuPricing,
  getAllVehicleEcuLinks,
  getAllVehicleEcuServices,
  rejectEcu,
  rejectVehicleEcuLink,
  rejectVehicleEcuService,
  rejectEcuProgrammerPricing,
  searchEcus,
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
} from "@/ui-kit";

import styles from "@/components/settings/ProgrammingPricingAdmin/ProgrammingPricingAdmin.module.css";

export const EcuManagementAdmin = () => {
  const { t } = useTranslation();
  const [ecus, setEcus] = useState<EcuDto[]>([]);
  const [pricing, setPricing] = useState<EcuProgrammerPricingDto[]>([]);
  const [vehicleLinks, setVehicleLinks] = useState<VehicleEcuDto[]>([]);
  const [serviceLinks, setServiceLinks] = useState<VehicleEcuServiceDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [ecuRejectId, setEcuRejectId] = useState<number | null>(null);
  const [ecuRejectReason, setEcuRejectReason] = useState("");
  const [pricingRejectId, setPricingRejectId] = useState<number | null>(null);
  const [pricingRejectReason, setPricingRejectReason] = useState("");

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

  const handleApproveServiceLink = async (id: number) => {
    setIsLoading(true);
    try {
      await approveVehicleEcuService(id);
      await load();
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectServiceLink = async (id: number) => {
    const reason = window.prompt(t("ecuPage.messages.rejectReasonRequired"));
    if (!reason?.trim()) return;
    setIsLoading(true);
    try {
      await rejectVehicleEcuService(id, reason);
      await load();
    } finally {
      setIsLoading(false);
    }
  };

  const ecuStatus = (status: number) => ["Pending", "Approved", "Rejected", "Inactive"][status] ?? "-";
  const pricingStatus = (status: number) => ["Submitted", "Approved", "Rejected", "Inactive"][status] ?? "-";

  return (
    <section className={styles.wrapper}>
      <div className={styles.hero}>
        <div>
          <p className={styles.badge}>{t("ecuPage.admin.badge")}</p>
          <h2 className={styles.title}>{t("ecuPage.admin.title")}</h2>
          <p className={styles.subtitle}>{t("ecuPage.admin.subtitle")}</p>
        </div>
      </div>

      {isLoading ? <PrpServiceLoader /> : (
        <>
          <div className={styles.tablePanel}>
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
                {ecus.map((ecu) => (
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
          </div>

          <div className={styles.tablePanel}>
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
                {vehicleLinks.map((link) => (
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
          </div>

          <div className={styles.tablePanel}>
            <h3>{t("ecuPage.admin.serviceLinks")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell asHeader>{t("ecuPage.table.vehicle")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.ecu")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.service")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                  <TableCell asHeader>{t("common.actions")}</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {serviceLinks.map((link) => (
                  <TableRow key={link.id}>
                    <TableCell>{link.vehicleName || `Vehicle #${link.vehicleDefinitionId}`}</TableCell>
                    <TableCell>{link.ecuManufacturer} {link.ecuModel}</TableCell>
                    <TableCell>{link.serviceName}</TableCell>
                    <TableCell>{ecuStatus(link.approvalStatus)}</TableCell>
                    <TableCell>
                      {link.approvalStatus === 0 && (
                        <>
                          <Button size="small" variant="primary" onClick={() => void handleApproveServiceLink(link.id)}>{t("common.approve")}</Button>
                          <Button size="small" variant="secondary" onClick={() => void handleRejectServiceLink(link.id)}>{t("common.reject")}</Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className={styles.tablePanel}>
            <h3>{t("ecuPage.admin.pricingSubmissions")}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell asHeader>{t("ecuPage.table.programmer")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.ecu")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.service")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.programmerPrice")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.sellingPrice")}</TableCell>
                  <TableCell asHeader>{t("ecuPage.table.status")}</TableCell>
                  <TableCell asHeader>{t("common.actions")}</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pricing.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.programmerUsername}</TableCell>
                    <TableCell>{entry.ecuManufacturer} {entry.ecuModel}</TableCell>
                    <TableCell>{entry.serviceName}</TableCell>
                    <TableCell>{entry.programmerPrice.toFixed(2)} {entry.currency}</TableCell>
                    <TableCell>{entry.sellingPrice.toFixed(2)} {entry.currency}</TableCell>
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
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
};
