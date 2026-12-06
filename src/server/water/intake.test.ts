import { describe, expect, it } from "vitest";
import { bowlByDay, foodWater, periodWater, waterTrend } from "./intake.js";

const utc = (iso: string) => new Date(`${iso}Z`);
const midnightUtc = { timeZone: "UTC", dayStartsAt: "00:00" };

const autumn = { from: "2026-10-01", to: "2026-11-30" };

const totalOf = (days: Map<string, { ml: number }>) =>
  [...days.values()].reduce((sum, day) => sum + day.ml, 0);

describe("bowlByDay", () => {
  it("measures from the refill, not from what was found before it", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T08:00:00"), leftMl: 100, refilledToMl: 500 },
        { checkedAt: utc("2026-11-05T08:00:00"), leftMl: 210, refilledToMl: 500 },
      ],
      10,
      midnightUtc,
      autumn,
    );

    // 500 − 210, less two days of evaporation at 10 ml.
    expect(totalOf(days)).toBeCloseTo(270);
  });

  it("measures from what was left when the bowl wasn't topped up", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T08:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-04T08:00:00"), leftMl: 300, refilledToMl: null },
        { checkedAt: utc("2026-11-05T08:00:00"), leftMl: 200, refilledToMl: null },
      ],
      10,
      midnightUtc,
      autumn,
    );

    // 190 over the first day, then 300 − 200 − 10 over the second.
    expect(totalOf(days)).toBeCloseTo(280);
  });

  it("takes evaporation off for the part of a day that passed", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T08:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-04T20:00:00"), leftMl: 400, refilledToMl: null },
      ],
      10,
      midnightUtc,
      autumn,
    );

    // A day and a half evaporates 15 ml.
    expect(totalOf(days)).toBeCloseTo(85);
  });

  it("counts nothing drunk when the bowl lost less than evaporation would take", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T08:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-04T08:00:00"), leftMl: 495, refilledToMl: null },
      ],
      10,
      midnightUtc,
      autumn,
    );

    expect([...days]).toEqual([
      ["2026-11-03", { ml: 0, estimated: true }],
      ["2026-11-04", { ml: 0, estimated: true }],
    ]);
  });

  it("spreads an interval over its days by the time each covers, as estimates", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T08:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-05T08:00:00"), leftMl: 210, refilledToMl: null },
      ],
      10,
      midnightUtc,
      autumn,
    );

    // 270 ml over 48 hours: 16 of them on the 3rd, 24 on the 4th, 8 on the 5th.
    expect([...days].map(([day, { ml, estimated }]) => [day, Math.round(ml), estimated])).toEqual([
      ["2026-11-03", 90, true],
      ["2026-11-04", 135, true],
      ["2026-11-05", 45, true],
    ]);
  });

  it("keeps an interval within one day as measured, not estimated", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T08:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-03T20:00:00"), leftMl: 395, refilledToMl: null },
      ],
      10,
      midnightUtc,
      autumn,
    );

    expect([...days]).toEqual([["2026-11-03", { ml: 100, estimated: false }]]);
  });

  it("splits at the time the day starts, not at midnight", () => {
    const days = bowlByDay(
      [
        { checkedAt: utc("2026-11-03T01:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-03T05:00:00"), leftMl: 460, refilledToMl: null },
      ],
      0,
      { timeZone: "UTC", dayStartsAt: "03:00" },
      autumn,
    );

    // Before 03:00 is still the night of the 2nd.
    expect([...days].map(([day, { ml }]) => [day, ml])).toEqual([
      ["2026-11-02", 20],
      ["2026-11-03", 20],
    ]);
  });

  it("gives the 25-hour day of a clock change its extra hour's share", () => {
    const days = bowlByDay(
      [
        // Midnight on 25 October in Paris, still on summer time, to midnight
        // on the 27th: 49 hours.
        { checkedAt: utc("2026-10-24T22:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-10-26T23:00:00"), leftMl: 10, refilledToMl: null },
      ],
      0,
      { timeZone: "Europe/Paris", dayStartsAt: "00:00" },
      autumn,
    );

    expect([...days].map(([day, { ml }]) => [day, ml])).toEqual([
      ["2026-10-25", 250],
      ["2026-10-26", 240],
    ]);
  });
});

describe("foodWater", () => {
  const wet = { systemKey: "wet" as const, typicalMoisturePct: null };
  const raw = { systemKey: null, typicalMoisturePct: 65 };
  const treats = { systemKey: null, typicalMoisturePct: null };

  it("uses the food's own moisture on what was eaten", () => {
    expect(
      foodWater([
        { servedG: 100, leftoverG: 20, food: { name: "Chicken", moisturePct: 75 }, type: wet },
      ]),
    ).toEqual({ ml: 60, estimated: false, uncounted: [] });
  });

  it("falls back to a built-in type's typical moisture, as an estimate", () => {
    expect(
      foodWater([
        { servedG: 100, leftoverG: null, food: { name: "Chicken", moisturePct: null }, type: wet },
      ]),
    ).toEqual({ ml: 80, estimated: true, uncounted: [] });
  });

  it("falls back to a custom type's typical moisture, as an estimate", () => {
    expect(
      foodWater([
        { servedG: 100, leftoverG: null, food: { name: "Mince", moisturePct: null }, type: raw },
      ]),
    ).toEqual({ ml: 65, estimated: true, uncounted: [] });
  });

  it("adds nothing for a food with no moisture anywhere, and names it once", () => {
    expect(
      foodWater([
        { servedG: 100, leftoverG: null, food: { name: "Chicken", moisturePct: 75 }, type: wet },
        {
          servedG: 10,
          leftoverG: null,
          food: { name: "Dreamies", moisturePct: null },
          type: treats,
        },
        {
          servedG: 10,
          leftoverG: null,
          food: { name: "Dreamies", moisturePct: null },
          type: treats,
        },
      ]),
    ).toEqual({ ml: 75, estimated: false, uncounted: ["Dreamies"] });
  });
});

describe("bowlByDay within the days asked for", () => {
  it("walks only those days of an interval, however far back it starts", () => {
    // A first fill dated by mistake to the year 1: 500 ml less evaporation is
    // nothing, spread over 2,025 years that are never walked.
    const days = bowlByDay(
      [
        { checkedAt: utc("0001-01-01T00:00:00"), leftMl: null, refilledToMl: 500 },
        { checkedAt: utc("2026-11-11T00:00:00"), leftMl: 300, refilledToMl: 500 },
        { checkedAt: utc("2026-11-21T00:00:00"), leftMl: 300, refilledToMl: null },
      ],
      10,
      midnightUtc,
      { from: "2026-11-09", to: "2026-11-12" },
    );

    // 200 ml over ten days, less 10 ml a day of evaporation; estimated although
    // only two of the ten days are asked for.
    expect([...days].map(([day, { ml, estimated }]) => [day, Math.round(ml), estimated])).toEqual([
      ["2026-11-09", 0, true],
      ["2026-11-10", 0, true],
      ["2026-11-11", 10, true],
      ["2026-11-12", 10, true],
    ]);
  });
});

const days = (count: number, totalMl: number) =>
  Array.from({ length: count }, () => ({ totalMl, complete: true }));
const missing = (count: number) => days(count, 0).map((day) => ({ ...day, complete: false }));

describe("waterTrend", () => {
  it("notes drinking more from 25% above the usual, not just under it", () => {
    expect(waterTrend([...days(21, 160), ...days(7, 199)], null).drinkingMore).toBe(false);
    expect(waterTrend([...days(21, 160), ...days(7, 200)], null)).toMatchObject({
      usualMl: 160,
      recentMl: 200,
      drinkingMore: true,
    });
  });

  it("gives no usual, and so says nothing, until 14 days have data", () => {
    expect(
      waterTrend([...missing(14), ...days(7, 160), ...missing(1), ...days(6, 300)], null),
    ).toMatchObject({ usualMl: null, recentMl: 300, drinkingMore: false });
    expect(waterTrend([...missing(14), ...days(7, 160), ...days(7, 300)], null)).toMatchObject({
      usualMl: 160,
      drinkingMore: true,
    });
  });

  it("says nothing on fewer than three of the last seven days", () => {
    expect(waterTrend([...days(21, 160), ...missing(5), ...days(2, 300)], null).drinkingMore).toBe(
      false,
    );
    expect(waterTrend([...days(21, 160), ...missing(4), ...days(3, 300)], null).drinkingMore).toBe(
      true,
    );
  });

  it("leaves days still awaiting their bowl check out of the averages", () => {
    expect(
      waterTrend(
        [...days(21, 160), ...days(5, 230), { totalMl: 60, complete: false }, ...missing(1)],
        null,
      ).recentMl,
    ).toBe(230);
  });

  it("gives the week's average per kilo of the latest weight, when there is one", () => {
    const trend = [...days(21, 170), ...days(7, 230)];

    expect(waterTrend(trend, 4500).recentMlPerKg).toBe(51);
    expect(waterTrend(trend, null).recentMlPerKg).toBeNull();
  });
});

describe("periodWater", () => {
  it("gives no usual resting on fewer than 7 days, however many days the period has", () => {
    // A month can bring 14 days with data on its own, which says nothing of what came before it.
    expect(periodWater([...missing(15), ...days(6, 100)], days(18, 200), null).usualMl).toBeNull();
    expect(periodWater([...missing(14), ...days(7, 100)], days(18, 200), null).usualMl).toBe(100);
  });
});
