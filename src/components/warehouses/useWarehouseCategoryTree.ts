import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getCategoriesTree } from "@/services/settings/productSettings";
import type { CategoryNode } from "@/types/settings";
import { getApiErrorMessage } from "@/utils";

export const useWarehouseCategoryTree = (
  enabled: boolean,
  cashRegisterId?: number,
) => {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setCategories([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setIsLoading(true);
    setError(null);

    getCategoriesTree(cashRegisterId)
      .then((response) => {
        if (active) setCategories(response.rootCategories);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setCategories([]);
          setError(
            getApiErrorMessage(
              requestError,
              t("warehouses.products.filters.categoryLoadErrorFallback"),
            ),
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cashRegisterId, enabled, retryCount, t]);

  const retry = useCallback(() => {
    setRetryCount((current) => current + 1);
  }, []);

  return { categories, isLoading, error, retry };
};
