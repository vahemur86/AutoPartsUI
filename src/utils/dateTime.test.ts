import { describe, expect, it } from "vitest";
import { formatDateTime } from "./dateTime";

describe("formatDateTime", () => {
  it("formats date and time without seconds", () => {
    const value = new Date("2026-10-17T20:22:41.000Z");

    expect(formatDateTime(value, "en-US", "UTC")).toMatch(
      /^10\/17\/2026, 8:22 PM$/,
    );
  });

  it("uses the provided locale", () => {
    const value = new Date("2026-10-17T20:22:41.000Z");

    expect(formatDateTime(value, "ru-RU", "UTC")).not.toContain(":41");
  });
});
