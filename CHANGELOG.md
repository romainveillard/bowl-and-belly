# Changelog

Notable changes to Bowl & Belly, newest first.

## 0.2.0 - 2026-12-06

### Before you upgrade

This release adds a database migration. Take a **Download backup** from Settings before upgrading, as before any upgrade that changes the database. The migration only adds to it, so the previous version still runs on the upgraded database if you need to go back: it ignores the water data and leaves it in place.

### Added

- **Water tracking**, per pet and off by default. It is for spotting a change against your pet's own usual, not for hitting a number: there are no targets and no "healthy range", and it works for any species.
  - Switch it on under **Track water** on the pet form, with an evaporation allowance for the bowl.
  - **Check bowl** on Today records what is left and whether you topped it up. What was drunk between two checks is spread over the days in between, and shown as estimated. If the bowl was refilled or emptied without a check, **Start from a fresh fill** leaves those days out instead of guessing.
  - Foods take a **moisture** percentage, so wet food counts towards the day's water. A food without one uses its food type's typical value (80% for wet, 10% for dry, or your own for a custom type), shown as estimated.
  - The pet's profile charts the last four weeks against the pet's usual, and says when the last week runs at least 25% above it.
  - Insights adds a Water card to the week and month views.
- **Italian**, alongside English and French.
- The app's own time controls wherever a time is picked: a feed's time when editing it, and the day start and backup time in Settings. No browser date or time input is left.

### Changed

- An instance now asks search engines not to index it, with an `X-Robots-Tag: noindex` header on every response and a `robots.txt` that disallows everything.

### Fixed

- Logging a feed: the food list scrolls on its own, so the amount and time stay in view under it.
- On a phone, a picker opened from a form (a date or a time) takes the form's place instead of stacking on top of it, and the form comes back as it was.
