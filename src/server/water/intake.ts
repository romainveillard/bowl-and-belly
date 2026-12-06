import { addDays, appDayOf, appDayStart, type DaySettings } from "../../shared/app-day.js";
import type { FOOD_TYPE_KEYS } from "../../shared/enums.js";
import { drunkMl, levelAfter, MORE_THAN_USUAL, typicalMoisturePct } from "../../shared/water.js";

export interface Check {
  checkedAt: Date;
  leftMl: number | null;
  refilledToMl: number | null;
}

interface BowlDay {
  /** Unrounded, so that a day's total is rounded once. */
  ml: number;
  /** Part of it was spread from an interval longer than the day. */
  estimated: boolean;
}

/**
 * Water drunk from the bowl per app day. Each check closes the interval since
 * the one before it, and what was drunk over an interval is spread evenly
 * over the time it covers. `checks` are oldest first. A day no closed
 * interval reaches has no entry, nor has a day outside `window`, the app
 * days asked for.
 */
export function bowlByDay(
  checks: Check[],
  evaporationMlPerDay: number,
  settings: DaySettings,
  window: { from: string; to: string },
): Map<string, BowlDay> {
  const windowStart = appDayStart(window.from, settings).getTime();
  const windowEnd = appDayStart(addDays(window.to, 1), settings).getTime();
  const days = new Map<string, BowlDay>();
  for (const [i, check] of checks.entries()) {
    const previous = checks[i - 1];
    const from = previous?.checkedAt.getTime() ?? 0;
    const to = check.checkedAt.getTime();
    if (
      !previous ||
      check.leftMl === null ||
      to <= from ||
      to <= windowStart ||
      from >= windowEnd
    ) {
      continue;
    }
    const total = drunkMl(levelAfter(previous), check.leftMl, evaporationMlPerDay, to - from);
    // Spread over more than one day, wherever those days fall.
    const estimated =
      appDayOf(previous.checkedAt, settings) !== appDayOf(new Date(to - 1), settings);

    // Only the days asked for are walked: a check can be dated years before
    // the next, and each day costs two time zone conversions.
    const first = from < windowStart ? window.from : appDayOf(previous.checkedAt, settings);
    const last = to >= windowEnd ? window.to : appDayOf(check.checkedAt, settings);
    for (let day = first; day <= last; day = addDays(day, 1)) {
      // Real instants at both ends, so a 23- or 25-hour day takes its true share.
      const overlap =
        Math.min(to, appDayStart(addDays(day, 1), settings).getTime()) -
        Math.max(from, appDayStart(day, settings).getTime());
      if (overlap > 0) {
        const sofar = days.get(day) ?? { ml: 0, estimated: false };
        days.set(day, {
          ml: sofar.ml + (total * overlap) / (to - from),
          estimated: sofar.estimated || estimated,
        });
      }
    }
  }
  return days;
}

/**
 * The stretches of time that closed intervals cover without a break, oldest
 * first. A fill with nothing measured closes no interval, so the time before
 * it is left out. `checks` are oldest first.
 */
export function coveredSpans(checks: Check[]): { from: number; to: number }[] {
  const spans: { from: number; to: number }[] = [];
  for (const [i, check] of checks.entries()) {
    const previous = checks[i - 1];
    if (!previous || check.leftMl === null) {
      continue;
    }
    const from = previous.checkedAt.getTime();
    const to = check.checkedAt.getTime();
    const last = spans.at(-1);
    if (last?.to === from) {
      last.to = to;
    } else {
      spans.push({ from, to });
    }
  }
  return spans;
}

export interface FeedWater {
  servedG: number;
  leftoverG: number | null;
  food: { name: string; moisturePct: number | null };
  type: { systemKey: (typeof FOOD_TYPE_KEYS)[number] | null; typicalMoisturePct: number | null };
}

/**
 * Water eaten with a day's feeds: grams eaten times the food's moisture. A
 * food with no moisture of its own takes its type's typical value, which
 * makes the figure an estimate; with neither, it adds nothing and is named
 * in `uncounted`.
 */
export function foodWater(feeds: FeedWater[]) {
  let ml = 0;
  let estimated = false;
  const uncounted = new Set<string>();
  for (const feed of feeds) {
    const moisturePct = feed.food.moisturePct ?? typicalMoisturePct(feed.type);
    if (moisturePct === null) {
      uncounted.add(feed.food.name);
      continue;
    }
    estimated ||= feed.food.moisturePct === null;
    ml += ((feed.servedG - (feed.leftoverG ?? 0)) * moisturePct) / 100;
  }
  return { ml, estimated, uncounted: [...uncounted] };
}

/** The trend looks at the last four weeks, today included. */
export const TREND_DAYS = 28;
const RECENT_DAYS = 7;
/** The days before the ones looked at that say what is usual. */
export const USUAL_DAYS = TREND_DAYS - RECENT_DAYS;
/** Fewer days with data than this say too little about what is usual. */
const MIN_DAYS_FOR_USUAL = 14;
/**
 * How many of them the usual itself must rest on. The trend's last 7 days can
 * never supply more than half of the 14, but a month could supply nearly all.
 */
const MIN_DAYS_IN_USUAL = 7;
/** Fewer of the last 7 than this and one thirsty day could raise the note alone. */
const MIN_RECENT_DAYS_FOR_NOTE = 3;

const mean = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

interface DayTotal {
  totalMl: number;
  complete: boolean;
}

const totalsOf = (days: DayTotal[]) => days.filter((day) => day.complete).map((day) => day.totalMl);
const rounded = (value: number | null) => (value === null ? null : Math.round(value));
const perKg = (ml: number | null, weightG: number | null) =>
  ml === null || weightG === null ? null : Math.round((ml * 1000) / weightG);

/**
 * The usual over the `before` days, or null until they and the days set
 * against them have enough data between them, enough of it in `before`. The
 * band, the darker bars and the "Drinking more than usual" note all hang on
 * this one figure, so they arrive together.
 */
function usualOf(before: DayTotal[], compared: DayTotal[]) {
  const totals = totalsOf(before);
  const enough =
    totals.length >= MIN_DAYS_IN_USUAL &&
    totals.length + totalsOf(compared).length >= MIN_DAYS_FOR_USUAL;
  return enough ? mean(totals) : null;
}

/**
 * Compares the last 7 days with the 21 before them, the pet's own usual.
 * `days` are the trend's days, oldest first; only complete days count, so a
 * day still under way or awaiting its bowl check never drags an average down.
 */
export function waterTrend(days: DayTotal[], weightG: number | null) {
  const usual = usualOf(days.slice(0, -RECENT_DAYS), days.slice(-RECENT_DAYS));
  const recentTotals = totalsOf(days.slice(-RECENT_DAYS));
  const recent = mean(recentTotals);
  return {
    usualMl: rounded(usual),
    recentMl: rounded(recent),
    drinkingMore:
      usual !== null &&
      recent !== null &&
      usual > 0 &&
      recentTotals.length >= MIN_RECENT_DAYS_FOR_NOTE &&
      recent >= usual * MORE_THAN_USUAL,
    recentMlPerKg: perKg(recent, weightG),
  };
}

/**
 * A period's daily average over its complete days, beside the usual of the
 * `before` days that led up to it.
 */
export function periodWater(before: DayTotal[], period: DayTotal[], weightG: number | null) {
  const average = mean(totalsOf(period));
  return {
    usualMl: rounded(usualOf(before, period)),
    averageMl: rounded(average),
    averageMlPerKg: perKg(average, weightG),
  };
}
