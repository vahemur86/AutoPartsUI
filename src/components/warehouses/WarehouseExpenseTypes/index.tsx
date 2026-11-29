import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { Plus, Pencil, Trash2 } from "lucide-react";

import { Button, ConfirmationModal, Modal, Select, TextField } from "@/ui-kit";
import { getApiErrorMessage } from "@/utils";
import { warehouseReceivingService } from "@/services/warehouseReceiving";
import { AllocationMethodHelp } from "@/components/warehouses/WarehouseReceiving/AllocationMethodHelp";
import type {
  ExpenseAllocationMethod,
  WarehouseExpenseType,
} from "@/types/warehouseReceiving";
import styles from "./WarehouseExpenseTypes.module.css";

const allocationMethods: ExpenseAllocationMethod[] = [1, 2, 3, 4, 5, 6];
type ExpenseTypeInput = Pick<
  WarehouseExpenseType,
  "name" | "defaultAllocationMethod" | "isCapitalizable"
>;

export const WarehouseExpenseTypes = () => {
  const { t } = useTranslation();
  const [expenseTypes, setExpenseTypes] = useState<WarehouseExpenseType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [editing, setEditing] = useState<WarehouseExpenseType | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deactivating, setDeactivating] = useState<WarehouseExpenseType | null>(null);
  const [name, setName] = useState("");
  const [allocationMethod, setAllocationMethod] =
    useState<ExpenseAllocationMethod>(1);
  const [isCapitalizable, setIsCapitalizable] = useState(true);

  const loadExpenseTypes = useCallback(async () => {
    setLoading(true);
    try {
      setExpenseTypes(await warehouseReceivingService.listExpenseTypes(false));
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.receiving.errors.loadExpenseTypes"),
      ));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadExpenseTypes();
  }, [loadExpenseTypes]);

  const openNewForm = () => {
    setEditing(null);
    setName("");
    setAllocationMethod(1);
    setIsCapitalizable(true);
    setShowForm(true);
  };

  const openEditForm = (expenseType: WarehouseExpenseType) => {
    setEditing(expenseType);
    setName(expenseType.name);
    setAllocationMethod(expenseType.defaultAllocationMethod);
    setIsCapitalizable(expenseType.isCapitalizable);
    setShowForm(true);
  };

  const save = async () => {
    if (savingRef.current) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error(t("warehouses.expenseTypes.errors.nameRequired"));
      return;
    }

    const input: ExpenseTypeInput = {
      name: trimmedName,
      defaultAllocationMethod: allocationMethod,
      isCapitalizable,
    };
    savingRef.current = true;
    setSaving(true);
    try {
      if (editing) {
        await warehouseReceivingService.updateExpenseType(editing.id, input);
        toast.success(t("warehouses.expenseTypes.success.updated"));
      } else {
        await warehouseReceivingService.createExpenseType(input);
        toast.success(t("warehouses.expenseTypes.success.created"));
      }
      setShowForm(false);
      await loadExpenseTypes();
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t(editing
          ? "warehouses.expenseTypes.errors.update"
          : "warehouses.expenseTypes.errors.create"),
      ));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!deactivating || saving || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await warehouseReceivingService.deactivateExpenseType(deactivating.id);
      setExpenseTypes((current) => current.map((expenseType) =>
        expenseType.id === deactivating.id
          ? { ...expenseType, isActive: false }
          : expenseType,
      ));
      setDeactivating(null);
      toast.success(t("warehouses.expenseTypes.success.deactivated"));
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(
        error,
        t("warehouses.expenseTypes.errors.deactivate"),
      ));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t("warehouses.receiving.eyebrow")}</p>
          <h1>{t("warehouses.expenseTypes.title")}</h1>
          <p>{t("warehouses.expenseTypes.description")}</p>
        </div>
        <Button type="button" onClick={openNewForm}>
          <Plus size={16} aria-hidden="true" />
          {t("warehouses.expenseTypes.actions.add")}
        </Button>
      </header>

      <div className={styles.tableWrap}>
        {loading ? (
          <p className={styles.emptyState}>{t("common.loading")}</p>
        ) : expenseTypes.length === 0 ? (
          <p className={styles.emptyState}>{t("warehouses.expenseTypes.empty")}</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t("warehouses.expenseTypes.columns.name")}</th>
                <th>{t("warehouses.expenseTypes.columns.method")}</th>
                <th>{t("warehouses.expenseTypes.columns.capitalizable")}</th>
                <th>{t("warehouses.expenseTypes.columns.status")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {expenseTypes.map((expenseType) => (
                <tr key={expenseType.id}>
                  <td>{expenseType.name}</td>
                  <td>
                    {t(`warehouses.receiving.methods.${expenseType.defaultAllocationMethod}`)}
                  </td>
                  <td>
                    {t(expenseType.isCapitalizable
                      ? "warehouses.receiving.capitalizable"
                      : "warehouses.receiving.nonCapitalizable")}
                  </td>
                  <td>
                    {t(expenseType.isActive
                      ? "warehouses.expenseTypes.status.active"
                      : "warehouses.expenseTypes.status.inactive")}
                  </td>
                  <td className={styles.actions}>
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => openEditForm(expenseType)}
                      aria-label={t("warehouses.expenseTypes.actions.editNamed", {
                        name: expenseType.name,
                      })}
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </Button>
                    {expenseType.isActive && (
                      <Button
                        type="button"
                        size="small"
                        variant="danger"
                        onClick={() => setDeactivating(expenseType)}
                        aria-label={t("warehouses.expenseTypes.actions.deactivateNamed", {
                          name: expenseType.name,
                        })}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <Modal
          open
          title={t(editing
            ? "warehouses.expenseTypes.editTitle"
            : "warehouses.expenseTypes.createTitle")}
          onOpenChange={(open) => {
            if (!open && !saving) setShowForm(false);
          }}
          preventClose={saving}
        >
          <div className={styles.form}>
            <p className={styles.formIntro}>
              {t("warehouses.expenseTypes.formIntro")}
            </p>
            <TextField
              label={t("warehouses.expenseTypes.fields.name")}
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={saving}
            />
            <p className={styles.fieldHint}>
              {t("warehouses.expenseTypes.hints.name")}
            </p>
            <Select
              label={t("warehouses.receiving.fields.allocationMethod")}
              value={String(allocationMethod)}
              onChange={(event) =>
                setAllocationMethod(Number(event.target.value) as ExpenseAllocationMethod)
              }
              disabled={saving}
            >
              {allocationMethods.map((method) => (
                <option key={method} value={method}>
                  {t(`warehouses.receiving.methods.${method}`)}
                </option>
              ))}
            </Select>
            <AllocationMethodHelp method={allocationMethod} />
            <p className={styles.fieldHint}>
              {t("warehouses.expenseTypes.hints.defaultAllocation")}
            </p>
            <label className={styles.checkboxField}>
              <input
                type="checkbox"
                checked={isCapitalizable}
                onChange={(event) => setIsCapitalizable(event.target.checked)}
                disabled={saving}
              />
              {t("warehouses.expenseTypes.fields.capitalizable")}
            </label>
            <p className={styles.fieldHint}>
              {t("warehouses.expenseTypes.hints.capitalizable")}
            </p>
            <div className={styles.formActions}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                {t("common.cancel")}
              </Button>
              <Button type="button" onClick={() => void save()} disabled={saving}>
                {saving ? t("common.loading") : t("common.save")}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {deactivating && (
        <ConfirmationModal
          open
          title={t("warehouses.expenseTypes.deactivateTitle")}
          description={t("warehouses.expenseTypes.deactivateDescription", {
            name: deactivating.name,
          })}
          confirmText={t("warehouses.expenseTypes.actions.deactivate")}
          cancelText={t("common.cancel")}
          confirmVariant="danger"
          confirmLoading={saving}
          preventClose={saving}
          onOpenChange={(open) => {
            if (!open && !saving) setDeactivating(null);
          }}
          onConfirm={() => void deactivate()}
        />
      )}
    </div>
  );
};
