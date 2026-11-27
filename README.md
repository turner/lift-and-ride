# Lift & Ride

A 36-day (4 × 9) ride/lift tracker. Vite + Sass, no framework.

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build → dist/
npm run preview  # serve dist/ locally
```

## Layout

```
index.html              markup only; loads /src/main.js
src/
  main.js               entry: imports styles, wires events
  js/
    dates.js            UTC ISO-date helpers
    state.js            state, localStorage + Claude artifact storage
    render.js           grid + summary rendering
  styles/
    main.scss           imports the partials below
    _tokens.scss        colours, type, breakpoint mixin
    _base.scss          reset, body, marks
    _header.scss        title + start-date control
    _grid.scss          rows and day cells
    _footer.scss        legend, summary, jump link
```

`lift-and-ride.html` is the original single-file version, kept for reference.
