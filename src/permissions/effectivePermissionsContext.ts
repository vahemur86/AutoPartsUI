import { createContext, useContext } from "react";
import {
  createEffectivePermissionsSnapshot,
  type EffectivePermissionsSnapshot,
} from "./effectivePermissionsState";

export interface EffectivePermissionsContextValue
  extends EffectivePermissionsSnapshot {
  hasPermission: (permissionKey: string) => boolean;
}

export const EffectivePermissionsContext =
  createContext<EffectivePermissionsContextValue>({
    ...createEffectivePermissionsSnapshot("unauthenticated"),
    hasPermission: () => false,
  });

export const useEffectivePermissions = () =>
  useContext(EffectivePermissionsContext);
