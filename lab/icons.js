// A lab for trying icon sizes on a phone, using the app's own icons. Nothing is
// saved, and the app never imports this. First used for #24, which chose "Large":
// how large can the wheel and the arm each be in a phone's tile before
// neighbours look as if they touch, and how large inside today's outline?
// Sizes are a percentage of the tile's width, measured to the drawing's own edges.
import page from '../index.html?raw';
import { TODAY, add, range } from '../src/js/dates.js';
import { CYCLE, cycleStart, dayOfCycle } from '../src/js/cycles.js';

const $ = (id) => document.getElementById(id);
$('symbols').innerHTML = page.match(/<svg width="0"[\s\S]*?<\/symbol>\s*<\/svg>/)[0];

const icon = (v) => `<svg><use href="#${{ r: 'wheel', l: 'arm' }[v]}"/></svg>`;

// The current cycle, then the hard cases (all wheels, all arms, alternating), then ordinary ones.
const ROWS = ['lrl-r-lr-', 'rrrrrrrrr', 'lllllllll', 'rlrlrlrlr', 'r-l-r--l-', '-rl-rl-r-', 'l-r--l-rl', '---------', 'r-lr-l-r-'];
const today = dayOfCycle(TODAY) - 1;
const marks = ROWS.map((row, c) => [...row].map((m, i) => (m === '-' || (c === 0 && i > today) ? '' : m)));
marks[0][today] = 'r';

function render() {
  $('cycles').innerHTML = marks.map((row, c) => {
    const start = cycleStart(c);
    return `<div class="cycle"><h2>${range(start, add(start, CYCLE - 1))}</h2>` + row.map((v, i) =>
      `<button class="d ${v} ${c === 0 && i === today ? 'today' : ''}" data-at="${c},${i}" ` +
      `${c === 0 && i > today ? 'disabled' : ''}>${v ? icon(v) : ''}</button>`).join('') + '</div>';
  }).join('');
}
// Tap a day to change it: rest, ride, lift.
$('cycles').addEventListener('click', (e) => {
  const at = e.target.closest('.d')?.dataset.at;
  if (!at) return;
  const [c, i] = at.split(',');
  marks[c][i] = { '': 'r', r: 'l', l: '' }[marks[c][i]];
  render();
});

const PRESETS = {
  Snug: { wheel: 92, arm: 90, today: 72 },
  Large: { wheel: 100, arm: 94, today: 76 },
  Full: { wheel: 100, arm: 100, today: 80 },
  Over: { wheel: 106, arm: 104, today: 84 },
};
const s = { ...PRESETS.Large };
const q = new URLSearchParams(location.search);
for (const key of Object.keys(s)) if (+q.get(key) > 0) s[key] = +q.get(key);

$('presets').innerHTML = Object.keys(PRESETS).map((p) => `<button data-preset="${p}">${p}</button>`).join('');
$('steppers').innerHTML = Object.keys(s).map((key) =>
  `<div><span>${key}</span><button data-step="${key}" data-by="-2" aria-label="Smaller ${key}">−</button>` +
  `<output id="out-${key}"></output><button data-step="${key}" data-by="2" aria-label="Larger ${key}">+</button></div>`).join('');

function apply() {
  for (const key of Object.keys(s)) {
    document.documentElement.style.setProperty(`--${key}`, s[key] / 100);
    $(`out-${key}`).textContent = `${s[key]}%`;
  }
  document.querySelector('#controls summary').textContent =
    `Lab · wheel ${s.wheel} · arm ${s.arm} · today ${s.today} · screen ${innerWidth}`;
  for (const b of document.querySelectorAll('[data-preset]')) {
    b.setAttribute('aria-pressed', Object.entries(PRESETS[b.dataset.preset]).every(([k, v]) => s[k] === v));
  }
  history.replaceState(null, '', `?${new URLSearchParams(s)}`);
}
$('controls').addEventListener('click', (e) => {
  const { preset, step, by } = e.target.dataset;
  if (preset) Object.assign(s, PRESETS[preset]);
  else if (step) s[step] = Math.min(120, Math.max(40, s[step] + +by));
  else return;
  apply();
});
addEventListener('resize', apply);

render();
apply();
