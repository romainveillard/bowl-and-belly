<p align="center">
  <img src="docs/brand/readme-banner.png" alt="Bowl & Belly" width="640">
</p>

Bowl & Belly is a small self-hosted app for keeping track of what your pets eat and weigh. Log each feed in a couple of taps, see the day's calories against a target worked out for each pet, and keep an eye on stock, weight and, if you like, how much they drink. It installs on a phone's home screen as a web app and runs as a single container with a single SQLite file.

![Bowl & Belly on desktop and on a phone: the Insights week view with daily calorie bars against a 253 kcal target and an eight-week weight line, beside Today on a phone showing 174 of 253 kcal eaten, 149 ml of water and three feeds](docs/screenshots/hero.png)

## Features

- **Daily calories:** each pet gets a target from the AAHA guidelines (cats and dogs), or one you set yourself, and Today shows what's been eaten against it.
- **Quick logging:** pick a food, enter the grams or portions, done. Leftovers can be recorded later and go back into stock or the bin.
- **Food and stock:** foods with their calories from the label, stock that goes down as you feed, and portions such as pouches or tins.
- **Weight:** weigh-ins with a trend, and a prompt to update the target when the weight changes.
- **Water:** optional, per pet. Check the bowl when it suits you and say what's left; with the moisture in the food, that gives a daily estimate, charted against the pet's own usual, with a note when the last week runs well above it.
- **Insights:** day, week and month views of intake and weight.
- **Households:** several pets, and as many devices as you like.
- **Languages:** English, French and Italian ([translations welcome](CONTRIBUTING.md#adding-a-language)).
- **Backups:** scheduled copies in the data volume, or a download from Settings.

## Screenshots

<p align="center">
  <img src="docs/screenshots/phone-today.png" width="250" alt="Today on a phone: 174 of 253 kcal eaten with 79 kcal left, a wet and dry split, a Water today card with 149 ml from the bowl and food and a Check bowl button, three feeds with their times, grams and calories, and a Log feed button">
  <img src="docs/screenshots/phone-log-feed.png" width="250" alt="The Log a feed sheet on a phone: food search with Wet and Dry filters, recent foods with their stock left, a grams or pouches switch, the amount with its calories, the time and Save feed">
  <img src="docs/screenshots/phone-stock.png" width="250" alt="Stock on a phone: six foods with their brand and what's left, in grams, kilograms or pouches, each with a quick restock button, and Add food">
</p>

![The Insights week view on desktop: stat cards for the daily average, target, days on target, latest weight and water per kilo, daily calorie bars from Monday to Sunday against a dashed target line, and the weight over the last eight weeks](docs/screenshots/desktop-insights-week.png)

*Insights, by week: each day's calories against the target, and the weight trend.*

![The Pets screen on desktop: three pet cards with today's calories, and a dog's profile with its daily target and how it was calculated, progress towards a goal weight, recent weigh-ins with a sparkline and the target history](docs/screenshots/desktop-pets.png)

*Pets: each pet's target, explained, with its weight goal and weigh-ins.*

![A cat's profile on desktop, scrolled to its Water card: 235 ml a day on average this week and 55 ml per kilo, a note that it is drinking more than usual, at about 235 ml a day against about 170 ml before, and four weeks of daily bars over a grey band at its usual, the last six in a darker shade](docs/screenshots/desktop-water.png)

*Water: four weeks of daily totals against the pet's own usual, with a note when the last week runs well above it.*

![The History screen on desktop: one card per day with calories eaten against the target, and an expanded day showing the wet and dry split and each feed with its time, grams, leftover and calories](docs/screenshots/desktop-history.png)

*History: every day's total against its target, with the feeds behind it.*

![The Insights month view on desktop: stat cards including 13 of 30 days on target, the weight down 0.1 kg and water per kilo, one calorie bar per day of November against the target line with days over it in a darker shade, and the month's weigh-ins](docs/screenshots/desktop-insights-month.png)

*Insights, by month: a bar per day, days over target picked out, and the month's weigh-ins.*

## Running it

Images for amd64 and arm64 are published to the GitHub Container Registry. The quickest way to run one is the [`compose.yaml`](compose.yaml) in this repository:

1. Download [`compose.yaml`](https://raw.githubusercontent.com/romainveillard/bowl-and-belly/main/compose.yaml) into an empty folder.
2. Next to it, create a `.env` file with the password, at least 12 characters: `BOWL_PASSWORD=…`
3. Run `docker compose up -d` (or `podman compose up -d`) and open http://localhost:3000.

The file has the options for running behind a tunnel or Cloudflare commented in; the variables below go in its `environment:` section.

| Variable | Default | What it does |
| --- | --- | --- |
| `BOWL_PASSWORD` | unset | The password for the login page, at least 12 characters. Unset means no login at all. |
| `BOWL_SESSION_DAYS` | `7` | How many days a login lasts on a device that doesn't open the app, from 1 to 365. Using the app renews it. |
| `BOWL_HOSTS` | unset | Without a password, the app only answers requests addressed to `localhost` or an IP address, so a web page can't reach it through a domain of its own. List any other names it's reached by, separated by commas, for example `nas.home.arpa,pets.example.org`. Not needed with a password. |
| `BOWL_TRUST_PROXY` | unset | Set to `cloudflare` when the app sits behind Cloudflare, so login attempts are limited per visitor (using `CF-Connecting-IP`) rather than for everyone at once. Only set it if every request really comes through Cloudflare, since the header is easy to fake otherwise. |
| `TZ` | `UTC` | The time zone the app starts with. You can change it later in Settings. |
| `PORT` | `3000` | The port the app listens on inside the container. |
| `DATA_DIR` | `/data` | Where the database, backups and login secret are kept. The image's volume is there, so leave it unless you mount it elsewhere. |
| `BOWL_DEMO` | unset | `true` runs the public demo: see [Running a public demo](#running-a-public-demo). |

Everything the app keeps lives in `/data`: the database, backups, and the secret that signs login sessions. The container runs as the `node` user (uid 1000), so a bind-mounted folder must be writable by that user.

Tags: `latest` and `x.y.z` / `x.y` follow releases; `edge` follows the main branch, and Settings shows its version as the last release plus the commits since, such as `0.1.2-3-g4596b21`. The [changelog](CHANGELOG.md) lists what each release brings and anything to do before upgrading.

### Exposing it to the internet

> [!WARNING]
> Without `BOWL_PASSWORD`, anyone who can reach the app can read and change everything in it. Don't expose an instance without a password, or without something like Cloudflare Access in front of it.

With a password set, the app's data is only served to devices that have logged in. A login lasts 7 days without use (`BOWL_SESSION_DAYS` changes that) and is renewed whenever the app is used, so a phone that opens it regularly stays signed in while a forgotten device is signed out. Changing the password signs every device out. Wrong passwords are slowed down and limited to ten a minute.

When a tunnel or reverse proxy on the same machine is the way in, publish the port on the loopback interface only (`"127.0.0.1:3000:3000"`), or leave out `ports:` when the tunnel runs on the same compose network. Otherwise the app is also reachable directly, past whatever the proxy checks. Without a password, also list the public hostname in `BOWL_HOSTS`.

If you put Cloudflare Access (or another login proxy) in front of the app, give it a long session duration too. When that outer session runs out, the app can't renew it itself: it shows a "Your session has expired" page asking you to reopen or reload it.

## Backups

Scheduled backups are off by default. Turn them on in Settings, choose daily or weekly and how many copies to keep. Each backup is a consistent copy of the database, written to `/data/backups/` with its time in its name, for example `bowl-and-belly-20261123T033000Z.db`. Only files named like that are deleted when older copies are pruned.

These copies live in the same volume as the database, so copy them somewhere else too, for example with a nightly `rsync` or `rclone` from another machine.

**Download backup** in Settings gives you a fresh copy at any time, whether scheduled backups are on or not.

### Restoring a backup

There's no restore button: you replace the database file while the app is stopped.

1. Stop the app: `docker compose stop bowl-and-belly`
2. If the backup is on your computer rather than in the volume, copy it in: `docker compose cp ./bowl-and-belly-2026-11-23.db bowl-and-belly:/data/restore.db`
3. Copy the current database aside first, so you can go back to it, then put the backup in its place, remove the old database's journal files and give the files back to the app's user. Set `backup` to `/data/restore.db` for a copied-in file, or to a scheduled backup such as `/data/backups/bowl-and-belly-20261123T033000Z.db`:

   ```sh
   docker compose run --rm --no-deps --user root --entrypoint sh bowl-and-belly -c '
     backup=/data/restore.db
     mkdir -p /data/before-restore &&
     cp /data/bowl-and-belly.db* /data/before-restore/ &&
     cp "$backup" /data/bowl-and-belly.db &&
     rm -f /data/bowl-and-belly.db-wal /data/bowl-and-belly.db-shm &&
     chown -R node:node /data'
   ```

4. Start it again: `docker compose start bowl-and-belly`

Logins are kept, since the session secret isn't part of the database. A backup from an older version is upgraded automatically when the app starts.

## Running a public demo

`BOWL_DEMO=true` turns an instance into a demo: three pets with three months of history, one of them with water tracking on, replaced with fresh data at start-up and every night at 03:00 (London time), a banner on every screen, and no photo uploads or backups. Visitors can add a handful of pets, foods and feeds between resets. Run it as its own container with its own volume, never on the one holding your real data, and without `BOWL_PASSWORD`. Set `BOWL_HOSTS` to the demo's public hostname.

The demo collects anonymous, cookieless usage analytics: Cloudflare Web Analytics, and counts of which features are used. It stores nothing on your device and keeps no IP addresses. Each API request writes one line to the container's output with the route, the status and a visitor key that changes every day and can't be traced back to an address. Instances that aren't the demo collect nothing.

To try the same data locally, run `npm run demo` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for setting up, running and testing the app, and [docs/design.md](docs/design.md) for how it's meant to work.

## Support

If Bowl & Belly is useful to you, you can buy me a coffee on Ko-fi.

[![Support me on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20me-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/romainveillard)

## Licence

[MIT](LICENSE)
