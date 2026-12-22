import { useTranslation } from "react-i18next";
import { Button, Select } from "@/ui-kit";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import type { EcuDto } from "@/types/ecu";
import styles from "../ProgrammerPortal.module.css";

type Props = {
  isLoading: boolean; ecus: EcuDto[]; selectedEcuId: string; selectableCount: number; pendingCount: number; selectedVehicleCount: number; approvedLinkCount: number; isSaving: boolean;
  onEcuChange: (value: string) => void; onLink: () => void; onPrevious: () => void;
};

export const ProgrammerEcuSelectionStep = (p: Props) => {
  const { t } = useTranslation();
  return <article className={`${styles.panel} ${styles.ecuStep}`}><div className={styles.ecuStepHeader}><span>2</span><div><h3>{t("programmerPortal.ecu.chooseEcu")}</h3><p>{t("programmerPortal.ecu.chooseEcuHint")}</p></div></div>
    {p.isLoading && <div className={styles.lookupLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div>}
    <div className={styles.ecuStepForm}><Select label={t("programmerPortal.ecu.existing")} value={p.selectedEcuId} onChange={(e) => p.onEcuChange(e.target.value)} searchable><option value="">{t("common.select")}</option>{p.ecus.map((ecu) => { const selectable = ecu.approvalStatus === 1 && ecu.isActive; const status = ecu.approvalStatus === 0 ? t("programmerPortal.ecu.statusPending") : ecu.approvalStatus === 2 ? t("programmerPortal.ecu.statusRejected") : !ecu.isActive ? t("programmerPortal.ecu.statusInactive") : ""; return <option key={ecu.id} value={ecu.id} disabled={!selectable}>{ecu.manufacturer} {ecu.model} {ecu.hardwareNumber ? `HW:${ecu.hardwareNumber}` : ""} {ecu.softwareNumber ? `SW:${ecu.softwareNumber}` : ""}{status ? ` (${status})` : ""}</option>; })}</Select>{p.selectableCount === 0 && <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.noApprovedEcus")}</div>}{p.pendingCount > 0 && <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.pendingEcuCount", { count: p.pendingCount })}</div>}<div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.selectedVehicleCount", { count: p.selectedVehicleCount })}</div><div className={styles.actions}><Button variant="secondary" onClick={p.onLink} disabled={p.isSaving || p.selectedVehicleCount === 0 || !p.selectedEcuId}>{t("programmerPortal.ecu.linkEcuToSelected")}</Button></div>{p.selectedEcuId && <div className={styles.bulkSelectionHint}>{t("programmerPortal.ecu.ecuApprovalProgress", { approved: p.approvedLinkCount, total: p.selectedVehicleCount })}</div>}</div>
     <div className={styles.wizardActions}><Button variant="secondary" onClick={p.onPrevious}>{t("common.previous")}</Button></div>
  </article>;
};
