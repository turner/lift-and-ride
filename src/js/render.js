// Renders the 4 × 9 grid and the footer summary from the log.
import { MON, TODAY, add, toD, short } from './dates.js';
import { markOn } from './state.js';
import { blockStart, CYCLE, CYCLES, SPAN } from './block.js';

const grid = document.getElementById('grid');
const sum = document.getElementById('sum');

const marks = (v) => (v.includes('r') ? '<i class="r"></i>' : '') + (v.includes('l') ? '<i class="l"></i>' : '');
const label = (v) => ({ '': 'rest', r: 'ride', l: 'lift', rl: 'ride and lift' })[v];

export function render() {
  let html = '', R = 0, L = 0;

  for (let c = 0; c < CYCLES; c++) {
    const s0 = add(blockStart, c * CYCLE);
    let r = 0, l = 0, cells = '';

    for (let i = 0; i < CYCLE; i++) {
      const day = add(s0, i), v = markOn(day), d = toD(day);
      if (v.includes('r')) r++;
      if (v.includes('l')) l++;
      const showM = (c === 0 && i === 0) || d.getUTCDate() === 1;
      const cls = ['d', day < TODAY ? 'past' : '', day === TODAY ? 'today' : ''].join(' ');
      cells +=
        `<button class="${cls}" data-day="${day}" aria-label="${short(day)}, ${label(v)}">` +
        (showM ? `<span class="m">${MON[d.getUTCMonth()]}</span>` : '') +
        `<span class="n">${d.getUTCDate()}</span><span class="k">${marks(v)}</span></button>`;
    }

    R += r; L += l;
    html += `<div class="row">${cells}<div class="tot" aria-label="${r} rides, ${l} lifts">` +
      `<span class="${r ? 'cr' : ''}">${r}</span> · <span class="${l ? 'cl' : ''}">${l}</span></div></div>`;
  }

  grid.innerHTML = html;
  const end = add(blockStart, SPAN - 1);
  sum.innerHTML = `${short(blockStart)} – ${short(end)}, ${toD(end).getUTCFullYear()} · ` +
    `<span class="${R ? 'cr' : ''}">${R} rides</span> · <span class="${L ? 'cl' : ''}">${L} lifts</span>`;
}
