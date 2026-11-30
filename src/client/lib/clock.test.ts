import { describe, expect, it } from "vitest";
import { parseClock, stepMinutes, timesOfDay } from "./clock.js";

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

describe("timesOfDay", () => {
  it("lists every quarter-hour, slotting in a chosen time between two", () => {
    expect(timesOfDay("20:30")).toHaveLength(96);
    const times = timesOfDay("20:38");
    expect(times).toHaveLength(97);
    expect(times.slice(times.indexOf("20:30"), times.indexOf("20:30") + 3)).toEqual([
      "20:30",
      "20:38",
      "20:45",
    ]);
  });
});
