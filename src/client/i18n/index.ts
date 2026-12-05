import i18n, { type BackendModule, type ResourceKey } from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import ICU from "i18next-icu";
import { initReactI18next } from "react-i18next";
import { keepUnitsWithNumbers } from "./unitSpaces.js";

// Each locale is its own chunk, so only the language in use is downloaded.
const loaders = import.meta.glob<ResourceKey>("./locales/*.json", { import: "default" });
/** The language codes there are locale files for, in file name order. */
export const LANGUAGES = Object.keys(loaders).map((path) =>
  path.slice("./locales/".length, -".json".length),
);

const locales: BackendModule = {
  type: "backend",
  init: () => undefined,
  read: (language, _namespace, done) => {
    const load = loaders[`./locales/${language}.json`];
    if (!load) {
      done(new Error(`No locale file for ${language}`), false);
      return;
    }
    load().then(
      (resources) => done(null, keepUnitsWithNumbers(resources)),
      (error: unknown) => done(error instanceof Error ? error : new Error(String(error)), false),
    );
  },
};

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

/** Settles once the active language has loaded; render after it. */
export const i18nReady = i18n
  .use(ICU)
  .use(locales)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // English only for languages the app doesn't have. A fixed fallback would
    // also download English beside the chosen language; locales.test.ts keeps
    // every locale complete.
    fallbackLng: (code) => (LANGUAGES.includes(code) ? [] : ["en-GB"]),
    supportedLngs: LANGUAGES,
    load: "currentOnly",
    detection: {
      order: ["localStorage", "navigator"],
      // Only an explicit choice is stored; otherwise the browser language
      // keeps being followed.
      caches: [],
    },
    interpolation: { escapeValue: false },
  });
