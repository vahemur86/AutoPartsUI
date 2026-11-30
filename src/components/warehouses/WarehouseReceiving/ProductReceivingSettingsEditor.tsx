import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import { Button, Modal, TextField } from "@/ui-kit";
import { getApiErrorMessage } from "@/utils";
import { warehouseReceivingService } from "@/services/warehouseReceiving";
import type { ProductReceivingSettings } from "@/types/warehouseReceiving";
import styles from "./WarehouseReceiving.module.css";

interface ProductReceivingSettingsEditorProps {
  product: { id: number; code: string; name?: string | null };
  onClose: () => void;
  onSaved: (settings: ProductReceivingSettings) => void;
}

export const ProductReceivingSettingsEditor = ({
  product,
  onClose,
  onSaved,
}: ProductReceivingSettingsEditorProps) => {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<ProductReceivingSettings | null>(null);
  const [weightKg, setWeightKg] = useState("");
  const [volume, setVolume] = useState("");
  const [markupPercentage, setMarkupPercentage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;
    warehouseReceivingService
      .getProductReceivingSettings(product.id)
      .then((response) => {
        if (!active) return;
        setSettings(response);
        setWeightKg(response.weightKg == null ? "" : String(response.weightKg));
        setVolume(response.volume == null ? "" : String(response.volume));
        setMarkupPercentage(
          response.markupPercentage == null ? "" : String(response.markupPercentage),
        );
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(getApiErrorMessage(
            error,
            t("warehouses.receiving.errors.loadProductSettings"),
          ));
          onClose();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [onClose, product.id, t]);

  const save = async () => {
    if (savingRef.current) return;
    const values = [weightKg, volume, markupPercentage].map((value) =>
      value.trim() === "" ? null : Number(value.replace(",", ".")),
    );
    if (values.some((value) => value !== null && (!Number.isFinite(value) || value < 0))) {
      toast.error(t("warehouses.receiving.errors.invalidProductSettings"));
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await warehouseReceivingService.updateProductReceivingSettings(
        product.id,
        {
          weightKg: values[0],
          volume: values[1],
          markupPercentage: values[2],
        },
      );
      setSettings(updated);
      onSaved(updated);
      toast.success(t("warehouses.receiving.success.productSettingsSaved"));
      onClose();
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.saveProductSettings"),
      ));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={t("warehouses.receiving.productSettingsTitle", {
        product: product.name || product.code,
      })}
      className={styles.productSettingsModal}
      footer={settings && !loading ? (
        <div className={styles.formActions}>
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={saving}
          >
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={() => void save()} disabled={saving}>
            {saving ? t("common.loading") : t("common.save")}
          </Button>
        </div>
      ) : undefined}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      preventClose={saving}
    >
      {loading || !settings ? (
        <p>{t("common.loading")}</p>
      ) : (
        <div className={styles.productSettingsForm}>
          <p className={styles.settingsIntro}>
            {t("warehouses.receiving.productSettingsGeneralHint")}
          </p>
          <TextField
            type="number"
            min="0"
            step="any"
            label={t("warehouses.receiving.fields.weightKg")}
            suffix="kg"
            value={weightKg}
            onChange={(event) => setWeightKg(event.target.value)}
            disabled={saving}
          />
          <p className={styles.settingsHint}>
            {t("warehouses.receiving.productSettingsHints.weight")}
          </p>
          <TextField
            type="number"
            min="0"
            step="any"
            label={t("warehouses.receiving.fields.volume")}
            value={volume}
            onChange={(event) => setVolume(event.target.value)}
            disabled={saving}
          />
          <p className={styles.settingsHint}>
            {t("warehouses.receiving.productSettingsHints.volume")}
          </p>
          <TextField
            type="number"
            min="0"
            step="any"
            label={t("warehouses.receiving.fields.markupPercentage")}
            suffix="%"
            value={markupPercentage}
            onChange={(event) => setMarkupPercentage(event.target.value)}
            disabled={saving}
          />
          <p className={styles.settingsHint}>
            {t("warehouses.receiving.productSettingsHints.markup")}
          </p>
          <details className={styles.settingsExample}>
            <summary>{t("warehouses.receiving.productSettingsExampleTitle")}</summary>
            <p>{t("warehouses.receiving.productSettingsExample")}</p>
          </details>
          <p className={styles.settingsSnapshotHint}>
            {t("warehouses.receiving.productSettingsSnapshotHint")}
          </p>
        </div>
      )}
    </Modal>
  );
};
