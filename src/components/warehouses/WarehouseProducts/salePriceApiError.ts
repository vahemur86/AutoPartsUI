import axios from "axios";

type Translator = (key: string) => string;

const getBackendError = (error: unknown): string | null => {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data;
  if (!data || typeof data !== "object") return null;
  const message = (data as { error?: unknown }).error;
  return typeof message === "string" && message.trim() ? message : null;
};

export const getSalePriceErrorMessage = (
  error: unknown,
  t: Translator,
): string | null => {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (status === 401) return null;
  if (status === 400) {
    return getBackendError(error) ?? t("warehouses.products.price.errors.invalidRequest");
  }
  if (status === 403) return t("warehouses.products.price.errors.forbidden");
  if (status === 404) return t("warehouses.products.price.errors.notFound");
  if (status === 500) return t("warehouses.products.price.errors.server");
  return t("warehouses.products.price.errors.request");
};
