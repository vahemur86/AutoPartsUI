import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { Link2, Unlink } from "lucide-react";

import { SectionHeader } from "@/components/common";
import { agentsService } from "@/services/agents";
import { getUsers } from "@/services/users";
import { programmerAgentAssignmentsService, type ProgrammerAgentAssignment } from "@/services/programmerAgentAssignments";
import { programmerAgentTypesService, type ProgrammerAgentType } from "@/services/programmerAgentTypes";
import type { AgentDto } from "@/types/agents";
import type { User } from "@/types/users";
import { Button, Select } from "@/ui-kit";
import { getApiErrorMessage } from "@/utils/getApiErrorMessage.util";
import styles from "./ProgrammerAgentAssignments.module.css";

const getAgentName = (agent: AgentDto) =>
  [agent.firstName, agent.lastName].filter(Boolean).join(" ") || agent.customer?.fullName || agent.code;

export const ProgrammerAgentAssignments = () => {
  const { t } = useTranslation();
  const [agents, setAgents] = useState<AgentDto[]>([]);
  const [programmers, setProgrammers] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<ProgrammerAgentAssignment[]>([]);
  const [agentId, setAgentId] = useState("");
  const [programmerUserId, setProgrammerUserId] = useState("");
  const [programmerAgentTypeId, setProgrammerAgentTypeId] = useState("");
  const [programmerAgentTypes, setProgrammerAgentTypes] = useState<ProgrammerAgentType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [agentPage, userList, assignmentList] = await Promise.all([
        agentsService.getAgents({ page: 1, pageSize: 500 }),
        getUsers() as Promise<User[]>,
        programmerAgentAssignmentsService.getAll(),
      ]);
      setAgents(agentPage.results ?? []);
      setProgrammers(userList.filter((user) => user.role.toLowerCase() === "programmer" && user.isActive));
      setAssignments(assignmentList);
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, t("agents.programmerAssignments.loadFailed", { defaultValue: "Could not load programmer-agent assignments." })));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setProgrammerAgentTypeId("");
    if (!programmerUserId) {
      setProgrammerAgentTypes([]);
      return;
    }
    let active = true;
    void programmerAgentTypesService.getForProgrammer(Number(programmerUserId))
      .then((types) => {
        if (!active) return;
        const activeTypes = types.filter((type) => type.isActive);
        setProgrammerAgentTypes(activeTypes);
        setProgrammerAgentTypeId(activeTypes[0]?.id ?? "");
      })
      .catch((error: unknown) => toast.error(getApiErrorMessage(error, t("agents.programmerAssignments.loadFailed", { defaultValue: "Could not load programmer agent types." }))));
    return () => { active = false; };
  }, [programmerUserId, t]);

  const availableProgrammers = useMemo(() => programmers, [programmers]);

  const handleAssign = async () => {
    if (!agentId || !programmerUserId || !programmerAgentTypeId) return;
    setIsSaving(true);
    try {
      await programmerAgentAssignmentsService.assign(agentId, Number(programmerUserId), programmerAgentTypeId);
      toast.success(t("agents.programmerAssignments.assigned", { defaultValue: "Programmer agent linked." }));
      setAgentId("");
      setProgrammerUserId("");
      setProgrammerAgentTypeId("");
      await load();
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, t("agents.programmerAssignments.assignFailed", { defaultValue: "Could not link the agent." })));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setIsSaving(true);
    try {
      await programmerAgentAssignmentsService.deactivate(id);
      toast.success(t("agents.programmerAssignments.removed", { defaultValue: "Programmer link removed." }));
      await load();
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, t("agents.programmerAssignments.removeFailed", { defaultValue: "Could not remove the programmer link." })));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <SectionHeader title={t("agents.programmerAssignments.title", { defaultValue: "Programmer agents" })} goBack />
      <p className={styles.intro}>{t("agents.programmerAssignments.description", { defaultValue: "An agent may be shared by multiple programmers, and each programmer may have multiple active programmer agents." })}</p>

      <section className={styles.card} aria-labelledby="programmer-agent-link-title">
        <h2 id="programmer-agent-link-title">{t("agents.programmerAssignments.linkTitle", { defaultValue: "Assign an agent to a programmer" })}</h2>
        <div className={styles.form}>
          <Select label={t("agents.programmerAssignments.agent", { defaultValue: "Agent" })} value={agentId} onChange={(event) => setAgentId(event.target.value)} disabled={isLoading || isSaving}>
            <option value="">{t("common.select")}</option>
            {agents.filter((agent) => Number(agent.status) === 0).map((agent) => (
              <option key={agent.id} value={agent.id}>{getAgentName(agent)} · {agent.code}</option>
            ))}
          </Select>
          <Select label={t("agents.programmerAssignments.programmer", { defaultValue: "Programmer" })} value={programmerUserId} onChange={(event) => setProgrammerUserId(event.target.value)} disabled={isLoading || isSaving || availableProgrammers.length === 0}>
            <option value="">{t("common.select")}</option>
            {availableProgrammers.map((programmer) => <option key={programmer.id} value={programmer.id}>{programmer.username}</option>)}
          </Select>
          <Select label={t("agents.programmerAssignments.agentType", { defaultValue: "Programmer agent type" })} value={programmerAgentTypeId} onChange={(event) => setProgrammerAgentTypeId(event.target.value)} disabled={isLoading || isSaving || !programmerUserId || programmerAgentTypes.length === 0}>
            <option value="">{t("common.select")}</option>
            {programmerAgentTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
          </Select>
          <Button variant="primary" onClick={() => void handleAssign()} disabled={isLoading || isSaving || !agentId || !programmerUserId || !programmerAgentTypeId}>
            <Link2 size={16} />{t("agents.programmerAssignments.assign", { defaultValue: "Assign" })}
          </Button>
        </div>
      </section>

      <section className={styles.card} aria-labelledby="programmer-agent-list-title">
        <h2 id="programmer-agent-list-title">{t("agents.programmerAssignments.listTitle", { defaultValue: "Programmer-agent links" })}</h2>
        {isLoading ? <p className={styles.message}>{t("common.loading")}</p> : assignments.length === 0 ? (
          <p className={styles.message}>{t("agents.programmerAssignments.empty", { defaultValue: "No programmer-agent links yet." })}</p>
        ) : (
          <div className={styles.list}>
            {assignments.map((assignment) => (
              <article className={styles.row} key={assignment.id}>
                <div>
                  <strong>{[assignment.firstName, assignment.lastName].filter(Boolean).join(" ") || assignment.agentCode}</strong>
                  <span>{assignment.agentCode}{assignment.phone ? ` · ${assignment.phone}` : ""}</span>
                </div>
                <div>
                  <strong>{assignment.programmerUsername}</strong>
                  <span>{assignment.programmerAgentTypeName ? `${assignment.programmerAgentTypeName} · ` : ""}{assignment.isActive ? t("common.active") : t("common.inactive")}</span>
                </div>
                {assignment.isActive ? (
                  <Button size="small" variant="secondary" onClick={() => void handleDeactivate(assignment.id)} disabled={isSaving}>
                    <Unlink size={14} />{t("agents.programmerAssignments.remove", { defaultValue: "Unlink" })}
                  </Button>
                ) : <span className={styles.removed}>{assignment.deactivatedAt ? new Date(assignment.deactivatedAt).toLocaleDateString() : "—"}</span>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default ProgrammerAgentAssignments;
