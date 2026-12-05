import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";

// The app opens its database on import, so it gets a folder of its own.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "bowl-pets-"));
const { web } = await import("../web.js");

function send(method: string, url: string, body?: unknown) {
  return web.request(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

const created = z.object({ id: z.number() });

// A cat with no weigh-in, so the formula has nothing to suggest.
const miso = {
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
};

describe("PUT /api/pets/:id", () => {
  it("refuses going back to a formula with nothing to suggest, keeping the whole form unsaved", async () => {
    const { id } = created.parse(await (await send("POST", "/api/pets", miso)).json());

    const response = await send("PUT", `/api/pets/${id}`, {
      ...miso,
      name: "Misou",
      manualTargetKcal: null,
    });
    const after = await (await send("GET", `/api/pets/${id}`)).json();

    expect([response.status, await response.json()]).toEqual([409, { code: "no_suggestion" }]);
    expect(after).toMatchObject({ name: "Miso", targets: [{ kcalPerDay: 300, source: "manual" }] });
  });

  it("refuses a birth date still to come", async () => {
    const { id } = created.parse(await (await send("POST", "/api/pets", miso)).json());

    const response = await send("PUT", `/api/pets/${id}`, { ...miso, birthDate: "2999-01-01" });

    expect(await response.json()).toEqual({ code: "in_future" });
  });
});

describe("POST /api/pets/:id/water/checks", () => {
  it("takes a first fill, then refuses a check dated before it", async () => {
    const { id } = created.parse(
      await (await send("POST", "/api/pets", { ...miso, waterTrackingEnabled: true })).json(),
    );

    const filled = await send("POST", `/api/pets/${id}/water/checks`, {
      leftMl: null,
      refilledToMl: 500,
    });
    const earlier = await send("POST", `/api/pets/${id}/water/checks`, {
      date: "2026-11-20",
      time: "08:00",
      leftMl: 300,
      refilledToMl: null,
    });
    const water = await (await send("GET", `/api/pets/${id}/water`)).json();

    expect(filled.status).toBe(201);
    expect([earlier.status, await earlier.json()]).toEqual([400, { code: "out_of_order" }]);
    expect(water).toMatchObject({
      lastCheck: { leftMl: null, refilledToMl: 500 },
      lastRefilledToMl: 500,
    });
  });

  it("refuses a check for a pet with water tracking off", async () => {
    const { id } = created.parse(await (await send("POST", "/api/pets", miso)).json());

    const response = await send("POST", `/api/pets/${id}/water/checks`, {
      leftMl: null,
      refilledToMl: 500,
    });

    expect([response.status, await response.json()]).toEqual([400, { code: "water_tracking_off" }]);
  });

  it("refuses a check still to come, and one with no amount at all", async () => {
    const { id } = created.parse(await (await send("POST", "/api/pets", miso)).json());

    const future = await send("POST", `/api/pets/${id}/water/checks`, {
      date: "2999-01-01",
      time: "08:00",
      leftMl: null,
      refilledToMl: 500,
    });
    const empty = await send("POST", `/api/pets/${id}/water/checks`, {
      leftMl: null,
      refilledToMl: null,
    });

    expect(await future.json()).toEqual({ code: "in_future" });
    expect(await empty.json()).toEqual({ code: "invalid_request", fields: ["refilledToMl"] });
  });
});
