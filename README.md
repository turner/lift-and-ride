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
npm run lab      # icon-size lab, served to phones on the same network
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
    cycles.js           where cycles start; a day's place in its cycle
    last-export.js      the day of the last export, saved apart from the log
    render.js           renders the list of cycles, and adds earlier ones to it
    scroll.js           adds cycles near the end of the list; back to today
    day-view.js         the dialog that opens a day: choose, dismiss, swipe
    menu.js             the menu: export, import, last export
  styles/
    main.scss           imports the partials below
    _tokens.scss        colours, type, shared sizes and mixins
    _font.scss          Inter, bundled with the app
    _base.scss          reset, page, marks
    _header.scss        title strip, message, menu and Today buttons
    _grid.scss          cycle headings and day cells
    _day.scss           the day view: card or bottom sheet
    _menu.scss          the menu's panel
test/
  app.js                loads the real page with a pinned date and seeded log
  setup.js              gives every test a fresh app
  *.test.js             drive the page by clicks, scrolls and files; no internal imports
lab/                    a page for trying icon sizes on a phone; not part of the app or its build
```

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

## Your data

The log is stored only in the browser you use. In the menu, use **Export** to back it up, and
**Import** to restore it or move it to another device. Import replaces the whole log. The
menu also shows when you last exported from this browser.

The Home Screen app keeps its own log, separate from Safari's, and removing its icon erases
that log. Export first.
