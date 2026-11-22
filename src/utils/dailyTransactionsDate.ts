interface LocalDateParts {
  year: number;
  month: number;
  day: number;
}

const getDateParts = (date: Date): LocalDateParts => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
});

const getUtcMidnightForZone = (
  { year, month, day }: LocalDateParts,
  timeZone: string,
): Date => {
  const targetAsUtc = Date.UTC(year, month - 1, day);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  let timestamp = targetAsUtc;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = formatter.formatToParts(new Date(timestamp));
    const values = Object.fromEntries(
      parts.map(({ type, value }) => [type, value]),
    );
    const actualAsUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    const correction = targetAsUtc - actualAsUtc;

    if (correction === 0) break;
    timestamp += correction;
  }

  return new Date(timestamp);
};

export const getIanaLocalDayRange = (
  date: Date,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) => {
  // Shop DTOs do not include a timezone, so use the browser's resolved IANA zone.
  const startParts = getDateParts(date);
  const nextDay = new Date(startParts.year, startParts.month - 1, startParts.day + 1);
  const endParts = getDateParts(nextDay);

  return {
    fromDate: getUtcMidnightForZone(startParts, timeZone).toISOString(),
    toDate: getUtcMidnightForZone(endParts, timeZone).toISOString(),
  };
};

export const toLocalDateKey = (date: Date) => {
  const { year, month, day } = getDateParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};
