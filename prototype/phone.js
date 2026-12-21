// PROTOTYPE for issue #3. Throwaway: nothing is saved, and the app never imports this.
// Question: what square size, gap and page margin suit nine days across a portrait
// phone, and how does the day view feel sliding up from the bottom?
import { TODAY, add, short, toD } from '../src/js/dates.js';

const CYCLE = 9;
const CYCLES = 8;
const ANCHOR = '2026-12-01';
const $ = (id) => document.getElementById(id);

// --- Sample log, in memory only -------------------------------------------
const cycleStart = add(ANCHOR, Math.floor((toD(TODAY) - toD(ANCHOR)) / 864e5 / CYCLE) * CYCLE);
const log = {};
['rl-r-l-r-', 'l-r-lr-l-', 'r-l--r-lr', '-rl-r--l-'].forEach((pattern, p, all) => {
  for (let c = p; c < CYCLES; c += all.length) {
    [...pattern].forEach((mark, i) => {
      const day = add(cycleStart, i - c * CYCLE);
      if (mark !== '-' && day <= TODAY) log[day] = mark;
    });
  }
});

// --- Cycles ---------------------------------------------------------------
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const range = (from, to) =>
  `${short(from)} – ${from.slice(0, 7) === to.slice(0, 7) ? toD(to).getUTCDate() : short(to)}`;

function render() {
  let html = '';
  for (let c = 0; c < CYCLES; c++) {
    const start = add(cycleStart, -c * CYCLE);
    const days = Array.from({ length: CYCLE }, (_, i) => add(start, i));
    const total = (mark) => days.filter((day) => log[day] === mark).length;
    html += `<section><h2>${range(start, days[8])} · ${count(total('r'), 'ride')} · ${count(total('l'), 'lift')}</h2><div class="cycle">`;
    for (const day of days) {
      const cls = [{ r: 'ride', l: 'lift' }[log[day]], day === TODAY && 'today'].filter(Boolean).join(' ');
      const label = `${short(day)}, ${{ r: 'ride', l: 'lift' }[log[day]] ?? 'rest'}`;
      html += `<button class="${cls}" data-day="${day}" aria-label="${label}" ${day > TODAY ? 'disabled' : ''}>${toD(day).getUTCDate()}</button>`;
    }
    html += '</div></section>';
  }
  $('cycles').innerHTML = html;
}

// --- Day view -------------------------------------------------------------
let opened;
$('cycles').addEventListener('click', (e) => {
  opened = e.target.closest('[data-day]')?.dataset.day;
  if (!opened) return;
  const weekday = toD(opened).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  const dayOfCycle = ((toD(opened) - toD(cycleStart)) / 864e5 % CYCLE + CYCLE) % CYCLE + 1;
  $('day-title').textContent = `${weekday}, ${short(opened)} · day ${dayOfCycle} of ${CYCLE}`;
  for (const b of $('day').querySelectorAll('[data-mark]')) {
    b.setAttribute('aria-pressed', b.dataset.mark === (log[opened] ?? ''));
  }
  $('day').showModal();
});
// Slide down first, then close: Safari can't keep a closed dialog on top while it animates.
function closeDay() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('day').classList.add('closing');
  setTimeout(() => {
    $('day').close();
    $('day').classList.remove('closing');
  }, still ? 0 : s.slide);
}
$('day').addEventListener('cancel', (e) => { e.preventDefault(); closeDay(); });
$('day').addEventListener('click', (e) => {
  if ($('day').classList.contains('closing')) return;
  const choice = e.target.closest('[data-mark]');
  if (choice) {
    if (choice.dataset.mark) log[opened] = choice.dataset.mark;
    else delete log[opened];
    render();
  }
  // The panel's padding is part of the dialog, so tell it from the backdrop by position.
  if (choice || e.clientY < $('day').getBoundingClientRect().top) closeDay();
});

// --- Controls -------------------------------------------------------------
// Nine squares, eight gaps and two margins always fill the screen exactly:
//   9 × size + 8 × gap + 2 × margin = width
// so size and margin trade off: setting one works out the other.
const PRESETS = [
  { size: 36, gap: 4 }, { size: 37, gap: 4 }, { size: 38, gap: 4 },
  { size: 38, gap: 3 }, { size: 36, gap: 6 },
];
const q = new URLSearchParams(location.search);
const num = (key, fallback) => (q.has(key) && Number.isFinite(+q.get(key)) ? +q.get(key) : fallback);
const s = { size: num('size', 37), gap: num('gap', 4), margin: 0, slide: num('slide', 250) };

const width = () => Math.min(document.documentElement.clientWidth, 430);
const fitSize = () => { s.size = (width() - 8 * s.gap - 2 * s.margin) / 9; };
const fitMargin = () => {
  s.margin = (width() - 8 * s.gap - 9 * s.size) / 2;
  if (s.margin < 0) { s.margin = 0; fitSize(); }
};
const show = (n) => String(Math.round(n * 10) / 10);

const STEPS = {
  size: (d) => { s.size = Math.max(24, (d > 0 ? Math.floor(s.size * 2 + 0.01) : Math.ceil(s.size * 2 - 0.01)) / 2 + d / 2); fitMargin(); },
  margin: (d) => { s.margin = Math.min(60, Math.max(0, Math.round(s.margin) + d)); fitSize(); },
  gap: (d) => { s.gap = Math.min(12, Math.max(0, s.gap + d)); fitSize(); },
  slide: (d) => { s.slide = Math.min(600, Math.max(0, s.slide + d * 50)); },
};

$('presets').innerHTML = PRESETS.map((p, i) => `<button data-preset="${i}">${p.size} / ${p.gap}</button>`).join('');
$('steppers').innerHTML = Object.keys(STEPS).map((key) =>
  `<div><span>${key}</span><button data-step="${key}" data-by="-1" aria-label="Less ${key}">−</button>` +
  `<output id="out-${key}"></output><button data-step="${key}" data-by="1" aria-label="More ${key}">+</button></div>`).join('');

function apply() {
  const root = document.documentElement.style;
  for (const key of ['size', 'gap', 'margin']) root.setProperty(`--${key}`, `${s[key]}px`);
  root.setProperty('--slide', `${s.slide}ms`);
  for (const key of Object.keys(STEPS)) $(`out-${key}`).textContent = show(s[key]);
  document.querySelector('#controls summary').textContent =
    `Prototype · square ${show(s.size)} · gap ${s.gap} · margin ${show(s.margin)} · screen ${width()}`;
  document.querySelectorAll('[data-preset]').forEach((b, i) =>
    b.setAttribute('aria-pressed', Math.abs(PRESETS[i].size - s.size) < 0.05 && PRESETS[i].gap === s.gap));
  history.replaceState(null, '', `?size=${show(s.size)}&gap=${s.gap}&slide=${s.slide}`);
}

$('controls').addEventListener('click', (e) => {
  const { preset, step, by } = e.target.dataset;
  if (preset) { Object.assign(s, PRESETS[preset]); fitMargin(); }
  else if (step) STEPS[step](+by);
  else return;
  apply();
});
addEventListener('resize', () => { fitMargin(); apply(); });

render();
fitMargin();
apply();
