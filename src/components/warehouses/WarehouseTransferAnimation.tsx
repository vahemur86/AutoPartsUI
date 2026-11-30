import { ShoppingBag, Store, Truck } from "lucide-react";

import styles from "./WarehouseTransferAnimation.module.css";

interface WarehouseTransferAnimationProps {
  title: string;
  description: string;
  cargoText: string;
  destinationLabel: string;
  destinationType: "warehouse" | "shop";
}

export const WarehouseTransferAnimation = ({
  title,
  description,
  cargoText,
  destinationLabel,
  destinationType,
}: WarehouseTransferAnimationProps) => (
  <div className={styles.overlay} role="status" aria-live="polite">
    <div className={styles.scene}>
      <div className={styles.routeLine} />
      <div className={styles.loadedTruck}>
        <div className={styles.truckCargo}>
          <ShoppingBag size={24} aria-hidden="true" />
          <span>{cargoText}</span>
        </div>
        <Truck size={104} strokeWidth={1.45} aria-hidden="true" />
      </div>
      <div
        className={`${styles.destination} ${
          destinationType === "shop" ? styles.shopDestination : ""
        }`}
      >
        {destinationType === "shop" ? (
          <Store size={58} strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <>
            <div className={styles.warehouseRoof} />
            <div className={styles.warehouseDoor} />
          </>
        )}
        <span>{destinationLabel}</span>
      </div>
      <div className={styles.caption}>
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
    </div>
  </div>
);
