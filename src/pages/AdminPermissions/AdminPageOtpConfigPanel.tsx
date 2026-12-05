import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, RefreshCw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/ui-kit";
import { adminPermissionsService } from "@/services/adminPermissions";
import type { PageOtpConfigurationItem } from "@/types/adminPermissions";
import { updatePageOtpConfiguration } from "@/permissions/pageOtp";
import styles from "./AdminPageOtpConfigPanel.module.css";

const permissionTranslationSegment = (permissionKey: string) => permissionKey.replaceAll(".", "__");

export const AdminPageOtpConfigPanel = () => {
  const { t } = useTranslation();
  const [items, setItems] = useState<PageOtpConfigurationItem[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadingError, setLoadingError] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);

  const loadConfiguration = useCallback(async () => {
    setIsLoading(true);
    setLoadingError(false);
    try {
      setItems(await adminPermissionsService.getPageOtpConfiguration());
    } catch {
      setLoadingError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfiguration();
  }, [loadConfiguration]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return items;
    return items.filter((item) => {
      const localizedName = t(
        `adminPermissions.catalog.permissions.${permissionTranslationSegment(item.permissionKey)}`,
        { defaultValue: item.displayName },
      );
      return `${localizedName} ${item.displayName} ${item.permissionKey} ${item.frontendRoute ?? ""}`
        .toLocaleLowerCase()
        .includes(query);
    });
  }, [items, search, t]);

  const handleEnabledChange = async (item: PageOtpConfigurationItem, enabled: boolean) => {
    setSavingKey(item.permissionKey);
    setActionError(false);
    try {
      await adminPermissionsService.setPageOtpEnabled(
        item.permissionKey,
        enabled,
        item.version,
      );
      setItems((current) =>
        updatePageOtpConfiguration(current, item.permissionKey, enabled),
      );
    } catch {
      setActionError(true);
      await loadConfiguration();
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="page-otp-config-title">
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.icon} aria-hidden="true"><KeyRound size={18} /></span>
          <div>
            <h3 id="page-otp-config-title">{t("adminPermissions.otpAccess.title")}</h3>
            <p>{t("adminPermissions.otpAccess.description")}</p>
          </div>
        </div>
        <Button type="button" variant="secondary" size="small" onClick={() => void loadConfiguration()} disabled={isLoading || savingKey !== null}>
          <RefreshCw size={15} aria-hidden="true" />
          {t("common.refresh")}
        </Button>
      </header>

      <label className={styles.searchLabel} htmlFor="page-otp-config-search">
        {t("adminPermissions.otpAccess.search")}
      </label>
      <div className={styles.search}>
        <Search size={16} aria-hidden="true" />
        <input
          id="page-otp-config-search"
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
          <Button type="button" variant="secondary" size="small" onClick={() => void loadConfiguration()}>
            {t("common.refresh")}
          </Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <p className={styles.state}>{t("adminPermissions.otpAccess.noPages")}</p>
      ) : (
        <div className={styles.list}>
          {filteredItems.map((item) => {
            const pageName = t(
              `adminPermissions.catalog.permissions.${permissionTranslationSegment(item.permissionKey)}`,
              { defaultValue: item.displayName },
            );
            return (
            <article className={styles.row} key={item.permissionKey}>
              <div className={styles.pageInfo}>
                <strong>{pageName}</strong>
                <span>{item.frontendRoute ?? "?"}</span>
                <small>{item.permissionKey}</small>
              </div>
              <span className={item.enabled ? styles.approved : styles.unprotected}>
                {item.enabled ? t("adminPermissions.otpAccess.enabled") : t("adminPermissions.otpAccess.disabled")}
              </span>
              <label className={styles.requirement}>
                <input
                  type="checkbox"
                  checked={item.enabled}
                  disabled={savingKey !== null}
                  onChange={(event) => void handleEnabledChange(item, event.target.checked)}
                  aria-label={t("adminPermissions.otpAccess.toggle", { page: pageName })}
                />
                <span>{t("adminPermissions.otpAccess.requireOtp")}</span>
              </label>
            </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
