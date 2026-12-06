import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

// The app opens its database on import, so it gets a folder of its own.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "bowl-feeds-"));
const { web } = await import("../web.js");

function send(method: string, url: string, body?: unknown) {
  return web.request(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

const created = z.object({ id: z.number() });
let petId = 0;
let foodId = 0;

beforeAll(async () => {
  // Paris is an hour ahead of UTC in November, so a clock read as UTC shows.
  await send("PUT", "/api/settings", {
    timeZone: "Europe/Paris",
    dayStartsAt: "00:00",
    backupEnabled: false,
    backupFrequency: "daily",
    backupWeekday: null,
    backupTime: "03:30",
    backupKeep: 7,
  });
  const pet = await send("POST", "/api/pets", {
    name: "Miso",
    petTypeId: 1,
    photoId: null,
    birthDate: "2020-05-01",
    birthDatePrecision: "exact",
    neutered: true,
    activityLevel: "normal",
    goal: "maintain",
    targetWeightG: null,
    weightG: null,
    manualTargetKcal: 300,
    waterTrackingEnabled: false,
    waterEvaporationMlPerDay: 10,
  });
  petId = created.parse(await pet.json()).id;
  const food = await send("POST", "/api/foods", {
    name: "Salmon kibbles",
    brand: null,
    photoId: null,
    foodTypeId: 2,
    petTypeId: null,
    kcalPerKg: 3700,
    moisturePct: null,
    portionName: null,
    portionG: null,
    stockUnit: "g",
    stockG: 1000,
  });
  foodId = created.parse(await food.json()).id;
});

describe("POST /api/feeds", () => {
  it("logs a feed on an earlier date, at that time on the app's clock", async () => {
    const response = await send("POST", "/api/feeds", {
      petId,
      foodId,
      servedG: 20,
      date: "2026-11-20",
      time: "08:00",
      previousLeftover: null,
    });
    const days = await (
      await send("GET", `/api/feeds?petId=${petId}&from=2026-11-20&to=2026-11-20`)
    ).json();

    expect(response.status).toBe(201);
    expect(days).toMatchObject({
      days: [{ day: "2026-11-20", entries: [{ fedAt: "2026-11-20T07:00:00.000Z" }] }],
    });
  });

  it("refuses a time still to come", async () => {
    const response = await send("POST", "/api/feeds", {
      petId,
      foodId,
      servedG: 20,
      date: "2999-01-01",
      time: "08:00",
      previousLeftover: null,
    });

    expect([response.status, await response.json()]).toEqual([400, { code: "in_future" }]);
  });
});
