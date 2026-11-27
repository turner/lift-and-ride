import './styles/main.scss';
import { TODAY, ISO_RE, add, toD } from './js/dates.js';
import { state, save, connectRemote, SPAN, STATES } from './js/state.js';
import { render } from './js/render.js';

const grid = document.getElementById('grid');
const start = document.getElementById('start');
const prev = document.getElementById('prev');
const next = document.getElementById('next');

const update = () => { render(); save(); };

// Tap a day to cycle: rest → ride → lift → both → rest
grid.addEventListener('click', (e) => {
  const b = e.target.closest('.d');
  if (!b) return;
  const day = b.dataset.day;
  const v = state.log[day] || '';
  const nv = STATES[(STATES.indexOf(v) + 1) % STATES.length];
  if (nv) state.log[day] = nv;
  else delete state.log[day];
  update();
  grid.querySelector(`[data-day="${day}"]`)?.focus();
});

start.addEventListener('change', () => {
  if (ISO_RE.test(start.value)) { state.start = start.value; update(); }
});

prev.onclick = () => { state.start = add(state.start, -SPAN); update(); };
next.onclick = () => { state.start = add(state.start, SPAN); update(); };

document.getElementById('today').onclick = () => {
  const diff = Math.floor((toD(TODAY) - toD(state.start)) / 864e5);
  state.start = add(state.start, Math.floor(diff / SPAN) * SPAN);
  update();
};

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowLeft' && e.altKey) prev.click();
  if (e.key === 'ArrowRight' && e.altKey) next.click();
});

render();
connectRemote(render);
