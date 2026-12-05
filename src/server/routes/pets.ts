import { clockTime, grams, kcalPerDay, millilitres, validate } from "../validate.js";
import { logCheck, waterSummary } from "../water/checks.js";
import { logCurrentWeight } from "../weights/readings.js";
import { and, count, desc, eq, isNotNull, isNull, TransactionRollbackError } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { instantAt } from "../../shared/app-day.js";
import { ACTIVITY_LEVELS, BIRTH_DATE_PRECISIONS, GOALS } from "../../shared/enums.js";
import { db } from "../db/client.js";
import { pet, petTarget, petType, weightEntry } from "../db/schema.js";
import { daySummaries } from "../feeds/days.js";
import { dropReplacedPhoto } from "../images/photos.js";
import { goalSetOn } from "../pets/goals.js";
import { agePrompt, answerAgePrompt } from "../pets/prompts.js";
import {
  applyTargetChoice,
  chooseTarget,
  chooseTargetAfterEdit,
  formulaInputs,
  latestWeightG,
  refusesFormula,
  targetOn,
} from "../pets/targets.js";
import { daySettings, today } from "../settings.js";

const idParam = z.object({ id: z.coerce.number().int() });

const petBody = z
  .object({
    name: z.string().trim().min(1).max(100),
    petTypeId: z.number().int(),
    photoId: z.number().int().nullable(),
    birthDate: z.iso.date(),
    birthDatePrecision: z.enum(BIRTH_DATE_PRECISIONS),
    neutered: z.boolean(),
    activityLevel: z.enum(ACTIVITY_LEVELS),
    goal: z.enum(GOALS),
    targetWeightG: grams.nullable(),
    /** Logged as a weigh-in when it differs from the latest one. */
    weightG: grams.nullable(),
    /** Null follows the calculated target. */
    manualTargetKcal: kcalPerDay.nullable(),
    waterTrackingEnabled: z.boolean(),
    waterEvaporationMlPerDay: millilitres,
  })
  .refine((body) => body.goal === "maintain" || body.targetWeightG !== null, {
    path: ["targetWeightG"],
  });

type PetBody = z.infer<typeof petBody>;

function profileOf(body: PetBody) {
  return {
    name: body.name,
    petTypeId: body.petTypeId,
    photoId: body.photoId,
    birthDate: body.birthDate,
    birthDatePrecision: body.birthDatePrecision,
    neutered: body.neutered,
    activityLevel: body.activityLevel,
    goal: body.goal,
    targetWeightG: body.goal === "maintain" ? null : body.targetWeightG,
    waterTrackingEnabled: body.waterTrackingEnabled,
    waterEvaporationMlPerDay: body.waterEvaporationMlPerDay,
  };
}

const petTypeLabel = { systemKey: petType.systemKey, name: petType.name };

export const petsRoutes = new Hono()
  .get("/", (c) => {
    const day = today(db);

    const pets = db
      .select({
        id: pet.id,
        name: pet.name,
        petTypeId: pet.petTypeId,
        type: petTypeLabel,
        birthDate: pet.birthDate,
        birthDatePrecision: pet.birthDatePrecision,
        photoId: pet.photoId,
        waterTrackingEnabled: pet.waterTrackingEnabled,
      })
      .from(pet)
      .innerJoin(petType, eq(pet.petTypeId, petType.id))
      .where(isNull(pet.archivedAt))
      .orderBy(pet.id)
      .all()
      .map((row) => ({
        ...row,
        weightG: latestWeightG(db, row.id),
        todayKcal: daySummaries(db, row.id, day, day, day)[0]?.eatenKcal ?? 0,
        targetKcal: targetOn(db, row.id, day)?.kcalPerDay ?? null,
      }));

    const archived = db.select({ count: count() }).from(pet).where(isNotNull(pet.archivedAt)).get();

    return c.json({ today: day, pets, archivedCount: archived?.count ?? 0 });
  })
  .get("/archived", (c) =>
    c.json(
      db
        .select({
          id: pet.id,
          name: pet.name,
          type: petTypeLabel,
          photoId: pet.photoId,
          archivedAt: pet.archivedAt,
        })
        .from(pet)
        .innerJoin(petType, eq(pet.petTypeId, petType.id))
        .where(isNotNull(pet.archivedAt))
        .orderBy(desc(pet.archivedAt))
        .all(),
    ),
  )
  .get("/:id", validate("param", idParam), (c) => {
    const { id } = c.req.valid("param");
    const row = db
      .select({
        id: pet.id,
        name: pet.name,
        petTypeId: pet.petTypeId,
        type: petTypeLabel,
        photoId: pet.photoId,
        birthDate: pet.birthDate,
        birthDatePrecision: pet.birthDatePrecision,
        neutered: pet.neutered,
        activityLevel: pet.activityLevel,
        goal: pet.goal,
        targetWeightG: pet.targetWeightG,
        goalSetOn: pet.goalSetOn,
        waterTrackingEnabled: pet.waterTrackingEnabled,
        waterEvaporationMlPerDay: pet.waterEvaporationMlPerDay,
      })
      .from(pet)
      .innerJoin(petType, eq(pet.petTypeId, petType.id))
      .where(eq(pet.id, id))
      .get();
    if (!row) {
      return c.json({ code: "not_found" as const }, 404);
    }

    const weights = db
      .select({
        id: weightEntry.id,
        measuredAt: weightEntry.measuredAt,
        weightG: weightEntry.weightG,
      })
      .from(weightEntry)
      .where(eq(weightEntry.petId, id))
      .orderBy(desc(weightEntry.measuredAt), desc(weightEntry.id))
      .all();
    const targets = db
      .select({
        effectiveFrom: petTarget.effectiveFrom,
        kcalPerDay: petTarget.kcalPerDay,
        source: petTarget.source,
      })
      .from(petTarget)
      .where(eq(petTarget.petId, id))
      .orderBy(desc(petTarget.effectiveFrom))
      .all();

    return c.json({ ...row, today: today(db), weights, targets });
  })
  .post("/", validate("json", petBody), (c) => {
    const body = c.req.valid("json");
    if (body.birthDate > today(db)) {
      return c.json({ code: "in_future" as const }, 400);
    }
    const id = db.transaction((tx) => {
      const profile = profileOf(body);
      const created = tx
        .insert(pet)
        .values({ ...profile, goalSetOn: goalSetOn(undefined, profile, today(tx)) })
        .returning({ id: pet.id })
        .get();
      logCurrentWeight(tx, created.id, body.weightG, new Date());
      chooseTarget(tx, created.id, today(tx), body.manualTargetKcal);
      return created.id;
    });
    return c.json({ id }, 201);
  })
  .put("/:id", validate("param", idParam), validate("json", petBody), (c) => {
    const { id } = c.req.valid("param");
    const body = c.req.valid("json");
    if (body.birthDate > today(db)) {
      return c.json({ code: "in_future" as const }, 400);
    }
    try {
      const result = db.transaction((tx) => {
        const before = tx
          .select({
            photoId: pet.photoId,
            goal: pet.goal,
            targetWeightG: pet.targetWeightG,
            goalSetOn: pet.goalSetOn,
          })
          .from(pet)
          .where(eq(pet.id, id))
          .get();
        const inputs = formulaInputs(tx, id);
        if (!before || !inputs) {
          return null;
        }
        const profile = profileOf(body);
        tx.update(pet)
          .set({ ...profile, goalSetOn: goalSetOn(before, profile, today(tx)) })
          .where(eq(pet.id, id))
          .run();
        dropReplacedPhoto(tx, before.photoId, body.photoId);
        const weighed = logCurrentWeight(tx, id, body.weightG, new Date());
        // Only known once the new profile and weight are in place; nothing
        // the form sent is kept when it is refused.
        if (refusesFormula(tx, id, today(tx), body.manualTargetKcal)) {
          tx.rollback();
        }
        return {
          targetKcal: chooseTargetAfterEdit(tx, id, today(tx), {
            before: inputs,
            weighed,
            manualKcal: body.manualTargetKcal,
          }),
        };
      });
      return result ? c.json(result) : c.json({ code: "not_found" as const }, 404);
    } catch (error) {
      if (error instanceof TransactionRollbackError) {
        return c.json({ code: "no_suggestion" as const }, 409);
      }
      throw error;
    }
  })
  .get("/:id/age-prompt", validate("param", idParam), (c) => {
    const { id } = c.req.valid("param");
    return c.json(agePrompt(db, id, today(db)));
  })
  .post(
    "/:id/age-prompt",
    validate("param", idParam),
    validate("json", z.object({ months: z.number().int(), update: z.boolean() })),
    (c) => {
      const { id } = c.req.valid("param");
      const { months, update } = c.req.valid("json");
      const exists = db.select({ id: pet.id }).from(pet).where(eq(pet.id, id)).get();
      if (!exists) {
        return c.json({ code: "not_found" as const }, 404);
      }
      const refused = db.transaction((tx) =>
        answerAgePrompt(tx, id, today(tx), { months, update }),
      );
      return refused
        ? c.json({ code: "invalid_request" as const, fields: ["months"] }, 400)
        : c.body(null, 204);
    },
  )
  .put(
    "/:id/target",
    validate("param", idParam),
    validate("json", z.object({ manualTargetKcal: kcalPerDay.nullable() })),
    (c) => {
      const { id } = c.req.valid("param");
      const { manualTargetKcal } = c.req.valid("json");
      const exists = db.select({ id: pet.id }).from(pet).where(eq(pet.id, id)).get();
      if (!exists) {
        return c.json({ code: "not_found" as const }, 404);
      }
      const refused = db.transaction((tx) =>
        applyTargetChoice(tx, id, today(tx), manualTargetKcal),
      );
      return refused ? c.json({ code: refused }, 409) : c.body(null, 204);
    },
  )
  .post("/:id/archive", validate("param", idParam), (c) => {
    const { id } = c.req.valid("param");
    const archived = db
      .update(pet)
      .set({ archivedAt: new Date() })
      .where(and(eq(pet.id, id), isNull(pet.archivedAt)))
      .returning({ id: pet.id })
      .get();
    return archived ? c.body(null, 204) : c.json({ code: "not_found" as const }, 404);
  })
  .post("/:id/restore", validate("param", idParam), (c) => {
    const { id } = c.req.valid("param");
    const restored = db
      .update(pet)
      .set({ archivedAt: null })
      .where(and(eq(pet.id, id), isNotNull(pet.archivedAt)))
      .returning({ id: pet.id })
      .get();
    return restored ? c.body(null, 204) : c.json({ code: "not_found" as const }, 404);
  })
  .get("/:id/water", validate("param", idParam), (c) => {
    const summary = waterSummary(db, c.req.valid("param").id, new Date());
    return summary ? c.json(summary) : c.json({ code: "not_found" as const }, 404);
  })
  .post(
    "/:id/water/checks",
    validate("param", idParam),
    validate(
      "json",
      z
        .object({
          /** The calendar date and clock time in the app time zone; neither is now. */
          date: z.iso.date().optional(),
          time: clockTime.optional(),
          /** Null on a fill with nothing measured: the first one, or one that starts afresh. */
          leftMl: millilitres.nullable(),
          /** Null when the bowl was left as it was. */
          refilledToMl: millilitres.positive().nullable(),
        })
        .refine((body) => (body.date === undefined) === (body.time === undefined), {
          path: ["time"],
        })
        .refine((body) => body.leftMl !== null || body.refilledToMl !== null, {
          path: ["refilledToMl"],
        }),
    ),
    (c) => {
      const { id } = c.req.valid("param");
      const { date, time, leftMl, refilledToMl } = c.req.valid("json");
      const now = new Date();
      const checkedAt =
        date === undefined || time === undefined
          ? now
          : instantAt(date, time, daySettings(db).timeZone);
      if (checkedAt > now) {
        return c.json({ code: "in_future" as const }, 400);
      }
      const result = db.transaction((tx) =>
        logCheck(tx, { petId: id, checkedAt, leftMl, refilledToMl }, now),
      );
      switch (result) {
        case "not_found":
          return c.json({ code: "not_found" as const }, 404);
        case "water_tracking_off":
          return c.json({ code: "water_tracking_off" as const }, 400);
        case "out_of_order":
          return c.json({ code: "out_of_order" as const }, 400);
        case "above_level":
          return c.json({ code: "above_level" as const }, 400);
        case "invalid_left":
          return c.json({ code: "invalid_request" as const, fields: ["leftMl"] }, 400);
        case "invalid_refill":
          return c.json({ code: "invalid_request" as const, fields: ["refilledToMl"] }, 400);
        default:
          return c.json(result, 201);
      }
    },
  );
