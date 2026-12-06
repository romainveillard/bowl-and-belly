import { and, asc, desc, eq, gte, isNotNull, lt } from "drizzle-orm";
import { addDays, appDayOf, appDayStart } from "../../shared/app-day.js";
import { levelAfter } from "../../shared/water.js";
import type { DbOrTx } from "../db/open.js";
import { feedEntry, food, foodType, pet, waterCheck } from "../db/schema.js";
import { latestWeightG } from "../pets/targets.js";
import { daySettings } from "../settings.js";
import {
  bowlByDay,
  coveredSpans,
  foodWater,
  periodWater,
  TREND_DAYS,
  USUAL_DAYS,
  waterTrend,
  type FeedWater,
} from "./intake.js";

const checkColumns = {
  checkedAt: waterCheck.checkedAt,
  leftMl: waterCheck.leftMl,
  refilledToMl: waterCheck.refilledToMl,
};

function lastCheck(db: DbOrTx, petId: number) {
  return db
    .select(checkColumns)
    .from(waterCheck)
    .where(eq(waterCheck.petId, petId))
    .orderBy(desc(waterCheck.checkedAt), desc(waterCheck.id))
    .limit(1)
    .get();
}

/**
 * Records a bowl check for a pet with water tracking on. A check either says
 * what was left, which closes the interval the one before it opened, or is a
 * fill with nothing measured: the first check always is, and a later one
 * starts afresh, leaving the time since the last check without a figure. A
 * check must come after the last. Returns the new id, or why it was refused.
 */
export function logCheck(
  db: DbOrTx,
  check: { petId: number; checkedAt: Date; leftMl: number | null; refilledToMl: number | null },
  now: Date,
) {
  const owner = db
    .select({ tracked: pet.waterTrackingEnabled, archivedAt: pet.archivedAt })
    .from(pet)
    .where(eq(pet.id, check.petId))
    .get();
  if (!owner || owner.archivedAt) {
    return "not_found" as const;
  }
  if (!owner.tracked) {
    return "water_tracking_off" as const;
  }
  const previous = lastCheck(db, check.petId);
  if (check.leftMl === null) {
    if (check.refilledToMl === null) {
      return "invalid_refill" as const;
    }
  } else if (!previous) {
    return "invalid_left" as const;
  }
  if (previous) {
    if (check.checkedAt <= previous.checkedAt) {
      return "out_of_order" as const;
    }
    if (check.leftMl !== null && check.leftMl > levelAfter(previous)) {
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
 * Each app day's water from `from` to `to`: bowl, food and their total, and
 * whether closed intervals cover the whole day. Undefined if the pet is gone.
 */
function waterDays(db: DbOrTx, petId: number, from: string, to: string, now: Date) {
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
  const bowl = bowlByDay(checks, owner.evaporationMlPerDay, settings, { from, to });
  const spans = coveredSpans(checks);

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
    .where(
      and(
        eq(feedEntry.petId, petId),
        gte(feedEntry.fedAt, windowStart),
        lt(feedEntry.fedAt, appDayStart(addDays(to, 1), settings)),
      ),
    )
    .all();
  const feedsByDay = new Map<string, FeedWater[]>();
  for (const feed of feeds) {
    const day = appDayOf(feed.fedAt, settings);
    feedsByDay.set(day, [...(feedsByDay.get(day) ?? []), feed]);
  }

  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const fromBowl = bowl.get(day);
    const fromFood = foodWater(feedsByDay.get(day) ?? []);
    const startsAt = appDayStart(day, settings).getTime();
    const endsAt = appDayStart(addDays(day, 1), settings).getTime();
    days.push({
      day,
      bowl: fromBowl,
      food: fromFood,
      totalMl: Math.round((fromBowl?.ml ?? 0) + fromFood.ml),
      estimated: (fromBowl?.estimated ?? false) || fromFood.estimated,
      // Closed intervals cover the whole day, so its bowl figure is final.
      complete: spans.some((span) => startsAt >= span.from && endsAt <= span.to),
    });
  }
  return { today, evaporationMlPerDay: owner.evaporationMlPerDay, days };
}

type WaterDay = NonNullable<ReturnType<typeof waterDays>>["days"][number];

// A past day whose bowl figure is missing or still partial has no total: it
// would read as a drop until the next check fills it in. Nor has a day to come.
const charted = (today: string) => (day: WaterDay) => ({
  day: day.day,
  totalMl: day.complete || day.day === today ? day.totalMl : null,
  estimated: day.estimated,
});

/**
 * What the Today card and the profile trend show: each of the last 28 app
 * days' water, today's breakdown, and how the last week compares with the
 * pet's usual. Undefined if the pet is gone.
 */
export function waterSummary(db: DbOrTx, petId: number, now: Date) {
  const today = appDayOf(now, daySettings(db));
  const water = waterDays(db, petId, addDays(today, 1 - TREND_DAYS), today, now);
  if (!water) {
    return undefined;
  }
  const { days } = water;
  const current = days.at(-1);
  const bowlMl = current?.bowl ? Math.round(current.bowl.ml) : null;
  const totalMl = current?.totalMl ?? 0;

  const lastFill = db
    .select({ checkedAt: waterCheck.checkedAt, refilledToMl: waterCheck.refilledToMl })
    .from(waterCheck)
    .where(and(eq(waterCheck.petId, petId), isNotNull(waterCheck.refilledToMl)))
    .orderBy(desc(waterCheck.checkedAt), desc(waterCheck.id))
    .limit(1)
    .get();

  return {
    today,
    evaporationMlPerDay: water.evaporationMlPerDay,
    lastFilledAt: lastFill?.checkedAt ?? null,
    /** What the next bowl check starts from and offers again. */
    lastCheck: lastCheck(db, petId) ?? null,
    lastRefilledToMl: lastFill?.refilledToMl ?? null,
    card: {
      /** Null until a check closes an interval that reaches today. */
      bowlMl,
      bowlSpread: current?.bowl?.estimated ?? false,
      // The rest of the rounded total, so the two parts always add up to it.
      foodMl: totalMl - (bowlMl ?? 0),
      totalMl,
      estimated: current?.estimated ?? false,
      uncountedFoods: current?.food.uncounted ?? [],
    },
    days: days.map(charted(today)),
    trend: waterTrend(days, latestWeightG(db, petId)),
  };
}

/**
 * Insights' water for the app days `from` to `to`: each day's total, the
 * period's daily average, and the usual of the 21 days before it, so that a
 * past period is set against what was usual then. A period those days can't
 * speak for because tracking only began during them or later, such as the
 * first month, takes the pet's usual as it stands now instead, for as long as
 * it reaches into the trend's days. Any other period with too little before
 * it has no usual: today's would pass for what was usual then. Undefined if
 * the pet is gone.
 */
export function waterPeriod(db: DbOrTx, petId: number, from: string, to: string, now: Date) {
  const usualFrom = addDays(from, -USUAL_DAYS);
  const water = waterDays(db, petId, usualFrom, to, now);
  if (!water) {
    return undefined;
  }
  const period = water.days.slice(USUAL_DAYS);
  const figures = periodWater(water.days.slice(0, USUAL_DAYS), period, latestWeightG(db, petId));
  return {
    days: period.map(charted(water.today)),
    ...figures,
    usualMl:
      figures.usualMl ??
      (to >= addDays(water.today, 1 - TREND_DAYS) &&
      trackedSince(db, petId, appDayStart(usualFrom, daySettings(db)))
        ? (waterSummary(db, petId, now)?.trend.usualMl ?? null)
        : null),
  };
}

/** Whether the pet's first bowl check is no older than `since`. */
function trackedSince(db: DbOrTx, petId: number, since: Date) {
  const first = db
    .select({ checkedAt: waterCheck.checkedAt })
    .from(waterCheck)
    .where(eq(waterCheck.petId, petId))
    .orderBy(asc(waterCheck.checkedAt))
    .limit(1)
    .get();
  return first !== undefined && first.checkedAt >= since;
}
