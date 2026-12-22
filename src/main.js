import './styles/main.scss';
import { TODAY } from './js/dates.js';
import { countMarks, exportLog, parseLog, replaceLog, setMark } from './js/state.js';
import { recordExport } from './js/last-export.js';
import { render } from './js/render.js';
import { openDay } from './js/day-view.js';
import './js/menu.js';

const $ = (id) => document.getElementById(id);
const grid = $('grid');
const file = $('file');

// Shows a message until the next one, or if it is brief, for 10 seconds at most.
let clearing;
const say = (text, { brief = false } = {}) => {
  clearTimeout(clearing);
  $('msg').textContent = text;
  if (brief) clearing = setTimeout(say, 10000, '');
};
const reportSave = (saved, okText = '') =>
  saved ? say(okText, { brief: true }) : say('Not saved: this browser is blocking storage or is out of space. Export to keep your marks.');

grid.addEventListener('click', (e) => {
  // Some browsers pass on a tap on a disabled button's contents.
  const day = e.target.closest('.d:not(:disabled)')?.dataset.day;
  if (!day) return;
  openDay(day, (mark) => {
    if (mark !== undefined) {
      reportSave(setMark(day, mark));
      render();
    }
    grid.querySelector(`[data-day="${day}"]`)?.focus();
  });
});

// Today is in the first cycle, at the top of the list.
$('to-today').onclick = () => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
};

$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([exportLog()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `lift-and-ride-${TODAY}.json`;
  a.click();
  recordExport();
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
    say('Import failed: that file isn’t a Lift & Ride export. Nothing was changed.', { brief: true });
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
