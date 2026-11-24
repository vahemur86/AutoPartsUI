import styles from "./TotalBatches.module.css";

export const SealNumbersDisplay = ({
  sealNumbers,
}: {
  sealNumbers: string[];
}) => {
  if (sealNumbers.length === 0) return <>—</>;

  const hiddenSealNumbers = sealNumbers.slice(1);
  const allSealNumbers = sealNumbers.join(", ");

  return (
    <div
      className={styles.sealNumbers}
      title={allSealNumbers}
      aria-label={allSealNumbers}
    >
      <span className={styles.sealNumberTag} title={sealNumbers[0]}>
        {sealNumbers[0]}
      </span>
      {hiddenSealNumbers.length > 0 && (
        <span
          className={`${styles.sealNumberTag} ${styles.sealNumberCount}`}
          title={allSealNumbers}
          aria-label={hiddenSealNumbers.join(", ")}
        >
          +{hiddenSealNumbers.length}
        </span>
      )}
    </div>
  );
};
