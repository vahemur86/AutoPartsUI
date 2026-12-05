import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Building2,
  CarFront,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  FlaskConical,
  Home,
  KeyRound,
  Maximize2,
  Minimize2,
  Package,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Store,
  Truck,
  UserRound,
  UserRoundCog,
  UsersRound,
  Warehouse,
  Workflow,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/ui-kit";
import { SectionHeader } from "@/components/common";
import { adminPermissionsService } from "@/services/adminPermissions";
import { AdminPageOtpConfigPanel } from "./AdminPageOtpConfigPanel";
import type {
  AdminPermissionUser,
  PermissionMode,
  PermissionModule,
  PermissionProfile,
} from "@/types/adminPermissions";
import {
  arePermissionDraftsEqual,
  changePermissionMode,
  getEnabledPermissionKeys,
  hasUnsupportedPermissionType,
  isPermissionMode,
  isSupportedPermissionType,
  restorePermissionDraft,
  togglePermission,
  type PermissionDraft,
} from "./profileDraft";
import {
  getPermissionDisplayGroups,
  getStandalonePermissionModules,
  PERMISSION_DISPLAY_GROUPS,
  type PermissionDisplayGroup,
} from "./catalogDisplayGroups";
import { getPermissionActionMatrix } from "./permissionActionMatrix";
import styles from "./AdminPermissions.module.css";

const PAGE_SIZE = 25;

type PermissionWorkspaceItem = {
  key: string;
  title: string;
  iconKey: string;
  permissionCount: number;
  group: PermissionDisplayGroup | null;
  module: PermissionModule | null;
};

const MODULE_ICONS: Record<string, LucideIcon> = {
  dashboard: Home,
  "locations-group": Building2,
  "management-group": Settings2,
  "operations-group": Workflow,
  warehouses: Warehouse,
  shops: Store,
  workshop: Wrench,
  products: Package,
  customers: UsersRound,
  settings: Settings2,
  "operations-referrals": UserRound,
  "operations-catalytic-suppliers": Truck,
  "operations-agents": UserRoundCog,
  "operations-service-tasks": ClipboardList,
  "operations-vehicle-admin": CarFront,
  "operations-car-catalyst": FlaskConical,
  "operations-catalytic-converters": CircleDollarSign,
  analytics: ChartNoAxesCombined,
};

const isConcurrencyConflict = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "response" in error &&
  typeof error.response === "object" &&
  error.response !== null &&
  "status" in error.response &&
  error.response.status === 409;

const permissionTranslationSegment = (permissionKey: string) => permissionKey.replaceAll(".", "__");

export const AdminPermissions = () => {
  const { t } = useTranslation();
  const [admins, setAdmins] = useState<AdminPermissionUser[]>([]);
  const [adminSearch, setAdminSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [adminReload, setAdminReload] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoadingAdmins, setIsLoadingAdmins] = useState(true);
  const [adminsError, setAdminsError] = useState(false);
  const [selectedAdminId, setSelectedAdminId] = useState<number | null>(null);
  const [selectedAdminDetails, setSelectedAdminDetails] =
    useState<AdminPermissionUser | null>(null);
  const [adminSettingsView, setAdminSettingsView] = useState<"permissions" | "otp">("permissions");
  const [workspaceMaximized, setWorkspaceMaximized] = useState(false);
  const [catalog, setCatalog] = useState<PermissionModule[]>([]);
  const [selectedWorkspaceModuleKey, setSelectedWorkspaceModuleKey] = useState<string | null>(null);
  const [selectedWorkspaceSubmoduleKey, setSelectedWorkspaceSubmoduleKey] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogReload, setCatalogReload] = useState(0);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [profile, setProfile] = useState<PermissionProfile | null>(null);
  const [draft, setDraft] = useState<PermissionDraft | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<"conflict" | "general" | null>(null);
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const profileRequestId = useRef(0);

  useEffect(() => {
    let active = true;
    setIsLoadingAdmins(true);
    setAdminsError(false);
    void adminPermissionsService
      .getAdmins({
        ...(appliedSearch ? { search: appliedSearch } : {}),
        page,
        pageSize: PAGE_SIZE,
      })
      .then((response) => {
        if (!active) return;
        setAdmins(response.items);
        setTotalCount(response.totalCount);
      })
      .catch(() => {
        if (active) setAdminsError(true);
      })
      .finally(() => {
        if (active) setIsLoadingAdmins(false);
      });

    return () => {
      active = false;
    };
  }, [adminReload, appliedSearch, page]);

  useEffect(() => {
    let active = true;
    setIsLoadingCatalog(true);
    setCatalogError(false);
    void adminPermissionsService
      .getCatalog()
      .then((result) => {
        if (active) {
          setCatalog(result);
        }
      })
      .catch(() => {
        if (active) setCatalogError(true);
      })
      .finally(() => {
        if (active) setIsLoadingCatalog(false);
      });

    return () => {
      active = false;
    };
  }, [catalogReload]);

  const loadProfile = useCallback(async (userId: number) => {
    const requestId = ++profileRequestId.current;
    setIsLoadingProfile(true);
    setProfileError(false);
    setSaveError(null);
    try {
      const loaded = await adminPermissionsService.getProfile(userId);
      if (requestId !== profileRequestId.current) return;
      setProfile(loaded);
      setDraft(restorePermissionDraft(loaded));
    } catch {
      if (requestId === profileRequestId.current) setProfileError(true);
    } finally {
      if (requestId === profileRequestId.current) setIsLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (selectedAdminId === null) return;
    void loadProfile(selectedAdminId);
    return () => {
      profileRequestId.current += 1;
    };
  }, [loadProfile, selectedAdminId]);

  const selectedAdmin = selectedAdminDetails;
  const enabledKeys = useMemo(
    () => (draft ? getEnabledPermissionKeys(catalog, draft) : new Set<string>()),
    [catalog, draft],
  );
  const flattenedPermissions = useMemo(
    () =>
      catalog.flatMap((module) =>
        module.permissions.map((permission) => ({
          ...permission,
          moduleKey: module.moduleKey,
        })),
      ),
    [catalog],
  );
  const enabledCount = flattenedPermissions.filter(
    (permission) => enabledKeys.has(permission.key),
  ).length;
  const totalCountPermissions = flattenedPermissions.length;
  const disabledCount = totalCountPermissions - enabledCount;
  const isDirty =
    !!draft &&
    !arePermissionDraftsEqual(
      draft,
      profile
        ? { mode: profile.mode, rules: profile.rules }
        : { mode: null, rules: [] },
    );
  const unsupportedCatalog = hasUnsupportedPermissionType(catalog);
  const canSave =
    !!draft?.mode &&
    isDirty &&
    !isSaving &&
    !isLoadingProfile &&
    !isLoadingCatalog &&
    !catalogError &&
    !unsupportedCatalog &&
    (!profile?.profileConfigured ||
      (profile.version !== null && profile.rowVersion !== null));
  const lastPage = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const filteredModules = useMemo(() => {
    const query = catalogSearch.trim().toLocaleLowerCase();
    if (!query) return catalog;
    return catalog
      .map((module) => {
        const localizedModule = t(`adminPermissions.catalog.modules.${module.moduleKey}`, {
          defaultValue: module.name,
        });
        const moduleMatches = `${localizedModule} ${module.name} ${module.moduleKey}`
          .toLocaleLowerCase()
          .includes(query);
        const permissions = module.permissions.filter((permission) => {
          const localizedName = t(
            `adminPermissions.catalog.permissions.${permissionTranslationSegment(permission.key)}`,
            { defaultValue: permission.displayName },
          );
          return `${localizedName} ${permission.displayName} ${permission.key} ${permission.frontendRoute ?? ""} ${permission.permissionType}`
            .toLocaleLowerCase()
            .includes(query);
        });
        return { ...module, permissions: moduleMatches ? module.permissions : permissions };
      })
      .filter((module) => module.permissions.length > 0);
  }, [catalog, catalogSearch, t]);
  const displayGroups = useMemo(
    () => getPermissionDisplayGroups(filteredModules, catalog),
    [catalog, filteredModules],
  );
  const standaloneModules = useMemo(
    () => getStandalonePermissionModules(filteredModules, displayGroups),
    [displayGroups, filteredModules],
  );
  const dashboardPermission = catalog
    .flatMap((module) => module.permissions)
    .find((permission) => permission.key === "analytics.finance-reports.dashboard.view");
  const workspaceItems = useMemo<PermissionWorkspaceItem[]>(() => {
    const query = catalogSearch.trim().toLocaleLowerCase();
    const dashboardLabel = t("header.dashboard");
    const dashboardSearchText = `${dashboardLabel} ${dashboardPermission?.key ?? ""} ${dashboardPermission?.frontendRoute ?? ""}`.toLocaleLowerCase();
    const showDashboard = !!dashboardPermission && (!query || dashboardSearchText.includes(query));
    return [
      ...(showDashboard
        ? [{ key: "dashboard", title: dashboardLabel, iconKey: "dashboard", permissionCount: 1, group: null, module: null }]
        : []),
      ...displayGroups.map((group) => {
        const definition = PERMISSION_DISPLAY_GROUPS.find((item) => item.id === group.id);
        const childModuleKeys = new Set<string>(definition?.childModuleKeys ?? []);
        const parentCount = catalog.find((module) => module.moduleKey === group.parentModuleKey)?.permissions.length ?? 0;
        const childCount = catalog
          .filter((module) => childModuleKeys.has(module.moduleKey))
          .reduce((count, module) => count + module.permissions.length, 0);
        return {
          key: group.id,
          title: t(`adminPermissions.${group.titleKey}`),
          iconKey: group.id,
          permissionCount: parentCount + childCount,
          group,
          module: null,
        };
      }),
      ...standaloneModules.map((module) => ({
        key: module.moduleKey,
        title: t(`adminPermissions.catalog.modules.${module.moduleKey}`, { defaultValue: module.name }),
        iconKey: module.moduleKey,
        permissionCount: catalog.find((item) => item.moduleKey === module.moduleKey)?.permissions.length ?? module.permissions.length,
        group: null,
        module,
      })),
    ];
  }, [catalog, catalogSearch, dashboardPermission, displayGroups, standaloneModules, t]);
  const selectedWorkspaceItem =
    workspaceItems.find((item) => item.key === selectedWorkspaceModuleKey) ?? workspaceItems[0] ?? null;
  const selectedWorkspaceSubmodule = selectedWorkspaceItem?.group
    ? selectedWorkspaceItem.group.childModules.find((module) => module.moduleKey === selectedWorkspaceSubmoduleKey) ??
      selectedWorkspaceItem.group.childModules[0] ?? null
    : null;

  const toggleCatalogPermission = (
    permission: PermissionModule["permissions"][number],
    checked: boolean,
  ) => {
    setSaveSucceeded(false);
    setDraft((current) =>
      current ? togglePermission(current, permission, checked) : current,
    );
  };

  const renderPermissionRow = (
    permission: PermissionModule["permissions"][number],
    isParent = false,
  ) => {
    const permissionName = t(
      `adminPermissions.catalog.permissions.${permissionTranslationSegment(permission.key)}`,
      { defaultValue: permission.displayName },
    );
    const isParentPermission =
      isParent ||
      permission.key === "analytics.view" ||
      permission.key === "locations.view" ||
      permission.key === "operations.view";
    const supportedType = isSupportedPermissionType(permission.permissionType);
    const enabled = enabledKeys.has(permission.key);
    const disabled =
      isSaving ||
      !draft?.mode ||
      draft.mode === "ReadOnlyAll" ||
      !permission.isAdminAssignable ||
      !supportedType ||
      (draft.mode === "AllExceptSelected" &&
        !permission.includeInAllExceptSelected);

    return (
      <label
        className={`${styles.permissionRow} ${!supportedType ? styles.permissionUnknown : ""} ${isParentPermission ? styles.parentPermissionRow : ""}`}
        key={permission.key}
      >
        <input
          type="checkbox"
          checked={enabled}
          disabled={disabled}
          onChange={(event) =>
            toggleCatalogPermission(permission, event.target.checked)
          }
        />
        <span
          className={`${styles.permissionType} ${permission.permissionType === "Page" ? styles.pageType : permission.permissionType === "API" ? styles.apiType : styles.unknownType}`}
        >
          {permission.permissionType === "Page"
            ? t("adminPermissions.pagePermission")
            : permission.permissionType === "API"
              ? t("adminPermissions.apiPermission")
              : t("adminPermissions.unknownPermission")}
        </span>
        <span className={styles.permissionCopy}>
          <span className={styles.permissionName}>
            {permissionName}
            {isParentPermission && (
              <span className={styles.parentBadge}>
                {t("adminPermissions.parentPermission")}
              </span>
            )}
          </span>
          <code>{permission.key}</code>
          {permission.frontendRoute && (
            <span className={styles.route}>{permission.frontendRoute}</span>
          )}
        </span>
        <span
          className={`${styles.permissionState} ${enabled ? styles.permissionEnabled : styles.permissionDisabled}`}
        >
          {enabled
            ? t("adminPermissions.enabled")
            : t("adminPermissions.disabled")}
        </span>
      </label>
    );
  };

  const renderPermissionMatrix = (module: PermissionModule) => {
    const matrix = getPermissionActionMatrix(module);
    if (!matrix) {
      return module.permissions.map((permission) => renderPermissionRow(permission));
    }

    return (
      <>
        <div className={styles.permissionMatrixWrap}>
          <div className={styles.matrixTitle}>
            <KeyRound size={15} aria-hidden="true" />
            <span>{t("adminPermissions.matrixTitle")}</span>
          </div>
          <table className={styles.permissionMatrix}>
            <thead>
              <tr>
                <th scope="col">{t("adminPermissions.matrixPermission")}</th>
                {matrix.actions.map((action) => (
                  <th scope="col" key={action}>
                    {t(`adminPermissions.actions.${action}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.resources.map((resource) => {
                const displayPermission = Object.values(resource.permissions).find(Boolean);
                const resourceName = displayPermission
                  ? t(
                      `adminPermissions.catalog.permissions.${permissionTranslationSegment(displayPermission.key)}`,
                      { defaultValue: resource.name },
                    )
                  : resource.name;
                return (
                <tr key={resource.key}>
                  <th scope="row">
                    <span className={styles.matrixResourceName}>{resourceName}</span>
                    {resource.route && (
                      <code className={styles.matrixResourceRoute}>{resource.route}</code>
                    )}
                  </th>
                  {matrix.actions.map((action) => {
                    const permission = resource.permissions[action];
                    if (!permission) {
                      return <td className={styles.matrixEmptyCell} key={action} aria-hidden="true" />;
                    }

                    const enabled = enabledKeys.has(permission.key);
                    const disabled =
                      isSaving ||
                      !draft?.mode ||
                      draft.mode === "ReadOnlyAll" ||
                      !permission.isAdminAssignable ||
                      !isSupportedPermissionType(permission.permissionType) ||
                      (draft.mode === "AllExceptSelected" &&
                        !permission.includeInAllExceptSelected);

                    return (
                      <td key={permission.key}>
                        <label
                          className={`${styles.matrixCell} ${enabled ? styles.matrixCellEnabled : styles.matrixCellDisabled}`}
                          title={`${resourceName} · ${permission.key}`}
                        >
                          <input
                            type="checkbox"
                            checked={enabled}
                            disabled={disabled}
                            aria-label={`${resourceName}: ${t(`adminPermissions.actions.${action}`)} — ${enabled ? t("adminPermissions.enabled") : t("adminPermissions.disabled")}`}
                            onChange={(event) =>
                              toggleCatalogPermission(permission, event.target.checked)
                            }
                          />
                          <span className={styles.matrixStatus} aria-hidden="true" />
                        </label>
                      </td>
                    );
                  })}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {matrix.remainingPermissions.map((permission) =>
          renderPermissionRow(permission),
        )}
      </>
    );
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(adminSearch.trim());
  };

  const handleSelectAdmin = (userId: number) => {
    if (selectedAdminId === userId) return;
    if (isDirty && !window.confirm(t("adminPermissions.confirmDiscard"))) return;
    profileRequestId.current += 1;
    setSelectedAdminDetails(
      admins.find((admin) => admin.userId === userId) ?? null,
    );
    setSelectedAdminId(userId);
    setAdminSettingsView("permissions");
    setProfile(null);
    setDraft(null);
    setProfileError(false);
    setSaveError(null);
    setSaveSucceeded(false);
  };

  const handleReloadProfile = () => {
    if (isDirty && !window.confirm(t("adminPermissions.confirmDiscard"))) return;
    setSaveSucceeded(false);
    if (selectedAdminId !== null) void loadProfile(selectedAdminId);
  };

  const handleCancelChanges = () => {
    if (!profile || !draft || !isDirty) return;
    if (!window.confirm(t("adminPermissions.confirmDiscard"))) return;
    setDraft(restorePermissionDraft(profile));
    setSaveError(null);
    setSaveSucceeded(false);
  };

  const handleChangeMode = (mode: PermissionMode) => {
    setDraft((current) =>
      changePermissionMode(catalog, current ?? { mode: null, rules: [] }, mode),
    );
    setSaveError(null);
    setSaveSucceeded(false);
  };

  const handleSave = async () => {
    if (!selectedAdminId || !draft?.mode || !canSave) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveSucceeded(false);
    try {
      const request = {
        mode: draft.mode,
        ...(profile?.profileConfigured &&
        profile.version !== null &&
        profile.rowVersion !== null
          ? {
              expectedVersion: profile.version,
              expectedRowVersion: profile.rowVersion,
            }
          : {}),
        rules: draft.rules,
      };
      const response = await adminPermissionsService.updateProfile(
        selectedAdminId,
        request,
      );
      setProfile({
        userId: selectedAdminId,
        profileConfigured: true,
        profileStatus: null,
        mode: response.mode,
        version: response.version,
        rowVersion: response.rowVersion,
        rules: response.rules,
        effectivePermissions: response.effectivePermissions,
      });
      setDraft({
        mode: response.mode,
        rules: response.rules.map((rule) => ({ ...rule })),
      });
      setAdmins((current) =>
        current.map((admin) =>
          admin.userId === selectedAdminId
            ? {
                ...admin,
                hasProfile: true,
                mode: response.mode,
                version: response.version,
              }
            : admin,
        ),
      );
      setSaveSucceeded(true);
      await loadProfile(selectedAdminId);
    } catch (error) {
      setSaveError(isConcurrencyConflict(error) ? "conflict" : "general");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`${styles.page} ${workspaceMaximized && adminSettingsView === "permissions" ? styles.maximizedPage : ""}`}
    >
      <SectionHeader
        title={t("adminPermissions.title")}
        eyebrow={t("adminPermissions.eyebrow")}
        icon={<ShieldCheck size={20} />}
      />
      <p className={styles.description}>{t("adminPermissions.description")}</p>

      <div className={styles.layout}>
        <section className={styles.adminPanel} aria-labelledby="admin-list-title">
          <div className={styles.panelHeading}>
            <div className={styles.panelTitle}>
              <span className={styles.headingIcon} aria-hidden="true">
                <UsersRound size={18} />
              </span>
              <h2 id="admin-list-title">{t("adminPermissions.adminsTitle")}</h2>
            </div>
            <span className={styles.countBadge} aria-label={`${totalCount} ${t("adminPermissions.usersCountLabel")}`}>
              {totalCount}
            </span>
          </div>
          <form className={styles.searchForm} onSubmit={handleSearch}>
            <label className={styles.srOnly} htmlFor="admin-search">
              {t("adminPermissions.searchAdmins")}
            </label>
            <input
              id="admin-search"
              className={styles.searchInput}
              value={adminSearch}
              onChange={(event) => setAdminSearch(event.target.value)}
              placeholder={t("adminPermissions.searchAdmins")}
            />
            <Button type="submit" size="small" aria-label={t("common.search")}>
              <Search size={16} aria-hidden="true" />
            </Button>
          </form>

          {isLoadingAdmins ? (
            <div className={styles.state} role="status">
              {t("adminPermissions.loadingAdmins")}
            </div>
          ) : adminsError ? (
            <div className={styles.errorState} role="alert">
              <span>{t("adminPermissions.adminsLoadError")}</span>
              <Button
                size="small"
                variant="secondary"
                onClick={() => setAdminReload((current) => current + 1)}
              >
                {t("common.refresh")}
              </Button>
            </div>
          ) : admins.length === 0 ? (
            <div className={styles.state}>{t("adminPermissions.noAdmins")}</div>
          ) : (
            <ul className={styles.adminList}>
              {admins.map((admin) => (
                <li key={admin.userId}>
                  <button
                    type="button"
                    className={`${styles.adminItem} ${admin.userId === selectedAdminId ? styles.adminItemSelected : ""}`}
                    onClick={() => handleSelectAdmin(admin.userId)}
                    disabled={isSaving}
                    aria-current={admin.userId === selectedAdminId ? "true" : undefined}
                  >
                    <span className={styles.avatar} aria-hidden="true">
                      <UserRound size={17} />
                    </span>
                    <span className={styles.adminIdentity}>
                      <span className={styles.adminName}>{admin.username}</span>
                      <span className={styles.adminMode}>
                        {admin.hasProfile && admin.mode
                          ? t(`adminPermissions.modes.${admin.mode}`)
                          : t("adminPermissions.noProfile")}
                      </span>
                    </span>
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className={styles.pagination}>
            <span>
              {t("adminPermissions.pageOf", { page, pages: lastPage })}
            </span>
            <div className={styles.paginationButtons}>
              <Button
                type="button"
                variant="secondary"
                size="small"
                aria-label={t("adminPermissions.previousPage")}
                disabled={page <= 1 || isLoadingAdmins}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="small"
                aria-label={t("adminPermissions.nextPage")}
                disabled={page >= lastPage || isLoadingAdmins}
                onClick={() => setPage((current) => Math.min(lastPage, current + 1))}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </section>

        <section className={styles.profilePanel} aria-labelledby="profile-title">
          {!selectedAdmin ? (
            adminSettingsView === "otp" ? (
              <div className={styles.globalOtpConfig}>
                <Button type="button" variant="secondary" size="small" onClick={() => setAdminSettingsView("permissions")}>
                  {t("adminPermissions.otpAccess.backToAdmins")}
                </Button>
                <AdminPageOtpConfigPanel key="global-page-otp-config" />
              </div>
            ) : (
              <div className={styles.emptyProfile}>
                <span className={styles.emptyIcon} aria-hidden="true">
                  <ShieldCheck size={25} />
                </span>
                <h2 id="profile-title">{t("adminPermissions.selectAdmin")}</h2>
                <p>{t("adminPermissions.selectAdminDescription")}</p>
                <Button type="button" variant="secondary" onClick={() => setAdminSettingsView("otp")}>
                  <KeyRound size={15} aria-hidden="true" />
                  {t("adminPermissions.otpAccess.openConfig")}
                </Button>
              </div>
            )
          ) : (
            <>
              <div className={styles.profileHeader}>
                <div className={styles.profileIdentity}>
                  <span className={styles.profileIcon} aria-hidden="true">
                    <ShieldCheck size={19} />
                  </span>
                  <div>
                    <span className={styles.overline}>
                      {t("adminPermissions.permissionProfile")}
                    </span>
                    <h2 id="profile-title">
                      {adminSettingsView === "otp"
                        ? t("adminPermissions.otpAccess.title")
                        : selectedAdmin.username}
                    </h2>
                  </div>
                </div>
                {adminSettingsView === "permissions" && (
                  <div className={styles.profileHeaderActions}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="small"
                      disabled={isLoadingProfile || isSaving}
                      onClick={handleReloadProfile}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      {t("common.refresh")}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="small"
                      aria-label={t(workspaceMaximized ? "adminPermissions.exitFullscreen" : "adminPermissions.enterFullscreen")}
                      aria-pressed={workspaceMaximized}
                      onClick={() => setWorkspaceMaximized((current) => !current)}
                    >
                      {workspaceMaximized ? (
                        <Minimize2 size={15} aria-hidden="true" />
                      ) : (
                        <Maximize2 size={15} aria-hidden="true" />
                      )}
                      {t(workspaceMaximized ? "adminPermissions.exitFullscreen" : "adminPermissions.enterFullscreen")}
                    </Button>
                  </div>
                )}
              </div>

              <div className={styles.adminViewTabs} role="tablist" aria-label={t("adminPermissions.adminSettingsTabs")}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminSettingsView === "permissions"}
                  className={adminSettingsView === "permissions" ? styles.adminViewTabSelected : styles.adminViewTab}
                  onClick={() => setAdminSettingsView("permissions")}
                >
                  <ShieldCheck size={15} aria-hidden="true" />
                  {t("adminPermissions.permissionProfile")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminSettingsView === "otp"}
                  className={adminSettingsView === "otp" ? styles.adminViewTabSelected : styles.adminViewTab}
                  onClick={() => setAdminSettingsView("otp")}
                >
                  <KeyRound size={15} aria-hidden="true" />
                  {t("adminPermissions.otpAccess.tab")}
                </button>
              </div>

              {adminSettingsView === "permissions" ? (isLoadingCatalog || isLoadingProfile ? (
                <div className={styles.state} role="status">
                  {t("adminPermissions.loadingProfile")}
                </div>
              ) : catalogError ? (
                <div className={styles.errorState} role="alert">
                  <span>{t("adminPermissions.catalogLoadError")}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => setCatalogReload((current) => current + 1)}
                  >
                    {t("common.refresh")}
                  </Button>
                </div>
              ) : profileError ? (
                <div className={styles.errorState} role="alert">
                  <div>
                    <span>{t("adminPermissions.profileLoadError")}</span>
                    {saveSucceeded && (
                      <div className={styles.successState} role="status">
                        {t("adminPermissions.saveSuccess")}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={handleReloadProfile}
                  >
                    {t("common.refresh")}
                  </Button>
                </div>
              ) : profile && draft ? (
                <>
                  {!profile.profileConfigured && (
                    <div className={styles.notice}>
                      {t("adminPermissions.profileNotConfigured")}
                    </div>
                  )}

                  <div className={styles.modeSection}>
                    <label className={styles.modeLabel} htmlFor="permission-mode">
                      {t("adminPermissions.mode")}
                    </label>
                    <select
                      id="permission-mode"
                      className={styles.modeSelect}
                      value={draft.mode ?? ""}
                      onChange={(event) =>
                        isPermissionMode(event.target.value) &&
                        handleChangeMode(event.target.value)
                      }
                      disabled={isSaving}
                    >
                      <option value="" disabled>
                        {t("adminPermissions.chooseMode")}
                      </option>
                      {(
                        [
                          "ReadOnlyAll",
                          "FullAccess",
                          "AllExceptSelected",
                          "Custom",
                        ] as const
                      ).map((mode) => (
                        <option key={mode} value={mode}>
                          {t(`adminPermissions.modes.${mode}`)}
                        </option>
                      ))}
                    </select>
                    <p className={styles.modeHint}>
                      {draft.mode
                        ? t(`adminPermissions.modeDescriptions.${draft.mode}`)
                        : t("adminPermissions.modeRequired")}
                    </p>
                  </div>

                  <div className={styles.permissionSummary} aria-live="polite">
                    <span className={styles.enabledSummary}>
                      <i aria-hidden="true" />
                      {t("adminPermissions.enabledCount", { count: enabledCount })}
                    </span>
                    <span className={styles.disabledSummary}>
                      <i aria-hidden="true" />
                      {t("adminPermissions.disabledCount", { count: disabledCount })}
                    </span>
                    <span className={styles.totalSummary}>
                      <i aria-hidden="true" />
                      {t("adminPermissions.totalCount", { count: totalCountPermissions })}
                    </span>
                  </div>

                  <label className={styles.catalogSearchLabel} htmlFor="catalog-search">
                    {t("adminPermissions.filterCatalog")}
                  </label>
                  <div className={styles.catalogSearch}>
                    <Search className={styles.catalogSearchIcon} size={16} aria-hidden="true" />
                    <input
                      id="catalog-search"
                      className={styles.searchInput}
                      value={catalogSearch}
                      onChange={(event) => setCatalogSearch(event.target.value)}
                      placeholder={t("adminPermissions.filterCatalog")}
                    />
                  </div>

                  {unsupportedCatalog && (
                    <div className={styles.warning} role="alert">
                      {t("adminPermissions.unsupportedCatalogType")}
                    </div>
                  )}

                  <div className={styles.permissionWorkspace}>
                    {workspaceItems.length === 0 ? (
                      <div className={styles.state}>
                        {t("adminPermissions.noPermissionMatches")}
                      </div>
                    ) : (
                      <>
                        <nav
                          className={styles.workspaceModuleNav}
                          aria-label={t("adminPermissions.workspaceModules")}
                        >
                          <h3 className={styles.workspaceNavHeading}>
                            {t("adminPermissions.workspaceModules")}
                          </h3>
                          <div className={styles.workspaceModuleList}>
                            {workspaceItems.map((item) => {
                              const ModuleIcon = MODULE_ICONS[item.iconKey] ?? ShieldCheck;
                              const isSelected = item.key === selectedWorkspaceItem?.key;

                              return (
                                <button
                                  type="button"
                                  key={item.key}
                                  className={`${styles.workspaceModuleButton} ${isSelected ? styles.workspaceModuleSelected : ""}`}
                                  aria-current={isSelected ? "true" : undefined}
                                  onClick={() => {
                                    setSelectedWorkspaceModuleKey(item.key);
                                    setSelectedWorkspaceSubmoduleKey(
                                      item.group?.childModules[0]?.moduleKey ?? null,
                                    );
                                  }}
                                >
                                  <ModuleIcon className={styles.moduleIcon} size={16} aria-hidden="true" />
                                  <span className={styles.workspaceModuleName}>{item.title}</span>
                                  {item.permissionCount > 0 && (
                                    <span className={styles.workspaceModuleCount}>
                                      {item.permissionCount}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </nav>

                        <section className={styles.workspaceContent} aria-label={selectedWorkspaceItem?.title}>
                          {selectedWorkspaceItem && (
                            <div className={styles.workspaceDetail}>
                              <header className={styles.workspaceDetailHeader}>
                                <div>
                                  <span className={styles.overline}>
                                    {t("adminPermissions.permissionProfile")}
                                  </span>
                                  <h3>{selectedWorkspaceItem.title}</h3>
                                </div>
                                {selectedWorkspaceItem.permissionCount > 0 && (
                                  <span className={styles.moduleCount}>
                                    {selectedWorkspaceItem.permissionCount}
                                  </span>
                                )}
                              </header>
                              {selectedWorkspaceItem.key === "dashboard" ? (
                                <div className={styles.workspaceParentPermissions}>
                                  {dashboardPermission && renderPermissionRow(dashboardPermission)}
                                </div>
                              ) : selectedWorkspaceItem.group ? (
                                <>
                                  <div className={styles.workspaceParentPermissions}>
                                    {(
                                      catalog.find(
                                        (module) =>
                                          module.moduleKey ===
                                          selectedWorkspaceItem.group?.parentModuleKey,
                                      )?.permissions ?? [selectedWorkspaceItem.group.parentPermission]
                                    ).map((permission) =>
                                      renderPermissionRow(permission, true),
                                    )}
                                  </div>

                                  {selectedWorkspaceItem.group.childModules.length > 0 && (
                                    <>
                                      <nav
                                        className={styles.workspaceSubmoduleNav}
                                        aria-label={t("adminPermissions.subsections")}
                                      >
                                        <h4>{t("adminPermissions.subsections")}</h4>
                                        <div className={styles.workspaceSubmoduleList}>
                                          {selectedWorkspaceItem.group.childModules.map((module) => (
                                            <button
                                              type="button"
                                              key={module.moduleKey}
                                              className={`${styles.workspaceSubmoduleButton} ${selectedWorkspaceSubmodule?.moduleKey === module.moduleKey ? styles.workspaceSubmoduleSelected : ""}`}
                                              aria-pressed={selectedWorkspaceSubmodule?.moduleKey === module.moduleKey}
                                              onClick={() =>
                                                setSelectedWorkspaceSubmoduleKey(module.moduleKey)
                                              }
                                            >
                                              <span>{t(`adminPermissions.catalog.modules.${module.moduleKey}`, { defaultValue: module.name })}</span>
                                              <span className={styles.workspaceModuleCount}>
                                                {module.permissions.length}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                      </nav>
                                      {selectedWorkspaceSubmodule && (
                                        <div className={styles.workspacePermissionContent}>
                                          <h4>{t(`adminPermissions.catalog.modules.${selectedWorkspaceSubmodule.moduleKey}`, { defaultValue: selectedWorkspaceSubmodule.name })}</h4>
                                          {renderPermissionMatrix(selectedWorkspaceSubmodule)}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </>
                              ) : selectedWorkspaceItem.module ? (
                                <div className={styles.workspacePermissionContent}>
                                  {renderPermissionMatrix(selectedWorkspaceItem.module)}
                                </div>
                              ) : null}
                            </div>
                          )}
                        </section>
                      </>
                    )}
                  </div>

                  {saveError && (
                    <div className={styles.errorState} role="alert">
                      <span>
                        {saveError === "conflict"
                          ? t("adminPermissions.concurrencyConflict")
                          : t("adminPermissions.saveError")}
                      </span>
                      {saveError === "conflict" && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="small"
                          disabled={isSaving}
                          onClick={handleReloadProfile}
                        >
                          {t("adminPermissions.reloadLatest")}
                        </Button>
                      )}
                    </div>
                  )}
                  {saveSucceeded && (
                    <div className={styles.successState} role="status">
                      {t("adminPermissions.saveSuccess")}
                    </div>
                  )}

                  <div className={styles.saveBar}>
                    <span className={styles.saveHint}>
                      {isDirty
                        ? t("adminPermissions.unsavedChanges")
                        : t("adminPermissions.noChanges")}
                    </span>
                    <div className={styles.saveActions}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="small"
                        disabled={!isDirty || isSaving}
                        onClick={handleCancelChanges}
                      >
                        {t("adminPermissions.cancelChanges")}
                      </Button>
                      <Button
                        type="button"
                        disabled={!canSave}
                        aria-busy={isSaving}
                        onClick={() => void handleSave()}
                      >
                        {isSaving ? (
                          <RefreshCw size={16} aria-hidden="true" />
                        ) : (
                          <Save size={16} aria-hidden="true" />
                        )}
                        {isSaving
                          ? t("common.saving")
                          : t("adminPermissions.saveChanges")}
                      </Button>
                    </div>
                  </div>
                </>
              ) : null) : <AdminPageOtpConfigPanel key="global-page-otp-config" />}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
