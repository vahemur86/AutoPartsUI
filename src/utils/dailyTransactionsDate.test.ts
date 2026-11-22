import { describe, expect, it } from "vitest";

import { getIanaLocalDayRange, toLocalDateKey } from "./dailyTransactionsDate";

describe("daily transaction date range", () => {
  it("converts a local calendar day to its IANA timezone UTC boundaries", () => {
    const selectedDay = new Date(2026, 2, 8);

    expect(getIanaLocalDayRange(selectedDay, "America/New_York")).toEqual({
      fromDate: "2026-03-08T05:00:00.000Z",
      toDate: "2026-03-09T04:00:00.000Z",
    });
  });

  it("keeps the selected local date key independent of UTC conversion", () => {
    expect(toLocalDateKey(new Date(2026, 10, 21))).toBe("2026-11-21");
  });
});
