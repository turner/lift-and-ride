# Lift & Ride

A ride/lift log built on nine-day cycles, in one scrolling list, newest first. Live at
https://turner.github.io/lift-and-ride/.

Vite + Sass, no framework.

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build → dist/
npm run preview  # serve dist/ locally
npm test         # whole-app tests (Vitest + happy-dom)
```

## Layout

```
index.html              markup and the mark icons; loads /src/main.js
public/                 Home Screen icons; the PNGs are rendered from icon.svg
src/
  main.js               entry: imports styles, wires events
  js/
    dates.js            UTC ISO-date helpers
    state.js            the log, saved in localStorage
    cycles.js           which cycles are on screen; a day's place in its cycle
    render.js           renders the list of cycles
    day-view.js         the dialog that opens a day: choose, dismiss, swipe
  styles/
    main.scss           imports the partials below
    _tokens.scss        colours, type, breakpoint mixin
    _font.scss          Inter, bundled with the app
    _base.scss          reset, body, marks
    _header.scss        title
    _grid.scss          rows and day cells
    _day.scss           the day view: card or bottom sheet
    _footer.scss        legend, actions
test/
  app.js                loads the real page with a pinned date and seeded log
  setup.js              gives every test a fresh app
  *.test.js             drive the page by clicks and files; no internal imports
```

See `GLOSSARY.md` for terms and `docs/adr/` for decisions.

## Deployment

Every push to `main` is built and published to GitHub Pages by
`.github/workflows/deploy.yml`. The `base` in `vite.config.js` must match the repo name.

## Home Screen and offline

On an iPhone, open the site in Safari and choose Share → Add to Home Screen, then open
it once from the Home Screen while online. After that it opens and records marks with no
network. `vite-plugin-pwa`
(configured in `vite.config.js`) generates the manifest and the service worker at build
time, so test offline behaviour with `npm run build && npm run preview`, not `npm run dev`.

After a deploy, open the app online and leave it open for a few seconds. It still shows the
old version while it fetches the new one; the launch after that shows the new version.

## Your data

The log is stored only in the browser you use. Use **Export** to back it up, and
**Import** to restore it or move it to another device. Import replaces the whole log.

The Home Screen app keeps its own log, separate from Safari's, and removing its icon erases
that log. Export first.
