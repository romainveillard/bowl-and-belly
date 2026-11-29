import { describe, expect, it } from "vitest";
import { isFuture, minutesAgo, nearbyTimes, parseClock, stepMinutes } from "./when.js";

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

describe("parseClock", () => {
  it("reads the ways a time gets typed", () => {
    expect(["18:45", "18.45", "18h45", "1845", "945", "9", " 7:05 "].map(parseClock)).toEqual([
      "18:45",
      "18:45",
      "18:45",
      "18:45",
      "09:45",
      "09:00",
      "07:05",
    ]);
  });

  it("refuses what is not a time on the clock", () => {
    expect(["24:00", "18:60", "18:4", "184", "", "noon"].map(parseClock)).toEqual(
      Array(6).fill(null),
    );
  });
});

describe("stepMinutes", () => {
  it("lands on a multiple of five, going round the hour without changing it", () => {
    expect(stepMinutes("18:32", 1)).toBe("18:35");
    expect(stepMinutes("18:32", -1)).toBe("18:30");
    expect(stepMinutes("18:30", -1)).toBe("18:25");
    expect(stepMinutes("18:55", 1)).toBe("18:00");
    expect(stepMinutes("18:00", -1)).toBe("18:55");
  });
});

describe("nearbyTimes", () => {
  it("lists the quarter-hours around a time, kept within the day", () => {
    expect(nearbyTimes("20:38")).toEqual(["19:45", "20:00", "20:15", "20:30", "20:45"]);
    expect(nearbyTimes("00:20")).toEqual(["00:00", "00:15", "00:30", "00:45", "01:00"]);
    expect(nearbyTimes("23:50")).toEqual(["22:45", "23:00", "23:15", "23:30", "23:45"]);
  });
});
