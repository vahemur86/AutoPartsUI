import { CarFront, CheckCircle2, ChevronDown, Search, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, MultiSelect, TextField } from "@/ui-kit";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import type { VehicleDefinitionLookups, VehicleDefinitionSearchItem } from "@/types/settings";
import styles from "../ProgrammerPortal.module.css";

type Props = {
  lookups: VehicleDefinitionLookups;
  modelOptions: VehicleDefinitionLookups["models"];
  yearOptions: string[];
  searchText: string;
  filtersOpen: boolean;
  filterCount: number;
  brandIds: string[]; modelIds: string[]; trimNameIds: string[]; fuelTypeIds: string[]; engineIds: string[]; marketIds: string[]; driveTypeIds: string[]; selectedYears: string[]; hpMin: string; hpMax: string;
  results: VehicleDefinitionSearchItem[]; selectedVehicles: VehicleDefinitionSearchItem[]; resultPage: number; totalItems: number; searchMessage: string; isSearching: boolean; isLookupLoading: boolean;
  onSearchTextChange: (value: string) => void;
  onFiltersToggle: () => void;
  onFilterChange: (filter: string, values: string[]) => void;
  onHpChange: (field: "min" | "max", value: string) => void;
  onClear: () => void;
  onSearch: (page?: number) => void;
  onToggleVehicle: (vehicle: VehicleDefinitionSearchItem) => void;
  onRemoveVehicle: (vehicleId: number) => void;
  onNext: () => void;
};

export const ProgrammerEcuVehicleStep = (props: Props) => {
  const { t } = useTranslation();
  const { lookups, modelOptions, yearOptions, searchText, filtersOpen, filterCount, brandIds, modelIds, trimNameIds, fuelTypeIds, engineIds, marketIds, driveTypeIds, selectedYears, hpMin, hpMax, results, selectedVehicles, resultPage, totalItems, searchMessage, isSearching, isLookupLoading } = props;
  const change = (filter: string, values: string[]) => props.onFilterChange(filter, values);
  const optionProps = { searchable: true, searchPlaceholder: t("common.search"), placeholder: t("common.select"), loading: isLookupLoading };

  return <article className={`${styles.panel} ${styles.ecuStep}`}>
    <div className={styles.ecuStepHeader}><span>1</span><div><h3>{t("programmerPortal.vehicle.title")}</h3><p>{t("programmerPortal.vehicle.wizardHint")}</p></div></div>
    <div className={styles.vehicleGeneralSearch}><TextField label={t("programmerPortal.vehicle.generalSearch")} value={searchText} onChange={(event) => props.onSearchTextChange(event.target.value)} placeholder={t("programmerPortal.vehicle.generalSearchPlaceholder")} /></div>
    <button type="button" className={styles.filterToggle} aria-expanded={filtersOpen} onClick={props.onFiltersToggle}><span className={styles.filterToggleLabel}><ChevronDown size={17} />{t("programmerPortal.vehicle.filters", "Filters")}</span><span className={styles.filterToggleMeta}>{filterCount > 0 && <span className={styles.filterCount}>{filterCount}</span>}<ChevronDown className={filtersOpen ? styles.filterToggleIconOpen : ""} size={17} /></span></button>
    {filtersOpen && <div className={styles.formGrid}>
      <MultiSelect label={t("programmerPortal.fields.brand")} value={brandIds} onChange={(v) => change("brand", v)} options={lookups.brands.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.model")} value={modelIds} onChange={(v) => change("model", v)} disabled={!brandIds.length} options={modelOptions.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.year")} value={selectedYears} onChange={(v) => change("year", v)} options={yearOptions.map((x) => ({ value: x, label: x }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.trimName")} value={trimNameIds} onChange={(v) => change("trim", v)} options={lookups.trimNames.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.fuelType")} value={fuelTypeIds} onChange={(v) => change("fuel", v)} options={lookups.fuelTypes.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.engine")} value={engineIds} onChange={(v) => change("engine", v)} options={lookups.engines.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.market")} value={marketIds} onChange={(v) => change("market", v)} options={lookups.markets.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <MultiSelect label={t("programmerPortal.fields.driveType")} value={driveTypeIds} onChange={(v) => change("drive", v)} options={lookups.driveTypes.map((x) => ({ value: String(x.id), label: x.name }))} {...optionProps} />
      <TextField label={t("programmerPortal.fields.hpMin")} type="number" value={hpMin} onChange={(e) => props.onHpChange("min", e.target.value)} /><TextField label={t("programmerPortal.fields.hpMax")} type="number" value={hpMax} onChange={(e) => props.onHpChange("max", e.target.value)} />
    </div>}
    <div className={styles.vehicleSearchActions}><Button variant="secondary" onClick={props.onClear}>{t("common.clear")}</Button><Button variant="primary" onClick={() => props.onSearch()} disabled={isSearching}><Search size={16} />{isSearching ? t("common.loading") : t("common.search")}</Button></div>
    {isSearching && <div className={styles.vehicleSearchLoader}><PrpServiceLoader ariaLabel={t("common.loading")} /></div>}
    {results.length > 0 && <div className={styles.vehicleResults}>{results.map((vehicle) => { const selected = selectedVehicles.some((x) => x.id === vehicle.id); const label = `${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}${vehicle.trimName?.name ? ` ${vehicle.trimName.name}` : ""}${vehicle.year ? ` ${vehicle.year}` : ""}`.trim(); return <button type="button" key={vehicle.id} className={`${styles.vehicleResultCard} ${selected ? styles.vehicleResultCardActive : ""}`} onClick={() => props.onToggleVehicle(vehicle)} aria-pressed={selected}><span className={styles.vehicleResultCheck}>{selected ? "✓" : ""}</span><div><strong>{label}</strong><span>{[vehicle.engine?.name, vehicle.fuelType?.name, vehicle.horsePower ? `${vehicle.horsePower} HP` : "", vehicle.driveType?.name].filter(Boolean).join(" · ")}</span></div>{selected && <CheckCircle2 size={18} />}</button>; })}</div>}
    {resultPage * 200 < totalItems && <div className={styles.loadMoreVehicles}><Button variant="secondary" onClick={() => props.onSearch(resultPage + 1)} disabled={isSearching}>{t("programmerPortal.vehicle.loadMore", { shown: results.length, total: totalItems })}</Button></div>}
    <div className={styles.selectionSummary}><CarFront size={18} /><div><span>{t("programmerPortal.vehicle.selected")}</span><strong>{t("programmerPortal.vehicle.selectedCount", { count: selectedVehicles.length })}</strong></div></div>
    {selectedVehicles.length > 0 && <div className={styles.selectedVehicleList}>{selectedVehicles.map((vehicle) => <button type="button" key={vehicle.id} onClick={() => props.onRemoveVehicle(vehicle.id)}><span>{`${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}${vehicle.trimName?.name ? ` ${vehicle.trimName.name}` : ""} ${vehicle.year ?? ""}`.trim()}<small>{[vehicle.engine?.name, vehicle.fuelType?.name].filter(Boolean).join(" · ")}</small></span><XCircle size={16} /></button>)}</div>}
    {searchMessage && <div className={styles.vehicleLookupNotice}>{searchMessage}</div>}
    <div className={styles.wizardActions}><Button variant="primary" onClick={props.onNext} disabled={!selectedVehicles.length}>{t("common.next")}</Button></div>
  </article>;
};
