# Lift & Ride

A ride/lift log built on nine-day cycles, shown four at a time. Live at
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
index.html              markup only; loads /src/main.js
src/
  main.js               entry: imports styles, wires events
  js/
    dates.js            UTC ISO-date helpers
    state.js            the log, saved in localStorage
    block.js            which 36-day block is on screen
    render.js           grid + summary rendering
  styles/
    main.scss           imports the partials below
    _tokens.scss        colours, type, breakpoint mixin
    _base.scss          reset, body, marks
    _header.scss        title + block arrows
    _grid.scss          rows and day cells
    _footer.scss        legend, summary, actions
test/
  app.js                loads the real page with a pinned date and seeded log
  setup.js              gives every test a fresh app
  *.test.js             drive the page by clicks and files; no internal imports
```

See `GLOSSARY.md` for terms and `docs/adr/` for decisions.

## Deployment

Every push to `main` is built and published to GitHub Pages by
`.github/workflows/deploy.yml`. The `base` in `vite.config.js` must match the repo name.

## Your data

The log is stored only in the browser you use. Use **Export** to back it up, and
**Import** to restore it or move it to another device. Import replaces the whole log.
