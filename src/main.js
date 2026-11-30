import './styles/main.scss';
import { TODAY } from './js/dates.js';
import { cycleMark, countMarks, exportLog, parseLog, replaceLog } from './js/state.js';
import { step, goToToday } from './js/block.js';
import { render } from './js/render.js';

const $ = (id) => document.getElementById(id);
const grid = $('grid');
const prev = $('prev');
const next = $('next');
const file = $('file');

const say = (text) => { $('msg').textContent = text; };
const reportSave = (saved, okText = '') =>
  say(saved ? okText : 'Not saved: this browser is blocking storage or is out of space. Export to keep your marks.');

// Tap a day to cycle: rest → ride → lift → both → rest
grid.addEventListener('click', (e) => {
  const b = e.target.closest('.d');
  if (!b) return;
  const day = b.dataset.day;
  reportSave(cycleMark(day));
  render();
  grid.querySelector(`[data-day="${day}"]`)?.focus();
});

prev.onclick = () => { step(-1); render(); };
next.onclick = () => { step(1); render(); };
$('today').onclick = () => { goToToday(); render(); };

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' && e.altKey) prev.click();
  if (e.key === 'ArrowRight' && e.altKey) next.click();
});

$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([exportLog()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `lift-and-ride-${TODAY}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

$('import').onclick = () => file.click();

file.addEventListener('change', async () => {
  const f = file.files[0];
  if (!f) return;
  let log;
  try {
    log = parseLog(await f.text());
  } catch (e) {
    say('Import failed: that file isn’t a Lift & Ride export. Nothing was changed.');
    return;
  } finally {
    file.value = ''; // so the same file can be chosen again
  }
  const n = Object.keys(log).length;
  const question = `Replace your log (marked days: ${countMarks()}) with this file (marked days: ${n})?`;
  if (!confirm(question)) return;
  reportSave(replaceLog(log), `Imported. Marked days: ${n}.`);
  render();
});

render();
