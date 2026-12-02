import type { FC, PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router-dom";
import { useEffectivePermissions } from "./effectivePermissionsContext";
import styles from "./RequirePermission.module.css";

interface RequirePermissionProps extends PropsWithChildren {
  permissionKey: string;
}

export const RequirePermission: FC<RequirePermissionProps> = ({
  children,
  permissionKey,
}) => {
  const { t } = useTranslation();
  const { status, hasPermission } = useEffectivePermissions();

  if (status === "loading") {
    return (
      <div className={styles.state} role="status">
        {t("permissionAccess.loading")}
      </div>
    );
  }

  if (!hasPermission(permissionKey)) {
    return (
      <div className={styles.state} role="alert">
        <h1>{t("permissionAccess.deniedTitle")}</h1>
        <p>
          {status === "error"
            ? t("permissionAccess.verificationFailed")
            : t("permissionAccess.deniedDescription")}
        </p>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
