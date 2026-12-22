import { BriefcaseBusiness, CircleDollarSign, Cpu } from "lucide-react";
import { useTranslation } from "react-i18next";
import styles from "../ProgrammerPortal.module.css";

type ProgrammerSettingsTabsProps = {
  activeTab: "ecu" | "pricing" | "agentTypes";
  onChange: (tab: "ecu" | "pricing" | "agentTypes") => void;
};

export const ProgrammerSettingsTabs = ({ activeTab, onChange }: ProgrammerSettingsTabsProps) => {
  const { t } = useTranslation();

  return (
    <div className={styles.settingsSectionTabs} role="tablist" aria-label={t("programmerPortal.settings.sections")}>
      <button type="button" role="tab" aria-selected={activeTab === "ecu"} className={activeTab === "ecu" ? styles.settingsSectionTabActive : ""} onClick={() => onChange("ecu")}>
        <Cpu size={16} aria-hidden="true" /><span>{t("programmerPortal.settings.ecuTab")}</span>
      </button>
      <button type="button" role="tab" aria-selected={activeTab === "pricing"} className={activeTab === "pricing" ? styles.settingsSectionTabActive : ""} onClick={() => onChange("pricing")}>
        <CircleDollarSign size={16} aria-hidden="true" /><span>{t("programmerPortal.settings.pricingTab")}</span>
      </button>
      <button type="button" role="tab" aria-selected={activeTab === "agentTypes"} className={activeTab === "agentTypes" ? styles.settingsSectionTabActive : ""} onClick={() => onChange("agentTypes")}>
        <BriefcaseBusiness size={16} aria-hidden="true" /><span>{t("programmerPortal.settings.agentTypesTab")}</span>
      </button>
    </div>
  );
};
