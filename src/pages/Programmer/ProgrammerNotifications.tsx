import { useCallback, useEffect, useRef, useState } from "react";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { Bell, Check, LoaderCircle } from "lucide-react";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import { programmerServiceOrdersService, type ProgrammerNotification } from "@/services/programmerServiceOrders";
import styles from "./ProgrammerNotifications.module.css";

const MAX_NOTIFICATIONS = 30;

type ConnectionState = "connecting" | "connected" | "reconnecting" | "disconnected";

type Props = {
  accessToken: string | null;
  onOpenNotification: (notification: ProgrammerNotification) => void;
  onNotificationReceived: () => void;
};

const getDateLocale = (language: string) => {
  const languageCode = language.toLowerCase().split("-")[0];
  if (languageCode === "am" || languageCode === "hy") return "hy-AM";
  if (languageCode === "ru") return "ru-RU";
  return "en-US";
};

const formatTimestamp = (value: string, language: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(getDateLocale(language), { dateStyle: "medium", timeStyle: "short" }).format(date);
};

export const ProgrammerNotifications = ({ accessToken, onOpenNotification, onNotificationReceived }: Props) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<ProgrammerNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const rootRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef(new Set<string>());
  const liveNotificationsRef = useRef(new Map<string, ProgrammerNotification>());
  const onNotificationReceivedRef = useRef(onNotificationReceived);
  const onOpenNotificationRef = useRef(onOpenNotification);
  onNotificationReceivedRef.current = onNotificationReceived;
  onOpenNotificationRef.current = onOpenNotification;

  const loadNotifications = useCallback(async () => {
    if (!accessToken) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const result = await programmerServiceOrdersService.getProgrammerNotifications();
      const returnedIds = new Set(result.items.map((item) => item.id));
      result.items.forEach((item) => {
        seenIdsRef.current.add(item.id);
        liveNotificationsRef.current.delete(item.id);
      });
      const missedByFetch = [...liveNotificationsRef.current.values()].filter((item) => !returnedIds.has(item.id));
      setNotifications([...result.items, ...missedByFetch]
        .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
        .slice(0, MAX_NOTIFICATIONS));
      setUnreadCount(result.unreadCount + missedByFetch.filter((item) => !item.readAt).length);
    } catch (loadError: unknown) {
      const message = loadError instanceof Error ? loadError.message : t("programmerServiceOrders.notificationsLoadFailed");
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, t]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!accessToken) {
      setConnectionState("disconnected");
      return;
    }
    const apiBase = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");
    if (!apiBase) {
      setConnectionState("disconnected");
      return;
    }
    const hubBase = apiBase.endsWith("/api") ? apiBase : `${apiBase}/api`;
    const connection = new HubConnectionBuilder()
      .withUrl(`${hubBase}/hubs/programmer-notifications`, { accessTokenFactory: () => accessToken })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();
    let active = true;
    let retryAttempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const retryDelays = [1000, 2000, 5000, 10000, 30000];

    connection.on("ProgrammerNotificationCreated", (notification: ProgrammerNotification) => {
      if (!notification?.id || seenIdsRef.current.has(notification.id)) return;
      seenIdsRef.current.add(notification.id);
      liveNotificationsRef.current.set(notification.id, notification);
      setNotifications((current) => [notification, ...current.filter((item) => item.id !== notification.id)].slice(0, MAX_NOTIFICATIONS));
      if (!notification.readAt) setUnreadCount((count) => count + 1);
      const text = getNotificationText(notification);
      toast.info(`${text.title}: ${text.message}`);
      onNotificationReceivedRef.current();
    });
    connection.onreconnecting(() => setConnectionState("reconnecting"));
    connection.onreconnected(async () => {
      setConnectionState("connected");
      setError("");
      retryAttempt = 0;
      await loadNotifications();
    });

    const startConnection = async () => {
      if (!active || connection.state !== "Disconnected") return;
      try {
        await connection.start();
        if (!active) return;
        retryAttempt = 0;
        setError("");
        setConnectionState("connected");
      } catch (connectionError: unknown) {
        if (!active) return;
        setConnectionState("disconnected");
        setError(connectionError instanceof Error ? connectionError.message : t("programmerServiceOrders.notificationsConnectionFailed"));
        const delay = retryDelays[Math.min(retryAttempt, retryDelays.length - 1)];
        retryAttempt += 1;
        retryTimer = setTimeout(() => void startConnection(), delay);
      }
    };
    connection.onclose(() => {
      if (!active) return;
      setConnectionState("disconnected");
      const delay = retryDelays[Math.min(retryAttempt, retryDelays.length - 1)];
      retryAttempt += 1;
      retryTimer = setTimeout(() => void startConnection(), delay);
    });
    void startConnection();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      void connection.stop();
    };
  }, [accessToken, loadNotifications, t]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const markRead = async (notification: ProgrammerNotification) => {
    if (notification.readAt || busyIds.includes(notification.id)) return;
    setBusyIds((current) => [...current, notification.id]);
    try {
      await programmerServiceOrdersService.markProgrammerNotificationRead(notification.id);
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt } : item));
      const liveItem = liveNotificationsRef.current.get(notification.id);
      if (liveItem) liveNotificationsRef.current.set(notification.id, { ...liveItem, readAt });
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (markError: unknown) {
      toast.error(markError instanceof Error ? markError.message : t("programmerServiceOrders.notificationActionFailed"));
      throw markError;
    } finally {
      setBusyIds((current) => current.filter((id) => id !== notification.id));
    }
  };

  const openNotification = async (notification: ProgrammerNotification) => {
    if (!notification.readAt) {
      try {
        await markRead(notification);
      } catch {
        return;
      }
    }
    setIsOpen(false);
    onOpenNotificationRef.current(notification);
  };

  const getNotificationText = (notification: ProgrammerNotification) => {
    if (notification.type === "EcuServiceOrderCreated") {
      const agent = notification.message.match(/^Agent\s+(.+?)\s+submitted a new ECU service order\.?$/i)?.[1];
      return {
        title: t("programmerServiceOrders.newOrderNotificationTitle", { defaultValue: "New ECU service order" }),
        message: agent
          ? t("programmerServiceOrders.newOrderNotificationMessage", { agent, defaultValue: "Agent {{agent}} submitted a new ECU service order." })
          : notification.message,
      };
    }
    if (notification.type !== "EcuServicePaymentSubmitted") return { title: notification.title, message: notification.message };
    const amount = notification.message.match(/([\d,.]+)\s*AMD/i)?.[1] ?? "";
    return {
      title: t("programmerServiceOrders.paymentNotificationTitle", { defaultValue: "Agent payment request" }),
      message: t("programmerServiceOrders.paymentNotificationMessage", {
        amount,
        defaultValue: "An Agent submitted a payment request for {{amount}} AMD. It is awaiting your confirmation.",
      }),
    };
  };
  const connectionLabel = t(`programmerServiceOrders.connection.${connectionState}`);

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={`${styles.bellButton} ${isOpen ? styles.bellButtonOpen : ""}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={t("programmerServiceOrders.notificationsButton", { count: unreadCount })}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && <span className={styles.badge}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {isOpen && (
        <section className={styles.popover} role="dialog" aria-label={t("programmerServiceOrders.notifications")}>
          <header className={styles.popoverHeader}>
            <div>
              <h2>{t("programmerServiceOrders.notifications")}</h2>
              <p>{t("programmerServiceOrders.unreadCount", { count: unreadCount })}</p>
            </div>
            <span className={`${styles.connection} ${styles[`connection_${connectionState}`]}`}>
              <span />{connectionLabel}
            </span>
          </header>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {isLoading ? (
            <div className={styles.loading}><LoaderCircle size={20} className={styles.spinner} />{t("programmerServiceOrders.notificationsLoading")}</div>
          ) : notifications.length === 0 ? (
            <div className={styles.empty}>{t("programmerServiceOrders.noNotifications")}</div>
          ) : (
            <div className={styles.list}>
              {notifications.map((notification) => (
                <article key={notification.id} className={`${styles.item} ${notification.readAt ? "" : styles.unread}`}>
                  <button type="button" className={styles.itemContent} onClick={() => void openNotification(notification)}>
                    <span className={styles.itemHeading}>
                        <strong>{getNotificationText(notification).title}</strong>
                        {!notification.readAt && <span className={styles.unreadDot} aria-label={t("programmerServiceOrders.unread")} />}
                      </span>
                      <span className={styles.message}>{getNotificationText(notification).message}</span>
                    <time dateTime={notification.createdAt}>{formatTimestamp(notification.createdAt, i18n.resolvedLanguage || i18n.language)}</time>
                  </button>
                  {!notification.readAt && (
                    <button
                      type="button"
                      className={styles.markReadButton}
                      onClick={() => void markRead(notification).catch(() => undefined)}
                      disabled={busyIds.includes(notification.id)}
                      aria-label={t("programmerServiceOrders.markRead")}
                      title={t("programmerServiceOrders.markRead")}
                    >
                      {busyIds.includes(notification.id) ? <LoaderCircle size={15} className={styles.spinner} /> : <Check size={15} />}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
          {!isLoading && error && <button type="button" className={styles.retryButton} onClick={() => void loadNotifications()}>{t("programmerServiceOrders.retry")}</button>}
        </section>
      )}
    </div>
  );
};
