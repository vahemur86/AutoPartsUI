import type { FC } from "react";
import { useNavigate } from "react-router-dom";

// icons
import {
  Settings,
  Home,
  Warehouse,
  ShoppingBag,
  PackageSearch,
  Users,
  UserCircle,
  FileText,
  Calculator,
  Car,
} from "lucide-react";

// hooks
import { useActiveRoute } from "@/hooks/useIsActive";
import { useEffectivePermissions } from "@/permissions/effectivePermissionsContext";
import { useAppSelector } from "@/store/hooks";
import { hasAnySettingsPermission } from "@/constants/settingsPermissions";
import {
  isPermissionManagedAdminRole,
  LOCATION_PERMISSION_KEYS,
} from "@/constants/locationPermissions";

// styles
import styles from "./BottomNav.module.css";

export const BottomNav: FC = () => {
  const navigate = useNavigate();

  const { isActive } = useActiveRoute();
  const { hasPermission } = useEffectivePermissions();
  const role = useAppSelector((state) => state.auth.user?.role);
  const isAdminPermissionManaged = isPermissionManagedAdminRole(role);

  const navItems = [
    {
      path: "/finance-reports/dashboard",
      icon: Home,
      label: "Dashboard",
    },
    {
      path: "/settings",
      icon: Settings,
      label: "Settings",
    },
    {
      path: "/products",
      icon: PackageSearch,
      label: "Products",
    },
    {
      path: "/warehouses",
      icon: Warehouse,
      label: "Warehouses",
    },
    {
      path: "/shops",
      icon: ShoppingBag,
      label: "Shops",
    },
    {
      path: "/users",
      icon: Users,
      label: "User Management",
    },
    {
      path: "/customers",
      icon: UserCircle,
      label: "Customers",
    },
    {
      path: "/calculator",
      icon: Calculator,
      label: "Calculator",
      available: true,
    },
    {
      path: "/carCatalyst",
      icon: Car,
      label: "carCatalyst",
    },
    {
      path: "/reports",
      icon: FileText,
      label: "Reports",
    },
  ];

  return (
    <nav className={styles.bottomNav}>
      {navItems
        .filter((item) => {
          if (item.path === "/calculator") {
            return hasPermission("calculator.view");
          }
          if (
            item.path === "/finance-reports/dashboard" &&
            isAdminPermissionManaged
          ) {
            return (
              hasPermission("analytics.view") &&
              hasPermission("analytics.finance-reports.dashboard.view")
            );
          }
          if (item.path === "/settings") {
            return hasAnySettingsPermission(hasPermission);
          }
          if (item.path === "/warehouses" && isAdminPermissionManaged) {
            return (
              hasPermission(LOCATION_PERMISSION_KEYS.parent) &&
              hasPermission(LOCATION_PERMISSION_KEYS.warehouses)
            );
          }
          if (item.path === "/shops" && isAdminPermissionManaged) {
            return (
              hasPermission(LOCATION_PERMISSION_KEYS.parent) &&
              hasPermission(LOCATION_PERMISSION_KEYS.shops)
            );
          }
          return true;
        })
        .map((item) => {
        const Icon = item.icon;
        const active = isActive(item.path);
        const available = "available" in item && item.available;
        return (
          <button
            key={item.path}
            type="button"
            className={`${styles.navItem} ${active ? styles.active : ""} ${!available ? styles.unavailable : ""}`}
            onClick={available ? () => navigate(item.path) : undefined}
            disabled={!available}
            aria-label={item.label}
            aria-disabled={!available}
            title={available ? item.label : `${item.label} (Unavailable)`}
          >
            <Icon
              size={24}
              className={styles.icon}
              color={active ? "#ECF15E" : "#CCCCCC"}
            />
          </button>
        );
        })}
    </nav>
  );
};
