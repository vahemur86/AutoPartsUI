import type { FC, PropsWithChildren } from "react";
import { Outlet } from "react-router-dom";
import { useAppSelector } from "@/store/hooks";
import { isPermissionManagedAdminRole } from "@/constants/locationPermissions";
import { RequirePermission } from "./RequirePermission";

interface RequireAdminPermissionProps extends PropsWithChildren {
  permissionKey: string;
}

export const RequireAdminPermission: FC<RequireAdminPermissionProps> = ({
  children,
  permissionKey,
}) => {
  const role = useAppSelector((state) => state.auth.user?.role);

  if (!isPermissionManagedAdminRole(role)) {
    return children ? <>{children}</> : <Outlet />;
  }

  return (
    <RequirePermission permissionKey={permissionKey}>
      {children}
    </RequirePermission>
  );
};
