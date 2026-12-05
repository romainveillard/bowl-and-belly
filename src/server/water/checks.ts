import { and, asc, desc, eq, gte, isNotNull, lt } from "drizzle-orm";
import { addDays, appDayOf, appDayStart } from "../../shared/app-day.js";
import { levelAfter } from "../../shared/water.js";
import type { DbOrTx } from "../db/open.js";
import { feedEntry, food, foodType, pet, waterCheck } from "../db/schema.js";
import { latestWeightG } from "../pets/targets.js";
import { daySettings } from "../settings.js";
import { bowlByDay, foodWater, TREND_DAYS, waterTrend, type FeedWater } from "./intake.js";

const checkColumns = {
  id: waterCheck.id,
  checkedAt: waterCheck.checkedAt,
  leftMl: waterCheck.leftMl,
  refilledToMl: waterCheck.refilledToMl,
};

/** A pet's bowl checks, newest first. */
export function listChecks(db: DbOrTx, petId: number) {
  return db
    .select(checkColumns)
    .from(waterCheck)
    .where(eq(waterCheck.petId, petId))
    .orderBy(desc(waterCheck.checkedAt), desc(waterCheck.id))
    .all();
}

/**
 * Records a bowl check. The first one is a fill with nothing to measure;
 * every later one says what was left, and must come after the last, since
 * each check closes the interval the one before it opened. Returns the new
 * id, or why it was refused.
 */
export function logCheck(
  db: DbOrTx,
  check: { petId: number; checkedAt: Date; leftMl: number | null; refilledToMl: number | null },
  now: Date,
) {
  const exists = db.select({ id: pet.id }).from(pet).where(eq(pet.id, check.petId)).get();
  if (!exists) {
    return "not_found" as const;
  }
  const previous = listChecks(db, check.petId)[0];
  if (!previous) {
    if (check.leftMl !== null) {
      return "invalid_left" as const;
    }
    if (check.refilledToMl === null) {
      return "invalid_refill" as const;
    }
  } else {
    if (check.leftMl === null) {
      return "invalid_left" as const;
    }
    if (check.checkedAt <= previous.checkedAt) {
      return "out_of_order" as const;
    }
    if (check.leftMl > levelAfter(previous)) {
      return "above_level" as const;
    }
  }
  return db
    .insert(waterCheck)
    .values({ ...check, createdAt: now })
    .returning({ id: waterCheck.id })
    .get();
}

/**
 * What the Today card and the profile trend show: each of the last 28 app
 * days' water, today's breakdown, and how the last week compares with the
 * pet's usual. Undefined if the pet is gone.
 */
export function waterSummary(db: DbOrTx, petId: number, now: Date) {
  const owner = db
    .select({ evaporationMlPerDay: pet.waterEvaporationMlPerDay })
    .from(pet)
    .where(eq(pet.id, petId))
    .get();
  if (!owner) {
    return undefined;
  }
  const settings = daySettings(db);
  const today = appDayOf(now, settings);
  const from = addDays(today, 1 - TREND_DAYS);
  const windowStart = appDayStart(from, settings);

  // The check before the window opens the interval that runs into it.
  const before = db
    .select(checkColumns)
    .from(waterCheck)
    .where(and(eq(waterCheck.petId, petId), lt(waterCheck.checkedAt, windowStart)))
    .orderBy(desc(waterCheck.checkedAt), desc(waterCheck.id))
    .limit(1)
    .all();
  const since = db
    .select(checkColumns)
    .from(waterCheck)
    .where(and(eq(waterCheck.petId, petId), gte(waterCheck.checkedAt, windowStart)))
    .orderBy(asc(waterCheck.checkedAt), asc(waterCheck.id))
    .all();
  const checks = [...before, ...since];
  const bowl = bowlByDay(checks, owner.evaporationMlPerDay, settings);
  const firstAt = checks[0]?.checkedAt;
  const lastAt = checks.at(-1)?.checkedAt;

  const feeds = db
    .select({
      fedAt: feedEntry.fedAt,
      servedG: feedEntry.servedG,
      leftoverG: feedEntry.leftoverG,
      food: { name: food.name, moisturePct: food.moisturePct },
      type: { systemKey: foodType.systemKey, typicalMoisturePct: foodType.typicalMoisturePct },
    })
    .from(feedEntry)
    .innerJoin(food, eq(feedEntry.foodId, food.id))
    .innerJoin(foodType, eq(food.foodTypeId, foodType.id))
    .where(and(eq(feedEntry.petId, petId), gte(feedEntry.fedAt, windowStart)))
    .all();
  const feedsByDay = new Map<string, FeedWater[]>();
  for (const feed of feeds) {
    const day = appDayOf(feed.fedAt, settings);
    feedsByDay.set(day, [...(feedsByDay.get(day) ?? []), feed]);
  }

  const days = Array.from({ length: TREND_DAYS }, (_, i) => {
    const day = addDays(from, i);
    const fromBowl = bowl.get(day);
    const fromFood = foodWater(feedsByDay.get(day) ?? []);
    return {
      day,
      bowl: fromBowl,
      food: fromFood,
      totalMl: Math.round((fromBowl?.ml ?? 0) + fromFood.ml),
      estimated: (fromBowl?.estimated ?? false) || fromFood.estimated,
      // Closed intervals cover the whole day, so its bowl figure is final.
      complete:
        firstAt !== undefined &&
        lastAt !== undefined &&
        appDayStart(day, settings) >= firstAt &&
        appDayStart(addDays(day, 1), settings) <= lastAt,
    };
  });
  const current = days.at(-1);

  const lastFill = db
    .select({ checkedAt: waterCheck.checkedAt })
    .from(waterCheck)
    .where(and(eq(waterCheck.petId, petId), isNotNull(waterCheck.refilledToMl)))
    .orderBy(desc(waterCheck.checkedAt), desc(waterCheck.id))
    .limit(1)
    .get();

  return {
    today,
    evaporationMlPerDay: owner.evaporationMlPerDay,
    lastFilledAt: lastFill?.checkedAt ?? null,
    card: {
      /** Null until a check closes an interval that reaches today. */
      bowlMl: current?.bowl ? Math.round(current.bowl.ml) : null,
      bowlSpread: current?.bowl?.estimated ?? false,
      foodMl: Math.round(current?.food.ml ?? 0),
      totalMl: current?.totalMl ?? 0,
      estimated: current?.estimated ?? false,
      uncountedFoods: current?.food.uncounted ?? [],
    },
    // A past day whose bowl figure is missing or still partial has no total:
    // it would read as a drop until the next check fills it in.
    days: days.map(({ day, totalMl, estimated, complete }) => ({
      day,
      totalMl: complete || day === today ? totalMl : null,
      estimated,
    })),
    trend: waterTrend(days, latestWeightG(db, petId)),
  };
}
