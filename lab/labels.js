// A lab for trying the desktop's day labels, using the app's own icons. Nothing is
// saved, and the app never imports this. Made for #34: how large is a day's label, how
// far from the corner, does the icon make room for it, and when does it lose its weekday?
import page from '../index.html?raw';
import { add, full, range, toD } from '../src/js/dates.js';
import { CYCLE, cycleStart } from '../src/js/cycles.js';

const $ = (id) => document.getElementById(id);

// The app's icons, with the arm's viewBox changed to the square around its smallest
// enclosing circle, so that it fits the same circle as the wheel's rim.
const ARM_VIEWBOX = '-3.26 -0.09 40.19 40.19';
$('symbols').innerHTML = page.match(/<svg width="0"[\s\S]*?<\/symbol>\s*<\/svg>/)[0];
$('symbols').querySelector('#arm').setAttribute('viewBox', ARM_VIEWBOX);

const icon = (v) => `<svg class="icon" aria-hidden="true"><use href="#${{ r: 'wheel', l: 'arm' }[v]}"/>` +
  '<circle class="outline" cx="50%" cy="50%" r="50%"/></svg>';

// The current cycle, then the hard cases (all wheels, all arms, alternating, all rests), then ordinary ones.
const ROWS = ['lr-lr----', 'rrrrrrrrr', 'lllllllll', 'rlrlrlrlr', '---------', 'r-l-r--l-', '-rl-rl-r-', 'l-r--l-rl'];
const todayAt = 4; // always the middle of the current cycle, so there are days after it
const marks = ROWS.map((row) => [...row].map((m) => (m === '-' ? '' : m)));

function render() {
  $('cycles').innerHTML = marks.map((row, c) => {
    const start = cycleStart(c);
    return `<div class="cycle"><h2>${range(start, add(start, CYCLE - 1))}</h2>` + row.map((v, i) => {
      const day = add(start, i);
      return `<button class="d ${v} ${c === 0 && i === todayAt ? 'today' : ''}" data-at="${c},${i}" ` +
        `${c === 0 && i > todayAt ? 'disabled' : ''}>${v ? icon(v) : ''}` +
        `<span class="label"><span class="weekday">${full(day).slice(0, 3)} </span>${toD(day).getUTCDate()}</span></button>`;
    }).join('') + '</div>';
  }).join('');
}
// Click a day to change it: rest, ride, lift.
$('cycles').addEventListener('click', (e) => {
  const at = e.target.closest('.d')?.dataset.at;
  if (!at) return;
  const [c, i] = at.split(',');
  marks[c][i] = { '': 'r', r: 'l', l: '' }[marks[c][i]];
  render();
});

// The icon's offset is a share of the square's width, as its size is in the app.
const CONTROLS = {
  size: { name: 'Label size', unit: 'px', start: 11, min: 8, max: 18, step: 0.5 },
  corner: { name: 'Label from corner', unit: 'px', start: 8, min: 2, max: 20, step: 0.5 },
  right: { name: 'Icon right', unit: '%', start: 0, min: -15, max: 15, step: 0.5 },
  down: { name: 'Icon down', unit: '%', start: 0, min: -15, max: 15, step: 0.5 },
  switch: { name: 'Number only below', unit: 'px', start: 100, min: 60, max: 130, step: 1 },
};
const q = new URLSearchParams(location.search);
$('sliders').innerHTML = Object.entries(CONTROLS).map(([key, { name, start, min, max, step }]) =>
  `<label>${name} <output id="out-${key}"></output>` +
  `<input type="range" id="${key}" min="${min}" max="${max}" step="${step}" value="${start}"></label>`).join('');
for (const key of Object.keys(CONTROLS)) if (q.has(key)) $(key).value = q.get(key);

function apply() {
  const root = document.documentElement;
  const values = {};
  for (const [key, { unit }] of Object.entries(CONTROLS)) {
    values[key] = $(key).value;
    root.style.setProperty(`--${key}`, values[key] + unit);
    $(`out-${key}`).textContent = values[key] + unit;
  }
  root.dataset.theme = $('theme').value;
  root.classList.toggle('outlined', $('outline').checked);

  const square = document.querySelector('.d').getBoundingClientRect().width;
  root.classList.toggle('number-only', square < values.switch);
  $('readout').textContent = `Square ${square.toFixed(1)}px · window ${innerWidth}px` +
    (innerWidth <= 700 ? // $bp-mobile in _tokens.scss
      ' · too narrow: the app shows its phone layout here' : '');
  history.replaceState(null, '', `?${new URLSearchParams(values)}`); // so a reload keeps them
}
$('controls').addEventListener('input', apply);
$('controls').addEventListener('reset', () => setTimeout(apply)); // once the inputs have been reset
$('controls').addEventListener('submit', (e) => e.preventDefault());
addEventListener('resize', apply);

render();
apply();
