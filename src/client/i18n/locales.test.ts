import fs from "node:fs";
import { join } from "node:path";
import i18next from "i18next";
import ICU from "i18next-icu";
import { expect, it } from "vitest";

const folder = join(import.meta.dirname, "locales");
const locales = Object.fromEntries(
  fs
    .readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .map((file): [string, Record<string, unknown>] => [
      file.slice(0, -".json".length),
      JSON.parse(fs.readFileSync(join(folder, file), "utf8")),
    ]),
);

function localeFile(code: string): Record<string, unknown> {
  const messages = locales[code];
  if (!messages) {
    throw new Error(`No ${code}.json in ${folder}`);
  }
  return messages;
}
const enGB = localeFile("en-GB");
const fr = localeFile("fr");

function strings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") {
    return [[path, node]];
  }
  if (typeof node !== "object" || node === null) {
    return [];
  }
  return Object.entries(node).flatMap(([key, value]) =>
    strings(value, path ? `${path}.${key}` : key),
  );
}

const argumentsOf = (text: string) =>
  [...new Set([...text.matchAll(/\{\s*(\w+)\s*[,}]/g)].map(([, name]) => name ?? ""))].toSorted(
    (a, b) => a.localeCompare(b),
  );
const signatures = (locale: unknown) =>
  Object.fromEntries(strings(locale).map(([key, text]) => [key, argumentsOf(text)]));

// Only en-GB is type-checked, and no other language falls back on English.
it.each(Object.keys(locales).filter((code) => code !== "en-GB"))(
  "has the same keys in %s as in en-GB, each taking the same arguments",
  (code) => {
    expect(signatures(locales[code])).toEqual(signatures(enGB));
  },
);

// French puts a space before these marks; an ordinary one lets the mark wrap onto a line alone.
it("keeps French punctuation on the line of the word before it", () => {
  const breakable = strings(fr).filter(([, text]) => / [?!;:%»]|« /.test(text));
  expect(breakable).toEqual([]);
});

// "1 500 kcal" must not wrap with "kcal" alone on the next line.
it("keeps every number on the line of its unit", () => {
  const breakable = Object.values(locales).flatMap((locale) =>
    strings(locale).filter(([, text]) => /[}\d#] (kcal|g|kg|Mo|MB)(?![\p{L}\d])/u.test(text)),
  );
  expect(breakable).toEqual([]);
});

// i18next-icu formats an argument only when the message says so.
it("formats the numbers in messages, which no plain argument would", () => {
  const plain = Object.values(locales).flatMap((locale) =>
    strings(locale).filter(([, text]) =>
      /\{(kcal|served|grams|target|eaten|resting|left|percent|count)\}/.test(text),
    ),
  );
  expect(plain).toEqual([]);
});

it("groups thousands as each language does", async () => {
  const i18n = i18next.createInstance();
  await i18n.use(ICU).init({
    lng: "en-GB",
    resources: { "en-GB": { translation: enGB }, fr: { translation: fr } },
  });

  expect(i18n.t("target.kcal", { kcal: 1500 })).toBe("1,500\u00A0kcal");
  // French groups with a narrow no-break space.
  expect(i18n.t("target.kcal", { kcal: 1500, lng: "fr" })).toBe("1\u202F500\u00A0kcal");
});
