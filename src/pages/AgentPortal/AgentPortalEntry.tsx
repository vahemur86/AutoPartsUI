import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Link2, UserRound } from "lucide-react";
import { agentPortalService } from "@/services/agentPortal";
import { useAppSelector } from "@/store/hooks";
import { AgentPortal } from "./AgentPortal";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import i18n from "@/i18n/config";

type ProgrammerLink = {
  id: string;
  programmerUserId: number;
  programmerUsername: string;
  createdAt: string;
};

const programmerPortalSections = new Set(["ecu", "ecuPrices", "ecuOrders", "ecuPayments", "ecuEarnings"]);

export const AgentPortalEntry = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const accessToken = useAppSelector((state) => state.auth.token);
  const backgroundSection = (location.state as { backgroundSection?: unknown } | null)?.backgroundSection;
  const isProgrammerPortal = location.pathname === "/agent-portal/ecu" ||
    location.pathname.startsWith("/agent-portal/ecu/") ||
    (location.pathname === "/agent-portal/more" && typeof backgroundSection === "string" && programmerPortalSections.has(backgroundSection));
  const [hasStandardAccess, setHasStandardAccess] = useState<boolean | null>(null);
  const [programmerLinks, setProgrammerLinks] = useState<ProgrammerLink[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setHasStandardAccess(null);
    setProgrammerLinks([]);
    setIsLoading(true);
    setError("");

    void (async () => {
      try {
        const [access, links] = await Promise.all([
          agentPortalService.getPortalAccess(),
          agentPortalService.getProgrammerLinks(),
        ]);
        if (!cancelled) {
          setHasStandardAccess(access.hasStandardPortalAccess);
          setProgrammerLinks(links);
          setIsLoading(false);
        }
      } catch (loadError: unknown) {
        if (!cancelled) {
           setError(loadError instanceof Error ? loadError.message : i18n.t("agentPortal.loadError"));
          setIsLoading(false);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [accessToken]);

  if (!isLoading && !error && hasStandardAccess !== null) {
    if (isProgrammerPortal) {
      if (programmerLinks.length > 0) {
        return <AgentPortal isProgrammerAgent hasStandardPortalAccess={hasStandardAccess} />;
      }
      if (hasStandardAccess) return <Navigate to="/agent-portal" replace />;
    } else {
      if (hasStandardAccess) {
        return <AgentPortal hasProgrammerAgentAccess={programmerLinks.length > 0} />;
      }
      if (programmerLinks.length > 0) return <Navigate to="/agent-portal/ecu" replace />;
    }
  }

  const pageStyle = {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    padding: 24,
    background: "linear-gradient(145deg, #f3f6f2, #e8eee8)",
    color: "#26352c",
    fontFamily: "system-ui, sans-serif",
  } as const;
  const cardStyle = {
    width: "min(100%, 620px)",
    border: "1px solid #dce5dc",
    borderRadius: 18,
    padding: 28,
    background: "#fff",
    boxShadow: "0 18px 48px rgba(32, 41, 56, 0.08)",
  } as const;

  return (
    <main style={pageStyle}>
      <section style={cardStyle} aria-live="polite">
        {isLoading ? (
          <PrpServiceLoader ariaLabel={t("agentPortal.loading")} />
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <span style={{ width: 44, height: 44, display: "grid", placeItems: "center", borderRadius: 13, background: "#edf6f1", color: "#1f7257" }}>
                <Link2 size={22} aria-hidden="true" />
              </span>
              <div>
                <h1 style={{ margin: 0, fontSize: 22 }}>
                  {t(programmerLinks.length ? "agentPortal.programmerAgent.title" : "agentPortal.programmerAgent.accessDisabledTitle")}
                </h1>
                <p style={{ margin: "5px 0 0", color: "#68766d", fontSize: 13 }}>
                  {t(programmerLinks.length ? "agentPortal.programmerAgent.description" : "agentPortal.programmerAgent.accessDisabledDescription")}
                </p>
              </div>
            </div>
            <h2 style={{ margin: "0 0 10px", fontSize: 15 }}>{t("agentPortal.programmerAgent.links")}</h2>
            {programmerLinks.length === 0 ? (
              <p style={{ color: "#68766d" }}>{t("agentPortal.programmerAgent.noLinks")}</p>
            ) : (
              <ul style={{ display: "grid", gap: 10, margin: 0, padding: 0, listStyle: "none" }}>
                {programmerLinks.map((link) => (
                  <li key={link.id} style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid #e4ebe4", borderRadius: 10, padding: 12 }}>
                    <UserRound size={18} aria-hidden="true" />
                    <strong style={{ flex: 1 }}>{link.programmerUsername}</strong>
                    <span style={{ color: "#1f7257", fontSize: 12 }}>{t("agentPortal.programmerAgent.active")}</span>
                  </li>
                ))}
              </ul>
            )}
            <p style={{ margin: "20px 0 0", borderRadius: 10, padding: 12, background: "#f6f7f5", color: "#68766d", fontSize: 13, lineHeight: 1.5 }}>
              {t("agentPortal.programmerAgent.standardAccessDisabled")}
            </p>
          </>
        )}
      </section>
    </main>
  );
};
