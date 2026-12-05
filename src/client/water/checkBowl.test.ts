import { describe, expect, it } from "vitest";
import { checkBowlProblems, drunkSince, readCheckBowl, unmeasuredDays } from "./checkBowl.js";

const utc = (iso: string) => new Date(`${iso}Z`);
// Refilled to 500 ml after 120 ml was found.
const refill = { checkedAt: utc("2026-12-03T08:10:00"), leftMl: 120, refilledToMl: 500 };
const now = utc("2026-12-05T09:00:00");

describe("drunkSince", () => {
  it("takes evaporation off and gives a daily rate over whole days", () => {
    expect(drunkSince(refill, 210, utc("2026-12-05T08:10:00"), 10)).toEqual({
      drunkMl: 270,
      over: { days: 2 },
      perDayMl: 135,
      evaporatedMl: 20,
    });
  });

  it("counts in hours under a day, with no daily rate", () => {
    expect(drunkSince(refill, 440, utc("2026-12-03T14:10:00"), 10)).toEqual({
      drunkMl: 58,
      over: { hours: 6 },
      perDayMl: null,
      evaporatedMl: 3,
    });
  });

  it("puts down to evaporation no more than the bowl lost", () => {
    expect(drunkSince(refill, 495, utc("2026-12-05T08:10:00"), 10)).toMatchObject({
      drunkMl: 0,
      evaporatedMl: 5,
    });
  });

  it("waits for an amount the bowl could hold and a time after the last check", () => {
    expect(drunkSince(refill, null, now, 10)).toBeNull();
    expect(drunkSince(refill, 501, now, 10)).toBeNull();
    expect(drunkSince(refill, 210, refill.checkedAt, 10)).toBeNull();
  });
});

const problemsOf = (
  form: { left: string; refilled: boolean; refill: string; fresh?: boolean },
  previous: typeof refill | undefined,
  at: Date,
) => checkBowlProblems(readCheckBowl({ fresh: false, ...form }, previous), previous, at, now);

describe("checkBowlProblems", () => {
  it("measures what's left against the refill, not what was found before it", () => {
    const check = { left: "500", refilled: false, refill: "" };

    expect(problemsOf(check, refill, now).size).toBe(0);
    expect(problemsOf({ ...check, left: "501" }, refill, now).get("left")).toBe("aboveLevel");
  });

  it("asks for a refill amount only when the bowl was topped up", () => {
    const check = { left: "210", refilled: true, refill: "0" };

    expect(problemsOf(check, refill, now).get("refill")).toBe("refill");
    expect(problemsOf({ ...check, refilled: false }, refill, now).has("refill")).toBe(false);
  });

  it("refuses a time at or before the last check, or still to come", () => {
    const check = { left: "210", refilled: false, refill: "" };

    expect(problemsOf(check, refill, refill.checkedAt).get("when")).toBe("beforeLast");
    expect(problemsOf(check, refill, utc("2026-12-05T09:01:00")).get("when")).toBe("future");
  });

  it("takes a first fill with only the amount filled", () => {
    const first = { left: "", refilled: false, refill: "500" };

    expect(problemsOf(first, undefined, now).size).toBe(0);
    expect(readCheckBowl({ ...first, fresh: false }, undefined)).toMatchObject({
      leftMl: null,
      refilledToMl: 500,
    });
    expect(problemsOf({ ...first, refill: "" }, undefined, now).get("refill")).toBe("refill");
  });

  it("asks a fresh fill for the amount and a time after the last check, not for what was left", () => {
    // What was typed for a check stays in the form: more than the bowl held, and "Left as is".
    const fresh = { left: "900", refilled: false, refill: "600", fresh: true };

    expect(problemsOf(fresh, refill, now).size).toBe(0);
    expect(readCheckBowl(fresh, refill)).toMatchObject({ leftMl: null, refilledToMl: 600 });
    expect(problemsOf({ ...fresh, refill: "" }, refill, now).get("refill")).toBe("refill");
    expect(problemsOf(fresh, refill, refill.checkedAt).get("when")).toBe("beforeLast");
  });
});

describe("unmeasuredDays", () => {
  it("counts the days from the last check to the time chosen", () => {
    const hoursLater = (hours: number) => new Date(refill.checkedAt.getTime() + hours * 3_600_000);

    expect(unmeasuredDays(refill, hoursLater(49))).toBe(2);
    expect(unmeasuredDays(refill, hoursLater(73))).toBe(3);
    expect(unmeasuredDays(refill, hoursLater(5))).toBe(0);
    expect(unmeasuredDays(refill, refill.checkedAt)).toBeNull();
  });
});
