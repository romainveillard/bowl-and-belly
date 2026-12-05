import { drunkMl, evaporatedMl, levelAfter } from "../../shared/water.js";
import { parseWholeUpTo } from "../lib/format.js";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const MAX_ML = 1_000_000;

export interface CheckBowlForm {
  left: string;
  refilled: boolean;
  refill: string;
  /** Starting afresh after a check: a fill with nothing measured. */
  fresh: boolean;
}

/** The check before this one: when it was done, and what it left in the bowl. */
export interface PreviousCheck {
  checkedAt: Date;
  leftMl: number | null;
  refilledToMl: number | null;
}

export type CheckFieldName = "when" | "left" | "refill";
type CheckProblem = "future" | "beforeLast" | "left" | "aboveLevel" | "refill";

/** Top to bottom on a phone: the first invalid one takes focus. */
export const CHECK_FIELD_ORDER: CheckFieldName[] = ["when", "left", "refill"];

/** The amounts as the API takes them. A first fill and a fresh one measure nothing. */
export function readCheckBowl(form: CheckBowlForm, previous: PreviousCheck | undefined) {
  const measured = previous !== undefined && !form.fresh;
  const refillMl = parseWholeUpTo(form.refill, MAX_ML);
  return {
    measured,
    leftMl: measured ? parseWholeUpTo(form.left, MAX_ML) : null,
    refilledToMl: measured && !form.refilled ? null : refillMl,
    refilling: !measured || form.refilled,
  };
}

/** What keeps the check from saving, by field. `at` is when the check was done. */
export function checkBowlProblems(
  values: ReturnType<typeof readCheckBowl>,
  previous: PreviousCheck | undefined,
  at: Date,
  now: Date,
): Map<CheckFieldName, CheckProblem> {
  const problems = new Map<CheckFieldName, CheckProblem>();
  if (at > now) {
    problems.set("when", "future");
  } else if (previous && at <= previous.checkedAt) {
    problems.set("when", "beforeLast");
  }
  if (previous && values.measured) {
    if (values.leftMl === null) {
      problems.set("left", "left");
    } else if (values.leftMl > levelAfter(previous)) {
      problems.set("left", "aboveLevel");
    }
  }
  if (values.refilling && (values.refilledToMl === null || values.refilledToMl === 0)) {
    problems.set("refill", "refill");
  }
  return problems;
}

/**
 * The whole days a fresh fill at `at` leaves without a bowl figure: 0 under
 * half a day, and null when `at` doesn't come after the previous check.
 */
export function unmeasuredDays(previous: PreviousCheck, at: Date): number | null {
  const elapsedMs = at.getTime() - previous.checkedAt.getTime();
  return elapsedMs > 0 ? Math.round(elapsedMs / DAY_MS) : null;
}

/**
 * What the check will record as drunk since the previous one, for the line
 * under the fields. Null until the amount left and the time make sense.
 */
export function drunkSince(
  previous: PreviousCheck,
  leftMl: number | null,
  at: Date,
  evaporationMlPerDay: number,
) {
  const elapsedMs = at.getTime() - previous.checkedAt.getTime();
  const startMl = levelAfter(previous);
  if (leftMl === null || leftMl > startMl || elapsedMs <= 0) {
    return null;
  }
  const drunk = drunkMl(startMl, leftMl, evaporationMlPerDay, elapsedMs);
  const days = elapsedMs / DAY_MS;
  return {
    drunkMl: Math.round(drunk),
    // Under a day the span reads in hours, and a daily rate would be a guess.
    over:
      days < 1
        ? { hours: Math.max(1, Math.round(elapsedMs / HOUR_MS)) }
        : { days: Math.round(days) },
    perDayMl: days < 1 ? null : Math.round(drunk / days),
    // No more than the bowl lost: the rest of the allowance took nothing.
    evaporatedMl: Math.round(
      Math.min(startMl - leftMl, evaporatedMl(evaporationMlPerDay, elapsedMs)),
    ),
  };
}
