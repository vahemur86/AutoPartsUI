import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type PropsWithChildren,
} from "react";
import { useAppSelector } from "@/store/hooks";
import { useLocation } from "react-router-dom";
import { effectivePermissionsService } from "@/services/effectivePermissions";
import {
  canAccessPermission,
  createEffectivePermissionsSnapshot,
  shouldFetchEffectivePermissions,
  type EffectivePermissionsSnapshot,
} from "./effectivePermissionsState";
import { EffectivePermissionsContext } from "./effectivePermissionsContext";

interface StoredSnapshot extends EffectivePermissionsSnapshot {
  token: string | null;
  role: string | null;
}

export const EffectivePermissionsProvider: FC<PropsWithChildren> = ({
  children,
}) => {
  const { isAuthenticated, token, user } = useAppSelector(
    (state) => state.auth,
  );
  const role = user?.role?.toLowerCase() ?? null;
  const { pathname } = useLocation();
  const canQuery = shouldFetchEffectivePermissions(
    isAuthenticated,
    token,
    role,
    pathname,
  );
  const [storedSnapshot, setStoredSnapshot] = useState<StoredSnapshot>({
    token: null,
    role: null,
    ...createEffectivePermissionsSnapshot("loading"),
  });
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    if (!canQuery) {
      setStoredSnapshot({
        token,
        role,
        ...createEffectivePermissionsSnapshot("unauthenticated"),
      });
      return;
    }

    setStoredSnapshot({
      token,
      role,
      ...createEffectivePermissionsSnapshot("loading"),
    });
    try {
      const permissionKeys =
        await effectivePermissionsService.getCurrentUserPermissions();
      if (currentRequestId === requestId.current) {
        setStoredSnapshot({
          token,
          role,
          ...createEffectivePermissionsSnapshot("ready", permissionKeys),
        });
      }
    } catch {
      if (currentRequestId === requestId.current) {
        setStoredSnapshot({
          token,
          role,
          ...createEffectivePermissionsSnapshot("error"),
        });
      }
    }
  }, [canQuery, role, token]);

  useEffect(() => {
    void refresh();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      requestId.current += 1;
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refresh]);

  const snapshot: EffectivePermissionsSnapshot =
    canQuery &&
    storedSnapshot.token === token &&
    storedSnapshot.role === role
      ? storedSnapshot
      : canQuery
        ? createEffectivePermissionsSnapshot("loading")
        : createEffectivePermissionsSnapshot("unauthenticated");

  const value = useMemo(
    () => ({
      ...snapshot,
      hasPermission: (permissionKey: string) =>
        canAccessPermission(snapshot, permissionKey),
    }),
    [snapshot],
  );

  return (
    <EffectivePermissionsContext.Provider value={value}>
      {children}
    </EffectivePermissionsContext.Provider>
  );
};
