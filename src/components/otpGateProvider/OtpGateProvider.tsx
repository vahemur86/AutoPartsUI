import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "@/services";
import { adminPermissionsService, getCachedPageOtpCatalog } from "@/services/adminPermissions";
import { useAppSelector } from "@/store/hooks";
import type { PageOtpRequestResponse, PageOtpStatus } from "@/types/adminPermissions";
import { Button } from "@/ui-kit";
import { getPageOtpErrorCode, getPageOtpErrorPhase, getPageOtpGatePhase, isOtpCodeExpired, isPageOtpPermissionDenied, resolvePageOtpPermissionKey, shouldApplyPageOtpGate } from "@/permissions/pageOtp";
import styles from "./OtpGateProvider.module.css";

type GatePhase = "resolving" | "checking" | "open" | "required" | "error" | "locked" | "denied";
type GateState = {
  pathname: string;
  permissionKey: string | null;
  phase: GatePhase;
  expiresAt?: string;
  errorKey?: string;
};
const publicPaths = ["/login", "/set-password", "/agent-portal"];
const isPublicPath = (pathname: string) =>
  publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));

const getOtpStatus = async (permissionKey: string) => {
  const response = await api.get<PageOtpStatus>(
    `/page-otp/${encodeURIComponent(permissionKey)}/status`,
  );
  return response.data;
};

const errorTranslationKey = (code: string | null) => {
  switch (code) {
    case "OTP_INVALID": return "OTP.errors.invalid";
    case "OTP_EXPIRED": return "OTP.errors.expired";
    case "OTP_LOCKED": return "OTP.errors.locked";
    case "OTP_RATE_LIMITED": return "OTP.errors.rateLimited";
    case "OTP_NOT_CONFIGURED": return "OTP.errors.notConfigured";
    case "OTP_EMAIL_FAILED": return "OTP.errors.emailFailed";
    case "PAGE_PERMISSION_REQUIRED": return "OTP.errors.permissionRequired";
    default: return "OTP.errors.generic";
  }
};

const remainingSeconds = (until: number | null, now: number) =>
  until === null || !Number.isFinite(until)
    ? 0
    : Math.max(0, Math.ceil((until - now) / 1000));

export const OtpGateProvider = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const role = useAppSelector((state) => state.auth.user?.role);
  const shouldGateRoute = shouldApplyPageOtpGate(role);
  const [gate, setGate] = useState<GateState>({
    pathname: "", permissionKey: null, phase: "resolving",
  });
  const [code, setCode] = useState("");
  const [requestPending, setRequestPending] = useState(false);
  const [verifyPending, setVerifyPending] = useState(false);
  const [requested, setRequested] = useState(false);
  const [retryUntil, setRetryUntil] = useState<number | null>(null);
  const [codeExpiresAt, setCodeExpiresAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState(false);
  const [reload, setReload] = useState(0);
  const routeCheckId = useRef(0);
  const pathname = location.pathname;

  const checkRoute = useCallback(async () => {
    const requestId = ++routeCheckId.current;
    const updateGate = (state: GateState) => {
      if (requestId === routeCheckId.current) setGate(state);
    };
    updateGate({ pathname, permissionKey: null, phase: "resolving" });
    setErrorKey(null);
    setCode("");
    setRequested(false);
    setRetryUntil(null);
    setCodeExpiresAt(null);
    setSuccessMessage(false);
    if (!shouldGateRoute || isPublicPath(pathname)) {
      updateGate({ pathname, permissionKey: null, phase: "open" });
      return;
    }

    try {
      const cachedEntries = getCachedPageOtpCatalog();
      const entries = cachedEntries ?? await adminPermissionsService.getPageOtpCatalog();
      const permissionKey = resolvePageOtpPermissionKey(pathname, entries);
      if (!permissionKey) {
        updateGate({ pathname, permissionKey: null, phase: "open" });
        return;
      }

      const configuration = entries.find((item) => item.permissionKey === permissionKey);
      if (configuration && !configuration.enabled) {
        updateGate({ pathname, permissionKey, phase: "open" });
        return;
      }

      updateGate({ pathname, permissionKey, phase: "checking" });
      const status = await getOtpStatus(permissionKey);
      updateGate({
        pathname,
        permissionKey,
        phase: getPageOtpGatePhase(status),
        expiresAt: status.expiresAt,
      });
    } catch (error) {
      updateGate(isPageOtpPermissionDenied(error)
        ? { pathname, permissionKey: null, phase: "denied", errorKey: "OTP.errors.permissionRequired" }
        : { pathname, permissionKey: null, phase: "error", errorKey: "OTP.errors.statusUnavailable" });
    }
  }, [pathname, shouldGateRoute]);

  useEffect(() => {
    void checkRoute();
  }, [checkRoute, reload]);

  useEffect(() => {
    if (gate.phase !== "required") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [gate.phase]);

  const requestOtp = async () => {
    if (!gate.permissionKey) return;
    setRequestPending(true);
    setErrorKey(null);
    setSuccessMessage(false);
    try {
      const response = await api.post<PageOtpRequestResponse>(
        `/page-otp/${encodeURIComponent(gate.permissionKey)}/request`,
        undefined,
        { timeout: 60_000 },
      );
      const result = response.data;
      setRequested(true);
      setCode("");
      const expiration = result.expiresAt ? new Date(result.expiresAt).getTime() : NaN;
      setCodeExpiresAt(Number.isFinite(expiration) ? expiration : null);
      setRetryUntil(result.retryAfterSeconds > 0 ? Date.now() + result.retryAfterSeconds * 1000 : null);
      setSuccessMessage(true);
    } catch (error) {
      const errorCode = getPageOtpErrorCode(error);
      setErrorKey(errorTranslationKey(errorCode));
      if (errorCode === "OTP_LOCKED") {
        setGate((current) => ({ ...current, phase: getPageOtpErrorPhase(errorCode) }));
      } else if (errorCode === "OTP_EXPIRED") {
        setRequested(false);
        setCodeExpiresAt(null);
      } else if (errorCode === "OTP_NOT_CONFIGURED" || errorCode === "PAGE_PERMISSION_REQUIRED") {
        setGate((current) => ({ ...current, phase: getPageOtpErrorPhase(errorCode) }));
      } else if (errorCode === "OTP_RATE_LIMITED") {
        const body = (error as { response?: { data?: { retryAfterSeconds?: number } } })?.response?.data;
        const seconds = Number(body?.retryAfterSeconds ?? 30);
        setRetryUntil(Date.now() + Math.max(1, seconds) * 1000);
      }
    } finally {
      setRequestPending(false);
    }
  };

  const verifyOtp = async () => {
    if (!gate.permissionKey || !code.trim()) return;
    setVerifyPending(true);
    setErrorKey(null);
    try {
      const response = await api.post<{ verified: boolean }>(
        `/page-otp/${encodeURIComponent(gate.permissionKey)}/verify`,
        { code: code.trim() },
      );
      if (!response.data.verified) throw new Error("OTP_INVALID");
      const status = await getOtpStatus(gate.permissionKey);
      if (!status.verified) {
        setErrorKey("OTP.errors.statusUnavailable");
        return;
      }
      setGate({ pathname, permissionKey: gate.permissionKey, phase: "open", expiresAt: status.expiresAt });
      setCode("");
      setRequested(false);
      setSuccessMessage(false);
    } catch (error) {
      const errorCode = getPageOtpErrorCode(error) ?? (error instanceof Error && error.message === "OTP_INVALID" ? "OTP_INVALID" : null);
      setErrorKey(errorTranslationKey(errorCode));
      if (errorCode === "OTP_LOCKED") {
        setGate((current) => ({ ...current, phase: "locked" }));
      } else if (errorCode === "OTP_EXPIRED") {
        setRequested(false);
        setCodeExpiresAt(null);
      } else if (errorCode === "OTP_RATE_LIMITED") {
        const body = (error as { response?: { data?: { retryAfterSeconds?: number } } })?.response?.data;
        setRetryUntil(Date.now() + Math.max(1, Number(body?.retryAfterSeconds ?? 30)) * 1000);
      } else if (errorCode === "OTP_NOT_CONFIGURED" || errorCode === "PAGE_PERMISSION_REQUIRED") {
        setGate((current) => ({ ...current, phase: "denied" }));
      }
    } finally {
      setVerifyPending(false);
    }
  };

  const goBack = () => {
    setCode("");
    navigate("/", { replace: true });
  };

  const stateMatchesRoute = gate.pathname === pathname;
  const bypassRoute = !shouldGateRoute || isPublicPath(pathname);
  const cachedCatalog = getCachedPageOtpCatalog();
  const cachedPermissionKey = cachedCatalog
    ? resolvePageOtpPermissionKey(pathname, cachedCatalog)
    : null;
  const cachedConfiguration = cachedPermissionKey
    ? cachedCatalog?.find((item) => item.permissionKey === cachedPermissionKey)
    : undefined;
  const cachedRouteIsUnprotected = shouldGateRoute && cachedCatalog !== null && (
    !cachedPermissionKey || (cachedConfiguration !== undefined && !cachedConfiguration.enabled)
  );
  const routeIsOpen = bypassRoute || cachedRouteIsUnprotected || (stateMatchesRoute && gate.phase === "open");
  const showingDialog = stateMatchesRoute && ["required", "error", "locked", "denied"].includes(gate.phase);
  const retrySeconds = remainingSeconds(retryUntil, now);
  const expirySeconds = remainingSeconds(codeExpiresAt, now);
  const isExpired = isOtpCodeExpired(requested, codeExpiresAt, now);
  const errorText = errorKey || gate.errorKey;

  return (
    <div className={styles.appContainer}>
      {routeIsOpen ? children : !showingDialog ? (
        <div className={styles.loadingState} role="status" aria-label={t("OTP.checkingStatus")}>
          <span className={styles.loadingIndicator} aria-hidden="true" />
        </div>
      ) : null}
      {showingDialog && (
        <div className={styles.otpCardContainer}>
          <section className={styles.otpCard} role="dialog" aria-modal="true" aria-labelledby="page-otp-title">
            <h2 className={styles.otpTitle} id="page-otp-title">
              {gate.phase === "denied" ? t("OTP.accessDenied") : gate.phase === "locked" ? t("OTP.lockedTitle") : t("OTP.title")}
            </h2>
            <p className={styles.otpDescription}>
              {gate.phase === "error"
                ? t(gate.errorKey ?? "OTP.errors.statusUnavailable")
                : gate.phase === "denied"
                  ? t("OTP.errors.permissionRequired")
                  : gate.phase === "locked"
                    ? t("OTP.errors.locked")
                    : t("OTP.description")}
            </p>

            {gate.phase === "error" ? (
              <Button variant="primary" size="large" onClick={() => setReload((value) => value + 1)} className={styles.otpButton}>
                {t("common.refresh")}
              </Button>
            ) : gate.phase === "denied" || gate.phase === "locked" ? (
              <Button variant="primary" size="large" onClick={goBack} className={styles.otpButton}>
                {t("OTP.goBack")}
              </Button>
            ) : (
              <>
                {requested && !isExpired ? (
                  <div className={styles.otpInputWrapper}>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      onKeyDown={(event) => { if (event.key === "Enter") void verifyOtp(); }}
                      className={styles.otpInput}
                      placeholder="------"
                      aria-label={t("OTP.codeLabel")}
                      autoFocus
                    />
                    <Button variant="primary" size="large" onClick={() => void verifyOtp()} disabled={verifyPending || code.length === 0 || retrySeconds > 0} className={styles.otpButton}>
                      {verifyPending ? t("OTP.verifyingOtp") : t("OTP.verifyOtp")}
                    </Button>
                    {expirySeconds > 0 && <p className={styles.countdown}>{t("OTP.codeExpires", { seconds: expirySeconds })}</p>}
                    {retrySeconds > 0 ? (
                      <p className={styles.countdown}>{t("OTP.retryCountdown", { seconds: retrySeconds })}</p>
                    ) : (
                      <button type="button" className={styles.requestAgain} onClick={() => void requestOtp()} disabled={requestPending}>
                        {requestPending ? t("OTP.sendingOtp") : t("OTP.requestAgain")}
                      </button>
                    )}
                  </div>
                ) : (
                  <Button variant="primary" size="large" onClick={() => void requestOtp()} disabled={requestPending || retrySeconds > 0} className={styles.otpButton}>
                    {requestPending ? t("OTP.sendingOtp") : retrySeconds > 0 ? t("OTP.retryCountdown", { seconds: retrySeconds }) : t(isExpired ? "OTP.requestAgain" : "OTP.requestOtp")}
                  </Button>
                )}
                {isExpired && <p className={styles.otpError} role="status">{t("OTP.errors.expired")}</p>}
                {successMessage && !isExpired && <p className={styles.successMessage} role="status">{t("OTP.requestSent")}</p>}
                {errorText && !isExpired && <p className={styles.otpError} role="alert">{t(errorText)}</p>}
                {!requested && retrySeconds > 0 && <p className={styles.countdown}>{t("OTP.retryCountdown", { seconds: retrySeconds })}</p>}
                <button type="button" className={styles.cancelLink} onClick={goBack}>{t("OTP.cancel")}</button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
