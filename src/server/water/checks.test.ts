import { describe, expect, it } from "vitest";
import { openDatabase } from "../db/open.js";
import { feedEntry, food, pet, settings as settingsTable, weightEntry } from "../db/schema.js";
import { logCheck, waterPeriod, waterSummary } from "./checks.js";

const utc = (iso: string) => new Date(`${iso}Z`);
const now = utc("2026-11-06T12:00:00");

function trackedCat() {
  const db = openDatabase(":memory:");
  db.update(settingsTable).set({ timeZone: "UTC", dayStartsAt: "00:00" }).run();
  const { id } = db
    .insert(pet)
    .values({
      name: "Miso",
      petTypeId: 1,
      birthDate: "2020-05-01",
      birthDatePrecision: "exact",
      neutered: true,
      activityLevel: "normal",
      goal: "maintain",
      waterTrackingEnabled: true,
    })
    .returning({ id: pet.id })
    .get();
  return { db, petId: id };
}

describe("logCheck", () => {
  it("takes a first fill with nothing left to measure", () => {
    const { db, petId } = trackedCat();
    const checkedAt = utc("2026-11-06T08:00:00");

    expect(logCheck(db, { petId, checkedAt, leftMl: null, refilledToMl: 500 }, now)).toEqual({
      id: 1,
    });
    expect(waterSummary(db, petId, now)).toMatchObject({
      lastFilledAt: checkedAt,
      card: { bowlMl: null, totalMl: 0 },
      trend: { usualMl: null, recentMl: null, drinkingMore: false },
    });
  });

  it("refuses a first check that isn't a fill", () => {
    const { db, petId } = trackedCat();
    const checkedAt = utc("2026-11-06T08:00:00");

    expect(logCheck(db, { petId, checkedAt, leftMl: 200, refilledToMl: 500 }, now)).toBe(
      "invalid_left",
    );
    expect(logCheck(db, { petId, checkedAt, leftMl: 200, refilledToMl: null }, now)).toBe(
      "invalid_left",
    );
  });

  it("refuses a check that doesn't come after the last one", () => {
    const { db, petId } = trackedCat();
    const filledAt = utc("2026-11-05T08:00:00");
    logCheck(db, { petId, checkedAt: filledAt, leftMl: null, refilledToMl: 500 }, now);

    expect(
      logCheck(
        db,
        { petId, checkedAt: utc("2026-11-04T08:00:00"), leftMl: 300, refilledToMl: null },
        now,
      ),
    ).toBe("out_of_order");
    expect(logCheck(db, { petId, checkedAt: filledAt, leftMl: 300, refilledToMl: null }, now)).toBe(
      "out_of_order",
    );
  });

  it("refuses more left than the bowl held, counting from a top-up", () => {
    const { db, petId } = trackedCat();
    logCheck(
      db,
      { petId, checkedAt: utc("2026-11-04T08:00:00"), leftMl: null, refilledToMl: 300 },
      now,
    );
    logCheck(
      db,
      { petId, checkedAt: utc("2026-11-05T08:00:00"), leftMl: 100, refilledToMl: 500 },
      now,
    );
    const checkedAt = utc("2026-11-06T08:00:00");

    expect(logCheck(db, { petId, checkedAt, leftMl: 501, refilledToMl: null }, now)).toBe(
      "above_level",
    );
    expect(logCheck(db, { petId, checkedAt, leftMl: 500, refilledToMl: null }, now)).toEqual({
      id: 3,
    });
  });
});

describe("waterSummary", () => {
  it("has no bowl figure since the last check, and totals only for days wholly between checks", () => {
    const { db, petId } = trackedCat();
    logCheck(
      db,
      { petId, checkedAt: utc("2026-11-03T08:00:00"), leftMl: null, refilledToMl: 500 },
      now,
    );
    logCheck(
      db,
      { petId, checkedAt: utc("2026-11-05T08:00:00"), leftMl: 210, refilledToMl: 500 },
      now,
    );
    // A wet food with no moisture of its own: 80% of 50 g, as an estimate.
    const { id: foodId } = db
      .insert(food)
      .values({ name: "Chicken in gravy", foodTypeId: 1, kcalPerKg: 800 })
      .returning({ id: food.id })
      .get();
    db.insert(feedEntry)
      .values({
        petId,
        foodId,
        fedAt: utc("2026-11-06T07:00:00"),
        servedG: 50,
        leftoverReturnedToStock: false,
        kcalPerKg: 800,
      })
      .run();

    const summary = waterSummary(db, petId, now);

    expect(summary?.card).toEqual({
      bowlMl: null,
      bowlSpread: false,
      foodMl: 40,
      totalMl: 40,
      estimated: true,
      uncountedFoods: [],
    });
    expect(summary?.days.slice(-5)).toEqual([
      { day: "2026-11-02", totalMl: null, estimated: false },
      { day: "2026-11-03", totalMl: null, estimated: true },
      { day: "2026-11-04", totalMl: 135, estimated: true },
      { day: "2026-11-05", totalMl: null, estimated: true },
      { day: "2026-11-06", totalMl: 40, estimated: true },
    ]);
    // Only the 4th lies wholly between two checks, so only it has a total and counts.
    expect(summary?.trend.recentMl).toBe(135);
  });
});

describe("waterPeriod", () => {
  it("sets a period's average against the usual of the 21 days before it", () => {
    const { db, petId } = trackedCat();
    const at = utc("2026-10-31T12:00:00");
    db.insert(weightEntry).values({ petId, measuredAt: at, weightG: 4000 }).run();
    // 10 ml a day for ten days, then 20 ml a day for ten more, each after
    // 10 ml a day of evaporation.
    for (const [checkedAt, leftMl] of [
      ["2026-10-10T00:00:00", null],
      ["2026-10-20T00:00:00", 300],
      ["2026-10-30T00:00:00", 200],
    ] as const) {
      logCheck(db, { petId, checkedAt: utc(checkedAt), leftMl, refilledToMl: 500 }, at);
    }

    const water = waterPeriod(db, petId, "2026-10-20", "2026-11-01", at);

    expect(water).toMatchObject({ usualMl: 10, averageMl: 20, averageMlPerKg: 5 });
    // The 30th awaits its check, the 31st is today so far, and November is still to come.
    expect(water?.days.slice(-4)).toEqual([
      { day: "2026-10-29", totalMl: 20, estimated: true },
      { day: "2026-10-30", totalMl: null, estimated: false },
      { day: "2026-10-31", totalMl: 0, estimated: false },
      { day: "2026-11-01", totalMl: null, estimated: false },
    ]);
  });

  it("falls back to the pet's usual as it stands now for a period with no checks before it", () => {
    const { db, petId } = trackedCat();
    const at = utc("2026-10-31T12:00:00");
    for (const [checkedAt, leftMl] of [
      ["2026-10-10T00:00:00", null],
      ["2026-10-20T00:00:00", 300],
      ["2026-10-30T00:00:00", 200],
    ] as const) {
      logCheck(db, { petId, checkedAt: utc(checkedAt), leftMl, refilledToMl: 500 }, at);
    }

    // Nothing was checked before the 10th. Of the 21 days before the last
    // week, ten were at 10 ml and five at 20 ml.
    expect(waterPeriod(db, petId, "2026-10-10", "2026-10-16", at)).toMatchObject({
      usualMl: 13,
      averageMl: 10,
    });
  });
});
