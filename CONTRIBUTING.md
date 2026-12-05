# Contributing to Bowl & Belly

Thanks for helping out. Bowl & Belly is a small, self-hosted app, so the aim is to keep it simple to run and simple to work on.

## Before you start

- **Bug fixes and small improvements:** open a PR directly.
- **New features or behaviour changes:** open an issue first so we can agree on the approach. Scope, the data model and UX decisions live in [`docs/design.md`](docs/design.md); if your change alters one of those decisions, update the doc in the same PR.
- **Security vulnerabilities:** report them privately, never in an issue. See [`SECURITY.md`](SECURITY.md).

## Getting set up

You need Node 24 (see `.nvmrc`).

- Install: `npm install`
- Run locally: `npm run dev`, then open http://localhost:5173. The API runs on port 3000 and stores its SQLite file in `data/`, or in the folder `DATA_DIR` names.
- Try it with data: `npm run demo` writes three pets and three months of history into `data-demo/` (replacing what was there), then starts the same dev servers on it.
- Demo usage: `docker logs <container> | node scripts/usage-report.mjs` prints, for each day, the public demo's unique visitors, its busiest API routes, and how many visitors went from Today to logging a feed to opening Insights. Today counts from its feeds request, which History shares.
- Test: `npm test`
- Lint and typecheck: `npm run lint`, `npm run format:check` and `npm run typecheck`. `npm run format` fixes formatting.
- Production build: `npm run build`, then `npm start`
- Container image: `docker build -t bowl-and-belly .`, or with Podman `podman build --format docker -t bowl-and-belly .`. Podman's default OCI format drops the image's `HEALTHCHECK`, so the container would never report its health.
- UI review: `npm run dev` shows the [Agentation](https://github.com/benjitaylor/agentation) toolbar. Click elements to annotate them, then Copy to get notes with the React component names for each, ready to paste to a coding agent. It is a dev dependency under the PolyForm Shield licence, not MIT: it only loads in development, and production builds and the container image never include it.

## Making changes

- **One PR per feature.** Keep unrelated changes out of it. We may ask to split a PR when it really needs it, but that's the exception.
- **Commits:** small and logical, each one building on its own. Database migrations go in their own commit, generated with Drizzle Kit and never edited by hand.
- **Language:** British English in code comments, docs, commit messages and UI text (colour, behaviour, organisation). Code identifiers and third-party names keep their original spelling.
- **Translations:** every user-facing string goes through i18next. Add the English (`en-GB`) string, and the same key to every other locale file: translated if you can, otherwise in English, saying so in the PR so it can be translated later.
- **Comments:** explain why, not what. If the code reads clearly, it needs no comment.

## Adding a language

The app's strings live in `src/client/i18n/locales/`, one JSON file per language: `en-GB.json` is the reference, `fr.json` the French and `it.json` the Italian. To add a language, say German:

1. Copy `en-GB.json` to a file named with the language's code, here `de.json`.
2. Translate it.

That's all: the app finds the file, Settings offers it under its own name ("Deutsch"), and `npm test` checks it against the English. Once it's in, the maintainer also adds it to `LANGUAGES` in `src/client/stock/foods.ts`, so portion names such as "pouch" are recognised when typed in German.

A translation doesn't need to be complete to be useful: leave any string you haven't translated in English, and someone can finish it later. The file does need every key, since a language the app supports has no fallback and a missing key would show as its raw name.

Strings use ICU message format. Keep each `{argument}` as it is (the test checks they match the English) and translate the words around it; plurals can use whichever categories your language needs, such as `one`, `few`, `many` and `other`.

Type ordinary spaces between a number and its unit, as in `{kcal, number} kcal`: the app turns that space into a no-break one, so a unit never wraps onto a line alone.

## Tests

Test code that has real logic in it: calorie targets, daily totals, stock adjustments, day boundaries, branching rules. Don't add tests for simple things like plain CRUD routes, field mapping or static markup. A good test pins something the type checker can't catch.

## Pull requests

Fill in the PR template. Keep the description short and written for a human reviewer. Screenshots help for any UI change, ideally on a phone-width screen too.

Pull requests are merged with a merge commit, so the commits in your
branch are kept as they are. Keep them small and logical, each building on
its own, and write messages that explain why the change was made.

## Licence

By contributing, you agree that your contributions are licensed under the project's [MIT licence](LICENSE).
