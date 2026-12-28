// Renders the list of cycles, newest first, each a heading and a row of days, from the log.
import { TODAY, add, dayOfMonth, full, range, weekday } from './dates.js';
import { markOn } from './state.js';
import { CYCLE, cycleStart } from './cycles.js';

const grid = document.getElementById('grid');

// Each mark's icon, defined in index.html.
const ICONS = { r: 'wheel', l: 'arm' };
const icon = (v) => (v ? `<svg class="icon" aria-hidden="true"><use href="#${ICONS[v]}"/></svg>` : '');
const announced = (v) => ({ '': 'rest', r: 'ride', l: 'lift' })[v];
// "Sat 19", or only "19" where days are small. Not shown on a phone. Screen
// readers get the day's aria-label instead.
const label = (day) =>
  `<span class="label" aria-hidden="true"><span class="weekday">${weekday(day)} </span>${dayOfMonth(day)}</span>`;

const BATCH = 40; // cycles to add at a time: about a year

// The cycle that many before the current one.
function cycleHtml(ago) {
  const start = cycleStart(ago);
  let cells = '';

  for (let i = 0; i < CYCLE; i++) {
    const day = add(start, i), future = day > TODAY;
    const v = future ? '' : markOn(day); // a mark is never a plan
    const state = future ? 'not yet' : announced(v);
    const cls = ['d', v, day === TODAY ? 'today' : ''].filter(Boolean).join(' ');
    cells +=
      `<button class="${cls}" data-day="${day}" aria-label="${full(day)}, ${state}"${future ? ' disabled' : ''}>` +
      `${icon(v)}${label(day)}</button>`;
  }

  // The Today button moves focus to the current cycle's heading
  return `<h2${ago ? '' : ' tabindex="-1"'}>${range(start, add(start, CYCLE - 1))}</h2>${cells}`;
}

// Adds earlier cycles to the end of the list, leaving those already in it alone.
export function addCycles() {
  const added = document.createDocumentFragment();
  for (let i = 0; i < BATCH; i++) {
    const cycle = document.createElement('div');
    cycle.className = 'cycle';
    cycle.innerHTML = cycleHtml(grid.children.length + i);
    added.append(cycle);
  }
  grid.append(added);
}

// Redraws the cycles in the list after the log changes. Their elements stay, so
// the list keeps its length and its place.
export function render() {
  [...grid.children].forEach((cycle, ago) => {
    cycle.innerHTML = cycleHtml(ago);
  });
}
