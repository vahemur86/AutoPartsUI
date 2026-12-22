import { CarFront, CircleDollarSign, Cpu, Pencil, Power, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, TextField } from "@/ui-kit";
import type { EcuProgrammerPricingDto } from "@/types/ecu";
import styles from "../ProgrammerPortal.module.css";

type Props = {
  pricing: EcuProgrammerPricingDto[];
  formatMoney: (value: number | null | undefined) => string;
  onAddPrice: () => void;
  onEditPrice: (entry: EcuProgrammerPricingDto) => void;
  onTogglePrice: (entry: EcuProgrammerPricingDto) => void;
};

export const ProgrammerServicePricesSection = ({ pricing, formatMoney, onAddPrice, onEditPrice, onTogglePrice }: Props) => {
  const { t } = useTranslation();
  const pageSize = 50;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const latestPricing = Array.from(
    pricing.filter((entry) => entry.status === 1 || entry.status === 3).reduce((prices, entry) => {
      const current = prices.get(entry.vehicleEcuServiceId);
      if (!current || entry.version > current.version) prices.set(entry.vehicleEcuServiceId, entry);
      return prices;
    }, new Map<number, EcuProgrammerPricingDto>()).values(),
  ).sort((left, right) => `${left.vehicleName} ${left.ecuModel} ${left.serviceName}`.localeCompare(`${right.vehicleName} ${right.ecuModel} ${right.serviceName}`));
  const priceGroups = Array.from(latestPricing.reduce((groups, entry) => {
    const key = `${entry.vehicleName}|${entry.ecuManufacturer}|${entry.ecuModel}`;
    const group = groups.get(key) ?? { key, vehicleName: entry.vehicleName, ecuManufacturer: entry.ecuManufacturer, ecuModel: entry.ecuModel, entries: [] as EcuProgrammerPricingDto[] };
    group.entries.push(entry);
    groups.set(key, group);
    return groups;
  }, new Map<string, { key: string; vehicleName: string; ecuManufacturer: string; ecuModel: string; entries: EcuProgrammerPricingDto[] }>()).values());
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredGroups = normalizedSearch
    ? priceGroups.filter((group) => `${group.vehicleName} ${group.ecuManufacturer} ${group.ecuModel} ${group.entries.map((entry) => entry.serviceName).join(" ")}`.toLocaleLowerCase().includes(normalizedSearch))
    : priceGroups;
  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const visibleGroups = filteredGroups.slice((page - 1) * pageSize, page * pageSize);
  const getToneClass = (key: string) => {
    const hash = key.split("").reduce((total, character) => total + character.charCodeAt(0), 0);
    return [styles.priceToneCyan, styles.priceToneGold, styles.priceToneViolet, styles.priceToneGreen][hash % 4];
  };

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  return (
    <div className={`${styles.agentsWorkspace} ${styles.agentsAccent} ${styles.servicePricesWorkspace}`}>
      <article className={`${styles.panel} ${styles.servicePricesPanel}`}>
        <div className={styles.servicePricesHeader}>
          <div>
            <span className={styles.eyebrow}>{t("programmerPortal.servicePrices.catalogEyebrow")}</span>
            <h3>{t("programmerPortal.servicePrices.catalogTitle")}</h3>
            <p>{t("programmerPortal.servicePrices.catalogDescription")}</p>
          </div>
           <div className={styles.servicePricesHeaderActions}>
             <Button className={styles.addPriceButton} variant="primary" onClick={onAddPrice}><CircleDollarSign size={16} />{t("programmerPortal.agentTypes.addPrice")}</Button>
           </div>
        </div>
          <div className={styles.priceControlsBar}>
           <div className={styles.priceSearchRow}>
             <TextField icon={<Search size={16} />} label={t("programmerPortal.servicePrices.search", { defaultValue: "Search price list" })} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={t("programmerPortal.servicePrices.searchPlaceholder", { defaultValue: "Vehicle, ECU or service..." })} />
           </div>
            <div className={styles.priceCatalogSummary}>
              <strong>{filteredGroups.length}</strong>
              <span>{t("programmerPortal.servicePrices.vehicleGroups", { defaultValue: "vehicle groups" })}</span>
              <strong>{latestPricing.length}</strong>
              <span>{t("programmerPortal.servicePrices.services", { defaultValue: "services" })}</span>
            </div>
         </div>
         {latestPricing.length === 0 ? (
          <div className={styles.emptyState}>{t("programmerPortal.servicePrices.noCatalogPrices")}</div>
         ) : filteredGroups.length === 0 ? (
           <div className={styles.emptyState}>{t("programmerPortal.servicePrices.noSearchResults", { defaultValue: "No prices match your search." })}</div>
        ) : (
           <div className={styles.servicePriceList}>
               {visibleGroups.map((group) => (
                <article className={`${styles.servicePriceGroup} ${getToneClass(group.key)}`} key={group.key}>
                 <div className={styles.servicePriceGroupHeader}>
                   <div className={styles.servicePriceIcon}><CarFront size={17} /></div>
                   <div className={styles.servicePriceGroupIdentity}><strong>{group.vehicleName}</strong><span><Cpu size={13} />{group.ecuManufacturer} {group.ecuModel}</span></div>
                    <div className={styles.servicePriceGroupStats}><span>{group.entries.length} {t("programmerPortal.servicePrices.services", { defaultValue: "services" })}</span><span>{group.entries.filter((entry) => entry.isActive).length} {t("programmerPortal.servicePrices.active", { defaultValue: "active" })}</span></div>
                 </div>
                 <div className={styles.servicePriceGroupServices}>
                   {group.entries.map((entry) => <div className={styles.servicePriceServiceRow} key={entry.vehicleEcuServiceId}>
                     <div className={styles.servicePriceServiceName}><CircleDollarSign size={15} /><strong>{entry.serviceName}</strong></div>
                     <div className={styles.servicePriceValues}><div><span>{t("programmerPortal.servicePrices.programmerPrice")}</span><strong>{formatMoney(entry.programmerPrice)}</strong></div><div><span>{t("programmerPortal.servicePrices.sellingPrice")}</span><strong>{formatMoney(entry.sellingPrice)}</strong></div></div>
                       <div className={styles.servicePriceActions}><span className={`${styles.priceStatusBadge} ${entry.isActive ? styles.priceStatusActive : styles.priceStatusInactive}`}>{entry.isActive ? t("programmerPortal.servicePrices.active") : t("programmerPortal.servicePrices.inactive")}</span><div className={styles.servicePriceActionButtons}><Button size="small" variant="primary" onClick={() => onEditPrice(entry)}><Pencil size={14} />{t("programmerPortal.servicePrices.editPrice", { defaultValue: "Edit price" })}</Button><Button size="small" variant="secondary" onClick={() => onTogglePrice(entry)}><Power size={14} />{entry.isActive ? t("programmerPortal.servicePrices.deactivate") : t("programmerPortal.servicePrices.activate")}</Button></div></div>
                   </div>)}
                 </div>
               </article>
             ))}
          </div>
        )}
           {filteredGroups.length > pageSize && <div className={styles.pricePagination}>
           <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>{t("common.previous", { defaultValue: "Previous" })}</button>
           <span>{t("common.pageOf", { defaultValue: "Page {{page}} of {{pages}}", page, pages: totalPages })}</span>
           <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>{t("common.next", { defaultValue: "Next" })}</button>
         </div>}
      </article>
    </div>
  );
};
