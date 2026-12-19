import { ClipboardList, Cpu, Link2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import styles from "../ProgrammerPortal.module.css";

type EcuWorkspaceTab = "workflow" | "newEcu" | "myEcus" | "vehicleLinks";

type ProgrammerEcuWorkspaceTabsProps = {
  activeTab: EcuWorkspaceTab;
  pendingRequestCount: number;
  activeVehicleLinkCount: number;
  onChange: (tab: EcuWorkspaceTab) => void;
};

export const ProgrammerEcuWorkspaceTabs = ({
  activeTab,
  pendingRequestCount,
  activeVehicleLinkCount,
  onChange,
}: ProgrammerEcuWorkspaceTabsProps) => {
  const { t } = useTranslation();

  return (
    <div className={styles.ecuWorkspaceTabs} role="tablist">
      <button type="button" role="tab" aria-selected={activeTab === "workflow"} className={activeTab === "workflow" ? styles.ecuWorkspaceTabActive : ""} onClick={() => onChange("workflow")}><Cpu size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.workflowTab")}</span></button>
      <button type="button" role="tab" aria-selected={activeTab === "newEcu"} className={activeTab === "newEcu" ? styles.ecuWorkspaceTabActive : ""} onClick={() => onChange("newEcu")}><Plus size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.newEcuTab")}</span></button>
      <button type="button" role="tab" aria-selected={activeTab === "myEcus"} className={activeTab === "myEcus" ? styles.ecuWorkspaceTabActive : ""} onClick={() => onChange("myEcus")}><ClipboardList size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.myProposals")}</span>{pendingRequestCount > 0 && <span className={styles.ecuTabCount}>{pendingRequestCount}</span>}</button>
      <button type="button" role="tab" aria-selected={activeTab === "vehicleLinks"} className={activeTab === "vehicleLinks" ? styles.ecuWorkspaceTabActive : ""} onClick={() => onChange("vehicleLinks")}><Link2 size={16} aria-hidden="true" /><span>{t("programmerPortal.ecu.vehicleLinksTab")}</span>{activeVehicleLinkCount > 0 && <span className={styles.ecuTabCount}>{activeVehicleLinkCount}</span>}</button>
    </div>
  );
};
