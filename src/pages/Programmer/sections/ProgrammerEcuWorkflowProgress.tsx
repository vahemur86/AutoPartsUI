import { useTranslation } from "react-i18next";
import styles from "../ProgrammerPortal.module.css";

type EcuWorkflowStep = 1 | 2;

type ProgrammerEcuWorkflowProgressProps = {
  activeStep: EcuWorkflowStep;
  onChange: (step: EcuWorkflowStep) => void;
};

export const ProgrammerEcuWorkflowProgress = ({ activeStep, onChange }: ProgrammerEcuWorkflowProgressProps) => {
  const { t } = useTranslation();

  return (
    <div className={styles.wizardProgress}>
      {[1, 2].map((step) => (
        <button key={step} type="button" className={`${styles.wizardStep} ${activeStep === step ? styles.wizardStepActive : ""} ${activeStep > step ? styles.wizardStepComplete : ""}`} onClick={() => onChange(step as EcuWorkflowStep)}>
          <span>{activeStep > step ? "✓" : step}</span>
          <strong>{step === 1 ? t("programmerPortal.vehicle.title") : t("programmerPortal.ecu.chooseEcu")}</strong>
        </button>
      ))}
    </div>
  );
};
