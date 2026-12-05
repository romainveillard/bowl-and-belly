import { expect, it } from "vitest";
import { keepUnitsWithNumbers } from "./unitSpaces.js";

it("joins a unit to the number before it, however the number is written", () => {
  expect(
    keepUnitsWithNumbers({
      target: { kcal: "{kcal, number} kcal a day" },
      portion: "Portion of 85 g",
      stock: "{count, plural, one {# kg} other {# kg}}",
      upload: "Up to 5 MB, or 5 Mo",
      water: "{ml, number} ml",
    }),
  ).toEqual({
    target: { kcal: "{kcal, number}\u00A0kcal a day" },
    portion: "Portion of 85\u00A0g",
    stock: "{count, plural, one {#\u00A0kg} other {#\u00A0kg}}",
    upload: "Up to 5\u00A0MB, or 5\u00A0Mo",
    water: "{ml, number}\u00A0ml",
  });
});

it("leaves a word that merely starts like a unit alone", () => {
  expect(keepUnitsWithNumbers("5 giorni")).toBe("5 giorni");
  expect(keepUnitsWithNumbers("{count, number} Mois")).toBe("{count, number} Mois");
});

it("leaves a string that already has its no-break space unchanged", () => {
  expect(keepUnitsWithNumbers("{kcal, number}\u00A0kcal")).toBe("{kcal, number}\u00A0kcal");
});
