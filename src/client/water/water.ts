import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import { MORE_THAN_USUAL } from "../../shared/water.js";
import { api } from "../api.js";
import { apiError } from "../lib/apiError.js";
import { AFFECTED, refresh } from "../lib/refresh.js";

const water = api.api.pets[":id"].water;

export type WaterSummary = InferResponseType<typeof water.$get, 200>;
export type WaterCheck = InferResponseType<typeof water.checks.$get, 200>[number];
type WaterCheckBody = InferRequestType<typeof water.checks.$post>["json"];

/** Whole app days from `day` back from `today`: 0 for today, 1 for yesterday. */
export function daysAgo(day: string, today: string): number {
  return Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
}

/**
 * How a day's bar is drawn: lighter for today while it is still going, darker
 * for a day that stands out above the pet's usual, by the margin that raises
 * the "Drinking more than usual" note.
 */
export function barTone(
  day: { day: string; totalMl: number | null },
  today: string,
  usualMl: number | null,
): "today" | "above" | "daily" {
  if (day.day === today) {
    return "today";
  }
  const above =
    day.totalMl !== null &&
    usualMl !== null &&
    usualMl > 0 &&
    day.totalMl >= usualMl * MORE_THAN_USUAL;
  return above ? "above" : "daily";
}

export function useWater(petId: number) {
  return useQuery({
    queryKey: ["water", petId],
    queryFn: async () => {
      const response = await water.$get({ param: { id: String(petId) } });
      if (!response.ok) {
        throw new Error("Could not load the water summary");
      }
      return response.json();
    },
  });
}

/** A pet's bowl checks, newest first. */
export function useWaterChecks(petId: number) {
  return useQuery({
    queryKey: ["water", petId, "checks"],
    queryFn: async () => {
      const response = await water.checks.$get({ param: { id: String(petId) } });
      if (!response.ok) {
        throw new Error("Could not load the bowl checks");
      }
      return response.json();
    },
  });
}

export function useLogWaterCheck(petId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    meta: { failed: "waterCheck" },
    mutationFn: async (json: WaterCheckBody) => {
      const response = await water.checks.$post({ param: { id: String(petId) }, json });
      if (!response.ok) {
        throw await apiError(response);
      }
    },
    onSuccess: () => refresh(queryClient, AFFECTED.waterCheck),
  });
}
