import './styles/main.scss';
import { TODAY } from './js/dates.js';
import { exportLog, onOtherTab, setMark } from './js/state.js';
import { startSync, sync } from './js/sync.js';
import { render } from './js/render.js';
import { openDay } from './js/day-view.js';
import './js/menu.js';
import './js/connect.js';
import './js/scroll.js';

const $ = (id) => document.getElementById(id);
const grid = $('grid');

const NOT_SAVED = 'Not saved: this browser is blocking storage or is out of space. Export to keep your marks.';
// Only what the athlete must act on. Being offline is not an error.
const NOT_SYNCED = {
  refused: 'Not syncing: your key has expired or was refused. Choose New key in the menu.',
  unreadable: 'Not syncing: the shared log can’t be read. Reopen the app, or restore the file on GitHub.',
};

// The message stays until its problem is solved. A failed save matters more than a failed sync.
let saveProblem = '', syncProblem = '';
function showProblem() {
  const top = grid.getBoundingClientRect().top;
  $('msg').textContent = saveProblem || syncProblem;
  // The message takes up room above the list. Once scrolled, the list should stay
  // where it is; browsers with scroll anchoring see to that, but Safari may not.
  if (window.scrollY > 0 && !CSS.supports('overflow-anchor', 'auto')) {
    window.scrollBy(0, grid.getBoundingClientRect().top - top);
  }
}
function reportSave(saved) {
  saveProblem = saved ? '' : NOT_SAVED;
  showProblem();
}

grid.addEventListener('click', (e) => {
  const day = e.target.closest('.d')?.dataset.day;
  if (!day) return;
  openDay(day, (mark) => {
    if (mark !== undefined) {
      reportSave(setMark(day, mark));
      render();
      sync();
    }
    // Without scrolling, as a day tapped at the edge of the screen should stay there.
    grid.querySelector(`[data-day="${day}"]`)?.focus({ preventScroll: true });
  });
});

$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([exportLog()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `lift-and-ride-${TODAY}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Redraws the list after a change from elsewhere, keeping focus on the same day.
function redraw() {
  const day = grid.contains(document.activeElement) && document.activeElement.dataset.day;
  render();
  if (day) grid.querySelector(`[data-day="${day}"]`).focus({ preventScroll: true });
}

onOtherTab(redraw);

startSync({
  logChanged(saved) {
    reportSave(saved);
    redraw();
  },
  checked(problem) {
    // Out of reach for now, which says nothing about an earlier problem
    if (problem === 'unavailable') return;
    syncProblem = NOT_SYNCED[problem] ?? '';
    showProblem();
  },
});
