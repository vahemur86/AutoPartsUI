import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/ui-kit";
import { adminPermissionsService } from "@/services/adminPermissions";
import type { UserPageOtpAccess } from "@/types/adminPermissions";
import styles from "./AdminPageOtpAccessPanel.module.css";

interface AdminPageOtpAccessPanelProps {
  userId: number;
}

export const AdminPageOtpAccessPanel = ({ userId }: AdminPageOtpAccessPanelProps) => {
  const { t } = useTranslation();
  const [items, setItems] = useState<UserPageOtpAccess[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadingError, setLoadingError] = useState(false);
  const [savingPageId, setSavingPageId] = useState<number | null>(null);
  const [actionError, setActionError] = useState(false);

  const loadAccess = useCallback(async () => {
    setIsLoading(true);
    setLoadingError(false);
    try {
      const access = await adminPermissionsService.getOtpAccess(userId);
      setItems(access);
    } catch {
      setLoadingError(true);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadAccess();
  }, [loadAccess]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return items;
    return items.filter((item) => `${item.name} ${item.url}`.toLocaleLowerCase().includes(query));
  }, [items, search]);

  const handleRequirementChange = async (item: UserPageOtpAccess, requiresOtp: boolean) => {
    setSavingPageId(item.pageId);
    setActionError(false);
    try {
      await adminPermissionsService.setOtpRequirement(userId, item.pageId, requiresOtp);
      setItems((current) => current.map((page) => page.pageId === item.pageId
        ? { ...page, requiresOtp, isApproved: requiresOtp && page.isApproved }
        : page));
    } catch {
      setActionError(true);
    } finally {
      setSavingPageId(null);
    }
  };

  const handleRevoke = async (item: UserPageOtpAccess) => {
    setSavingPageId(item.pageId);
    setActionError(false);
    try {
      await adminPermissionsService.revokeOtpApproval(userId, item.pageId);
      setItems((current) => current.map((page) => page.pageId === item.pageId
        ? { ...page, isApproved: false }
        : page));
    } catch {
      setActionError(true);
    } finally {
      setSavingPageId(null);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="admin-otp-access-title">
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.icon} aria-hidden="true"><KeyRound size={18} /></span>
          <div>
            <h3 id="admin-otp-access-title">{t("adminPermissions.otpAccess.title")}</h3>
            <p>{t("adminPermissions.otpAccess.description")}</p>
          </div>
        </div>
        <Button type="button" variant="secondary" size="small" onClick={() => void loadAccess()} disabled={isLoading || savingPageId !== null}>
          <RefreshCw size={15} aria-hidden="true" />
          {t("common.refresh")}
        </Button>
      </header>

      <label className={styles.searchLabel} htmlFor="admin-otp-page-search">
        {t("adminPermissions.otpAccess.search")}
      </label>
      <div className={styles.search}>
        <Search size={16} aria-hidden="true" />
        <input
          id="admin-otp-page-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("adminPermissions.otpAccess.search")}
        />
      </div>

      {actionError && <p className={styles.error} role="alert">{t("adminPermissions.otpAccess.actionError")}</p>}
      {isLoading ? (
        <p className={styles.state} role="status">{t("adminPermissions.otpAccess.loading")}</p>
      ) : loadingError ? (
        <div className={styles.errorState} role="alert">
          <span>{t("adminPermissions.otpAccess.loadError")}</span>
          <Button type="button" variant="secondary" size="small" onClick={() => void loadAccess()}>
            {t("common.refresh")}
          </Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <p className={styles.state}>{t("adminPermissions.otpAccess.noPages")}</p>
      ) : (
        <div className={styles.list}>
          {filteredItems.map((item) => (
            <article className={styles.row} key={item.pageId}>
              <div className={styles.pageInfo}>
                <strong>{item.name}</strong>
                <span>{item.url}</span>
              </div>
              <div className={styles.status}>
                {item.requiresOtp ? (
                  <span className={item.isApproved ? styles.approved : styles.pending}>
                    {item.isApproved ? t("adminPermissions.otpAccess.approved") : t("adminPermissions.otpAccess.pending")}
                  </span>
                ) : item.isGloballyProtected ? (
                  <span className={styles.pending}>{t("adminPermissions.otpAccess.globalRequired")}</span>
                ) : (
                  <span className={styles.unprotected}>{t("adminPermissions.otpAccess.notRequired")}</span>
                )}
              </div>
              <label className={styles.requirement}>
                <input
                  type="checkbox"
                  checked={item.requiresOtp}
                  disabled={savingPageId !== null}
                  onChange={(event) => void handleRequirementChange(item, event.target.checked)}
                />
                <span>{t("adminPermissions.otpAccess.requireOtp")}</span>
              </label>
              {item.requiresOtp && item.isApproved && (
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  disabled={savingPageId !== null}
                  onClick={() => void handleRevoke(item)}
                >
                  <ShieldCheck size={14} aria-hidden="true" />
                  {t("adminPermissions.otpAccess.revoke")}
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
