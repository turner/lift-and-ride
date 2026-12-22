// Renders the list of cycles, each a heading and a row of days, from the log.
import { TODAY, add, range, short, toD } from './dates.js';
import { markOn } from './state.js';
import { CYCLE, cycleStarts } from './cycles.js';

const grid = document.getElementById('grid');

// Each mark's icon, defined in index.html.
const ICONS = { r: 'wheel', l: 'arm' };
const icon = (v) => (v ? `<svg class="icon" aria-hidden="true"><use href="#${ICONS[v]}"/></svg>` : '');
const label = (v) => ({ '': 'rest', r: 'ride', l: 'lift' })[v];

export function render() {
  let html = '';

  cycleStarts().forEach((start) => {
    let r = 0, l = 0, cells = '';

    for (let i = 0; i < CYCLE; i++) {
      const day = add(start, i), future = day > TODAY;
      const v = future ? '' : markOn(day); // a mark is never a plan
      if (v === 'r') r++;
      if (v === 'l') l++;
      const state = future ? 'not yet' : label(v);
      const cls = ['d', v, day < TODAY ? 'past' : '', day === TODAY ? 'today' : ''].join(' ');
      cells +=
        `<button class="${cls}" data-day="${day}" aria-label="${short(day)}, ${state}"${future ? ' disabled' : ''}>` +
        `<span class="date">${toD(day).getUTCDate()}</span>${icon(v)}</button>`;
    }

    html += `<div class="cycle"><h2>${range(start, add(start, CYCLE - 1))}</h2>` +
      `<div class="tot" role="img" aria-label="${r} rides, ${l} lifts">` +
      `<span class="r">${icon('r')}${r}</span><span class="l">${icon('l')}${l}</span></div>${cells}</div>`;
  });

  grid.innerHTML = html;
}
