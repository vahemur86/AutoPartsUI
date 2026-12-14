import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { Save, X } from "lucide-react";

import { SectionHeader } from "@/components/common";
import { TextField, Textarea } from "@/ui-kit";
import { agentsService } from "@/services/agents";
import { getApiErrorMessage } from "@/utils/getApiErrorMessage.util";
import type { AgentDto, UpdateAgentRequest } from "@/types/agents";
import styles from "./Agents.module.css";
import { AgentActionButton } from "./AgentActionButton";

const today = new Date().toISOString().slice(0, 10);

const getAgentFullName = (agent: AgentDto) => {
  const fullName = [agent.firstName, agent.lastName].filter(Boolean).join(" ");
  return fullName || agent.customer?.fullName || "—";
};

export const EditAgent = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [agent, setAgent] = useState<AgentDto | null>(null);
  const [form, setForm] = useState({ address: "", registrationDate: "", notes: "", hasStandardPortalAccess: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    void (async () => {
      try {
        const data = await agentsService.getAgent(id);
        setAgent(data);
        setForm({
          address: data.address || "",
          registrationDate: data.registrationDate.slice(0, 10),
          notes: data.notes || "",
          hasStandardPortalAccess: data.hasStandardPortalAccess,
        });
      } catch (error) {
        toast.error(getApiErrorMessage(error, t("agents.errors.loadFailed")));
        navigate("/agents");
      } finally {
        setIsLoading(false);
      }
    })();
  }, [id, navigate, t]);

  const handleSubmit = async () => {
    const nextErrors: Record<string, string> = {};
    if (!form.registrationDate) nextErrors.registrationDate = t("agents.validation.registrationRequired");
    if (form.registrationDate > today) nextErrors.registrationDate = t("agents.validation.registrationFuture");
    if (form.address.length > 500) nextErrors.address = t("agents.validation.addressTooLong", { defaultValue: "Address cannot exceed 500 characters" });
    if (form.notes.length > 1000) nextErrors.notes = t("agents.validation.notesTooLong", { defaultValue: "Notes cannot exceed 1000 characters" });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !agent) return;

    setIsSubmitting(true);
    try {
      const payload: UpdateAgentRequest = {
        firstName: agent.firstName ?? "",
        lastName: agent.lastName ?? "",
        phone: agent.phone ?? agent.customer?.phone ?? "",
        email: agent.email ?? agent.customer?.email ?? null,
        address: form.address.trim() || null,
        registrationDate: new Date(`${form.registrationDate}T00:00:00`).toISOString(),
        notes: form.notes.trim() || null,
        hasStandardPortalAccess: form.hasStandardPortalAccess,
      };
      await agentsService.updateAgent(agent.id, payload);
      toast.success(t("agents.messages.updated", { defaultValue: "Agent updated" }));
      navigate(`/agents/${agent.id}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, t("agents.errors.updateFailed", { defaultValue: "Failed to update agent" })));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className={styles.page}><SectionHeader title={t("agents.createTitle")} goBack /><div>{t("common.loading")}</div></div>;
  if (!agent) return null;

  return (
    <div className={styles.page}>
      <SectionHeader title={`${t("common.edit")} — ${agent.code}`} goBack />
      <div className={styles.formCard}>
        <div className={styles.formSection}>
          <h3>{t("agents.details.customerInformation", { defaultValue: "Customer Information" })}</h3>
          <div className={styles.selectedCustomer}>
            <strong>{getAgentFullName(agent)}</strong>
            <div>{t("agents.fields.phone")}: {agent.phone || agent.customer?.phone || "—"}</div>
            <div>{t("agents.fields.email")}: {agent.email || agent.customer?.email || "—"}</div>
            <div>{t("agents.fields.customerType", { defaultValue: "Customer Type" })}: {agent.customer?.customerType?.code || "—"}</div>
          </div>
        </div>
        <div className={styles.formSection}>
          <h3>{t("agents.sections.details", { defaultValue: "Agent Details" })}</h3>
          <div className={styles.fieldGroup}><TextField label={t("agents.fields.code")} value={agent.code} disabled /></div>
          <div className={styles.formGrid}>
            <TextField label={t("agents.fields.registrationDate")} value={form.registrationDate} onChange={(e) => setForm({ ...form, registrationDate: e.target.value })} type="date" max={today} error={!!errors.registrationDate} helperText={errors.registrationDate} />
            <TextField label={t("agents.fields.address")} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} error={!!errors.address} helperText={errors.address} maxLength={500} />
          </div>
          <Textarea label={t("agents.fields.notes")} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} error={!!errors.notes} helperText={errors.notes} maxLength={1000} rows={4} />
          <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 16, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={form.hasStandardPortalAccess}
              onChange={(event) => setForm({ ...form, hasStandardPortalAccess: event.target.checked })}
            />
            <span>
              <strong>{t("agents.portalAccess.enabled")}</strong>
              <small style={{ display: "block", marginTop: 4, opacity: 0.75 }}>
                {t("agents.portalAccess.description")}
              </small>
            </span>
          </label>
        </div>
        <div className={styles.formActions}>
          <AgentActionButton tone="secondary" icon={<X size={16} />} onClick={() => navigate(`/agents/${agent.id}`)}>
            {t("common.cancel")}
          </AgentActionButton>
          <AgentActionButton icon={<Save size={16} />} onClick={() => void handleSubmit()} disabled={isSubmitting}>
            {isSubmitting ? t("common.saving") : t("common.save")}
          </AgentActionButton>
        </div>
      </div>
    </div>
  );
};

export default EditAgent;
