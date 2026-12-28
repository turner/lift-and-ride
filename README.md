# Lift & Ride

A ride/lift log built on nine-day cycles, in one list, newest first, that
scrolls back without end. Live at
https://liftandride.com/.

Vite + Sass, no framework.

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build → dist/
npm run preview  # serve dist/ locally
npm test         # whole-app tests (Vitest + happy-dom)
npm run lab      # the lab's pages, also served to phones on the same network
npm run backfill -- <report.pdf>  # add past rides and lifts to the shared log
```

## Layout

```
index.html              markup and the mark icons; loads /src/main.js
public/                 Home Screen icons; the PNGs are rendered from icon.svg
src/
  main.js               entry: imports styles, wires events
  js/
    dates.js            UTC ISO-date helpers
    state.js            this device's log, saved in localStorage; merges two logs
    github.js           reads and writes the shared log through GitHub's API
    sync.js             keeps this device's log and the shared log in step
    cycles.js           where cycles start; a day's place in its cycle
    render.js           renders the list of cycles, and adds earlier ones to it
    scroll.js           adds cycles near the end of the list; back to today
    day-view.js         the dialog that opens a day: choose, dismiss, swipe
    menu.js             the menu: connect, export, last sync
    connect.js          the dialog for pasting a key
  styles/
    main.scss           imports the partials below
    _tokens.scss        colours, type, shared sizes and mixins
    _font.scss          Inter, bundled with the app
    _base.scss          reset, page, marks
    _header.scss        title strip, message, menu and Today buttons
    _grid.scss          cycle headings, day cells and their labels
    _day.scss           the day view: card or bottom sheet
    _menu.scss          the menu's panel
    _connect.scss       the connect view
test/
  app.js                loads the real page with a pinned date and seeded log
  github.js             stands in for GitHub's API
  backfill.js           runs the backfill, with Strava, the terminal and the report made up
  setup.js              gives every test a fresh app
  *.test.js             drive the page by clicks and scrolls, or run the backfill; no internal imports
backfill/               the backfill program, run by hand; not part of the app or its build
  main.js               entry: the real terminal, browser and PDF reader
  run.js                compares the records with the shared log, asks, and writes
  check-ins.js          reads the days in the gym's check-in report
  strava.js             reads the days with rides from Strava's API
  stop.js               the error that ends the program with a message
lab/                    pages for trying things out; not part of the app or its build
  icons.*               icon sizes on a phone
  labels.*              day labels on a desktop
  log.*                 reading and writing a private GitHub repo from a phone
```

With `npm run lab` running, a lab page is at `http://localhost:4180/lab/<name>.html`.

See `GLOSSARY.md` for terms and `docs/adr/` for decisions.

## Deployment

Every push to `main` is built and published to GitHub Pages by
`.github/workflows/deploy.yml`. The custom domain, `liftandride.com`, is set in the repo's
Pages settings, and its DNS is at Pair Domains. The `base` in `vite.config.js` is `/` because
the site is at the root of that domain; without the domain it would have to be the repo name.

## Home Screen and offline

On an iPhone, open the site in Safari and choose Share → Add to Home Screen, then open
it once from the Home Screen while online. After that it opens and records marks with no
network. `vite-plugin-pwa`
(configured in `vite.config.js`) generates the manifest and the service worker at build
time, so test offline behaviour with `npm run build && npm run preview`, not `npm run dev`.

After a deploy, open the app online and leave it open for a few seconds. It still shows the
old version while it fetches the new one; the launch after that shows the new version.

## The shared log

The phone and the desktop show the same log. It is kept as `log.json` in a private GitHub
repo, `turner/lift-and-ride-log`, which the app reads and writes through GitHub's API. See
`docs/adr/0002-log-is-shared-through-a-private-github-repo.md`.

To connect a device:

1. On GitHub, create a fine-grained personal access token that covers only that repo, with
   **Contents: read and write**. This is the key. Never commit it or put it in an issue.
2. In the app, open the menu, choose **Connect…** and paste the key.

Connect the device with the main log first: its log becomes the shared log. On every later
device, the shared log replaces the device's own, after a confirmation. Safari and the Home
Screen app store things separately, so each needs the key.

Each device keeps a working copy, and marks are saved there first. With no network they wait,
and are sent when the network returns or the app is next opened. The app checks for changes
when it opens, when you return to it, and when the network comes back; the menu shows when it
last synced. If two devices change the same day, the latest change wins, by the devices'
clocks.

A key lasts a year at most. When it expires, the app says so. Create another and choose
**New key…** in the menu; marks waiting to be sent are kept.

### The file

```json
{
  "version": 1,
  "log": { "2026-12-01": "r", "2026-12-03": "l" },
  "changed": { "2026-12-03": "2026-12-03T18:20:00.000Z", "2026-12-04": "2026-12-05T07:10:00.000Z" }
}
```

`log` holds the marks: `r` is a ride and `l` a lift. `changed` holds when each day last
changed. A day in `changed` but not in `log` was cleared. A mark from before changes were
recorded, or from the backfill, has no time, and loses to any change that has one. Times must be in exactly this
form, in UTC with milliseconds, or the app refuses the file.

## Backfill

`npm run backfill` adds marks for past days, from 1 September 2026 to today: rides from Strava,
and lifts from the gym's check-in report. It fills only days with no mark that were never
recorded as cleared, and shows what it would add before asking whether to write. Running it
again is safe.

1. Install the PDF reader once: `brew install poppler`.
2. Create an API application once at https://www.strava.com/settings/api. That page shows its
   client ID and client secret.
3. Download a fresh check-in report as a PDF. A lift since the report was made is unknown, so
   a ride on the same day would be added as a ride. Keep the PDF out of the repo, which is public.
4. Run `npm run backfill -- path/to/report.pdf`. It asks for the client ID, the client secret
   and the key to the shared log, and saves none of them. Then your browser opens a Strava page:
   allow it to see all your activities, including private ones.

Check the list before answering `y`: days cleared before the shared log existed were not
recorded as cleared, so they are offered again. If one is listed, answer `n`, then in the app
set that day to a mark and back to rest, which records it as cleared.

## Backups

The log repo's history holds every earlier version. **Export** in the menu also downloads the
marks as a file. A device that isn't connected keeps its log only in that browser, and
removing the Home Screen icon erases it, so export or connect first.
