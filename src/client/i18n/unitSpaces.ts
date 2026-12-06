import type { ResourceKey } from "i18next";

const unitAfterNumber = /([}\d#]) (?=(?:kcal|g|kg|ml|Mo|MB)(?![\p{L}\d]))/gu;

/**
 * Joins each number to its unit with a no-break space, so "kcal" never wraps
 * onto a line alone. Translators type a plain space; this adds the no-break one.
 */
export function keepUnitsWithNumbers(resources: ResourceKey): ResourceKey {
  if (typeof resources === "string") {
    return resources.replace(unitAfterNumber, "$1\u00A0");
  }
  return Object.fromEntries(
    Object.entries(resources).map(([key, value]: [string, ResourceKey]) => [
      key,
      keepUnitsWithNumbers(value),
    ]),
  );
}
