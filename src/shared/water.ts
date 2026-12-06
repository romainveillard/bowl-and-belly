import type { FOOD_TYPE_KEYS } from "./enums.js";

const DAY_MS = 86_400_000;

/**
 * Typical moisture of the built-in food types, in percent. Kept in code like
 * their labels: the seed only inserts missing rows, so a value in the column
 * would never reach instances that already have them.
 */
export const BUILT_IN_MOISTURE_PCT: Record<(typeof FOOD_TYPE_KEYS)[number], number> = {
  wet: 80,
  dry: 10,
};

/**
 * How far above the usual counts as standing out: for the last week's average,
 * which raises the "Drinking more than usual" note, and for a single day,
 * which darkens its bar.
 */
export const MORE_THAN_USUAL = 1.25;

/** The moisture assumed for a food of this type whose label figure isn't set, or null for none. */
export function typicalMoisturePct(type: {
  systemKey: (typeof FOOD_TYPE_KEYS)[number] | null;
  typicalMoisturePct: number | null;
}): number | null {
  return type.systemKey === null ? type.typicalMoisturePct : BUILT_IN_MOISTURE_PCT[type.systemKey];
}

/** What the bowl held once a check was done: the refill, or what was found when left as it was. */
export function levelAfter(check: { leftMl: number | null; refilledToMl: number | null }): number {
  return check.refilledToMl ?? check.leftMl ?? 0;
}

/** What evaporation alone took from a bowl over `elapsedMs`, unrounded. */
export function evaporatedMl(evaporationMlPerDay: number, elapsedMs: number): number {
  return (evaporationMlPerDay * elapsedMs) / DAY_MS;
}

/**
 * What was drunk from a bowl that went from `startMl` to `leftMl` over
 * `elapsedMs`, unrounded. Never negative: a bowl that lost less than
 * evaporation alone would take counts as nothing drunk.
 */
export function drunkMl(
  startMl: number,
  leftMl: number,
  evaporationMlPerDay: number,
  elapsedMs: number,
): number {
  return Math.max(0, startMl - leftMl - evaporatedMl(evaporationMlPerDay, elapsedMs));
}
