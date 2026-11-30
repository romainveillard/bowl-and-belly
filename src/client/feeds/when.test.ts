import { describe, expect, it } from "vitest";
import { isFuture, minutesAgo } from "./when.js";

// The day starts at 03:00, so the small hours belong to the evening before.
const london = { timeZone: "Europe/London", dayStartsAt: "03:00" };

describe("isFuture", () => {
  const now = new Date("2026-11-29T01:00:00Z");

  it("reads a time before the day starts as the night after the app day", () => {
    // At 01:00 on the 29th the app day is still the 28th.
    expect(isFuture({ day: "2026-11-28", time: "00:30" }, london, now)).toBe(false);
    expect(isFuture({ day: "2026-11-28", time: "02:00" }, london, now)).toBe(true);
    expect(isFuture({ day: "2026-11-28", time: "23:00" }, london, now)).toBe(false);
  });
});

describe("minutesAgo", () => {
  it("goes back onto the app day before when the day has only just started", () => {
    expect(minutesAgo(new Date("2026-11-29T03:10:00Z"), 15, london)).toEqual({
      day: "2026-11-28",
      time: "02:55",
    });
  });
});
