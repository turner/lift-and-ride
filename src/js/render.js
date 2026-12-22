// Renders the list of cycles, newest first, each a heading and a row of days, from the log.
import { TODAY, add, range, short, toD } from './dates.js';
import { markOn } from './state.js';
import { CYCLE, cycleStart, firstMarkedCycle } from './cycles.js';

const grid = document.getElementById('grid');

// Each mark's icon, defined in index.html.
const ICONS = { r: 'wheel', l: 'arm' };
const icon = (v) => (v ? `<svg class="icon" aria-hidden="true"><use href="#${ICONS[v]}"/></svg>` : '');
const label = (v) => ({ '': 'rest', r: 'ride', l: 'lift' })[v];

const BATCH = 40; // cycles to add at a time: about a year

// The cycle that many before the current one. Totals start at the cycle `counted`.
function cycleHtml(ago, counted) {
  const start = cycleStart(ago);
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

  const totals = counted && start >= counted
    ? `<div class="tot" role="img" aria-label="${r} rides, ${l} lifts">` +
      `<span class="r">${icon('r')}${r}</span><span class="l">${icon('l')}${l}</span></div>`
    : '';
  return `<h2 tabindex="-1">${range(start, add(start, CYCLE - 1))}</h2>${totals}${cells}`;
}

// Adds earlier cycles to the end of the list, leaving those already in it alone.
export function addCycles() {
  const counted = firstMarkedCycle();
  const added = document.createDocumentFragment();
  for (let i = 0; i < BATCH; i++) {
    const cycle = document.createElement('div');
    cycle.className = 'cycle';
    cycle.innerHTML = cycleHtml(grid.children.length + i, counted);
    added.append(cycle);
  }
  grid.append(added);
}

// Redraws the cycles in the list after the log changes. Their elements stay, so
// the list keeps its length and its place.
export function render() {
  const counted = firstMarkedCycle();
  [...grid.children].forEach((cycle, ago) => {
    cycle.innerHTML = cycleHtml(ago, counted);
  });
}
