import { ClipboardList, Pencil, Plus, ShoppingCart, UserPlus, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, TextField } from "@/ui-kit";
import type { ProgrammerAgentAssignment } from "@/services/programmerAgentAssignments";
import styles from "../ProgrammerPortal.module.css";

type ProgrammerAgentsSectionProps = {
  agents: ProgrammerAgentAssignment[];
  search: string;
  onSearchChange: (value: string) => void;
  onCreate: () => void;
  onViewOrders: (agent: ProgrammerAgentAssignment) => void;
  onCreateOrder: (agent: ProgrammerAgentAssignment) => void;
  onEdit: (agent: ProgrammerAgentAssignment) => void;
};

export const ProgrammerAgentsSection = ({
  agents,
  search,
  onSearchChange,
  onCreate,
  onViewOrders,
  onCreateOrder,
  onEdit,
}: ProgrammerAgentsSectionProps) => {
  const { t } = useTranslation();
  const normalizedSearch = search.trim().toLowerCase();
  const filteredAgents = agents.filter((agent) => {
    if (!normalizedSearch) return true;
    return `${agent.firstName ?? ""} ${agent.lastName ?? ""}`.toLowerCase().includes(normalizedSearch)
      || (agent.phone ?? "").includes(search)
      || (agent.email ?? "").toLowerCase().includes(normalizedSearch)
      || agent.agentCode.toLowerCase().includes(normalizedSearch);
  });

  return (
    <div className={`${styles.agentsWorkspace} ${styles.agentsAccent}`}>
      <article className={`${styles.panel} ${styles.agentListPanel}`}>
        <div className={styles.agentListHeader}>
          <div className={styles.agentListTitle}>
            <h3>{t("programmerPortal.agents.list")}</h3>
            <span>{t("programmerPortal.agents.agentCount", { count: agents.length })}</span>
          </div>
          <div className={styles.agentListToolbar}>
            <TextField className={styles.agentSearchField} value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder={t("programmerPortal.agents.search")} aria-label={t("programmerPortal.agents.search")} />
            <Button className={styles.agentAddButton} variant="primary" onClick={onCreate}><Plus size={17} />{t("programmerPortal.agents.createButton")}</Button>
          </div>
        </div>
        {filteredAgents.length === 0 ? (
          <div className={styles.agentEmptyState}>
            <div className={styles.agentEmptyIcon}><Users size={24} /></div>
            <strong>{t(search.trim() ? "programmerPortal.agents.noSearchResults" : "programmerPortal.agents.noAgents")}</strong>
            {!search.trim() && <Button variant="secondary" onClick={onCreate}><UserPlus size={15} />{t("programmerPortal.agents.createButton")}</Button>}
          </div>
        ) : (
          <div className={styles.agentGrid}>{filteredAgents.map((agent) => {
            const fullName = `${agent.firstName ?? ""} ${agent.lastName ?? ""}`.trim();
            return (
              <article className={styles.agentCard} key={agent.id}>
                <div className={styles.agentCardHeader}>
                  <div className={styles.agentAvatar}>{fullName.slice(0, 2).toUpperCase() || <UserPlus size={18} />}</div>
                  <div className={styles.agentCardIdentity}><strong>{fullName}</strong><span>{agent.phone || "—"}</span></div>
                  <span className={`${styles.agentStatus} ${agent.isActive ? styles.agentStatusActive : styles.agentStatusInactive}`}><span />{t(agent.isActive ? "common.active" : "common.inactive")}</span>
                </div>
                <div className={styles.agentCardDetails}>
                  <div><span>{t("programmerPortal.agents.code")}</span><strong>{agent.agentCode}</strong></div>
                  <div><span>{t("programmerPortal.agents.type", { defaultValue: "Programmer agent type" })}</span><strong>{agent.programmerAgentTypeName || "—"}</strong></div>
                  {agent.email && <div><span>{t("programmerPortal.agents.email")}</span><strong title={agent.email}>{agent.email}</strong></div>}
                </div>
                <div className={styles.agentCardActions}>
                  <Button size="small" variant="secondary" onClick={() => onViewOrders(agent)}><ClipboardList size={15} />{t("programmerPortal.agents.viewOrders")}</Button>
                  <Button size="small" variant="secondary" onClick={() => onCreateOrder(agent)}><ShoppingCart size={15} />{t("programmerPortal.agents.createOrder")}</Button>
                  <Button size="small" variant="secondary" onClick={() => onEdit(agent)}><Pencil size={15} />{t("programmerPortal.agents.edit", { defaultValue: "Edit" })}</Button>
                </div>
              </article>
            );
          })}</div>
        )}
      </article>
    </div>
  );
};
