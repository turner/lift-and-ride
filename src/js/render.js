// Renders the list of cycles, one row each, from the log.
import { MON, TODAY, add, toD, short } from './dates.js';
import { markOn } from './state.js';
import { CYCLE, cycleStarts } from './cycles.js';

const grid = document.getElementById('grid');

// Each mark's icon, defined in index.html.
const ICONS = { r: 'wheel', l: 'arm' };
const icon = (v) => (v ? `<svg class="icon" aria-hidden="true"><use href="#${ICONS[v]}"/></svg>` : '');
const label = (v) => ({ '': 'rest', r: 'ride', l: 'lift' })[v];

export function render() {
  let html = '';

  cycleStarts().forEach((start, c) => {
    let r = 0, l = 0, cells = '';

    for (let i = 0; i < CYCLE; i++) {
      const day = add(start, i), future = day > TODAY, d = toD(day);
      const v = future ? '' : markOn(day); // a mark is never a plan
      if (v === 'r') r++;
      if (v === 'l') l++;
      const state = future ? 'not yet' : label(v);
      const showM = (c === 0 && i === 0) || d.getUTCDate() === 1;
      const cls = ['d', v, day < TODAY ? 'past' : '', day === TODAY ? 'today' : ''].join(' ');
      cells +=
        `<button class="${cls}" data-day="${day}" aria-label="${short(day)}, ${state}"${future ? ' disabled' : ''}>` +
        `<span class="date">` +
        (showM ? `<span class="m">${MON[d.getUTCMonth()]}</span>` : '') +
        `<span class="n">${d.getUTCDate()}</span></span>${icon(v)}</button>`;
    }

    html += `<div class="row">${cells}<div class="tot" aria-label="${r} rides, ${l} lifts">` +
      `<span class="r">${icon('r')}${r}</span><span class="l">${icon('l')}${l}</span></div></div>`;
  });

  grid.innerHTML = html;
}
