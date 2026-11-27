// Renders the 4 × 9 grid and the footer summary from state.
import { MON, TODAY, add, toD, short } from './dates.js';
import { state, SPAN } from './state.js';

const grid = document.getElementById('grid');
const start = document.getElementById('start');
const sum = document.getElementById('sum');

const marks = (v) => (v.includes('r') ? '<i class="r"></i>' : '') + (v.includes('l') ? '<i class="l"></i>' : '');
const label = (v) => ({ '': 'rest', r: 'ride', l: 'lift', rl: 'ride and lift' })[v];

export function render() {
  start.value = state.start;
  let html = '', R = 0, L = 0;

  for (let c = 0; c < 4; c++) {
    const s0 = add(state.start, c * 9);
    let r = 0, l = 0, cells = '';

    for (let i = 0; i < 9; i++) {
      const day = add(s0, i), v = state.log[day] || '', d = toD(day);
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
  const end = add(state.start, SPAN - 1);
  sum.innerHTML = `${short(state.start)} – ${short(end)}, ${toD(end).getUTCFullYear()} · ` +
    `<span class="${R ? 'cr' : ''}">${R} rides</span> · <span class="${L ? 'cl' : ''}">${L} lifts</span>`;
}
