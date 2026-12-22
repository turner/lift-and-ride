// The day view: a modal dialog showing one day and its three choices.
import { full } from './dates.js';
import { CYCLE, dayOfCycle } from './cycles.js';
import { markOn } from './state.js';

const view = document.getElementById('day');
const title = document.getElementById('day-title');
const choices = [...view.querySelectorAll('[data-mark]')];

let chosen, onClosed;

// Opens a day. Once it has closed, calls back with the chosen mark ('' for
// rest), or undefined if the athlete dismissed it.
export function openDay(day, callback) {
  title.textContent = `${full(day)} · day ${dayOfCycle(day)} of ${CYCLE}`;
  for (const b of choices) b.setAttribute('aria-pressed', b.dataset.mark === markOn(day));
  chosen = undefined;
  swiped = false;
  onClosed = callback;
  view.showModal();
  // Start at the date, so no choice looks picked. Safari's own initial focus
  // misses, as it still takes the dialog for hidden.
  title.focus();
}

view.addEventListener('close', () => onClosed(chosen));

view.addEventListener('click', (e) => {
  // The tap that ends a swipe is not a choice. Keyboard clicks have no detail.
  if (swiped && e.detail) return;
  const choice = e.target.closest('[data-mark]');
  if (choice) chosen = choice.dataset.mark;
  // The panel fills the dialog, so a tap on the dialog itself is on its backdrop.
  if (choice || e.target === view) view.close();
});

// Swiping the panel down dismisses it, as on a native iOS sheet. Only where it
// is a sheet: the width repeats $bp-mobile in _tokens.scss.
const sheet = matchMedia('(max-width: 700px)');
const SLOP = 8; // px a finger may wander and still be tapping
const FLICK = 0.5; // px per ms

let drag = null; // the finger on the panel: where it started and last was
let swiped = false;

view.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  swiped = false;
  if (sheet.matches && e.button === 0 && e.target !== view) {
    drag = { startY: e.clientY, y: e.clientY, time: e.timeStamp, speed: 0 };
  }
});

view.addEventListener('pointermove', (e) => {
  if (!drag || !e.isPrimary) return;
  if (!swiped) {
    if (e.clientY - drag.startY < SLOP) return;
    swiped = true;
    view.setPointerCapture(e.pointerId);
    view.style.transition = 'none';
  }
  const elapsed = e.timeStamp - drag.time;
  if (elapsed > 0) drag.speed = (e.clientY - drag.y) / elapsed;
  drag.y = e.clientY;
  drag.time = e.timeStamp;
  view.style.transform = `translateY(${Math.max(0, drag.y - drag.startY)}px)`;
});

// Past a third of its height, or flicked, the panel closes; otherwise it springs
// back. Dropping the inline styles lets the stylesheet animate either one.
function endDrag(e) {
  if (!drag || !e.isPrimary) return;
  const { startY, y, time, speed } = drag;
  drag = null;
  if (!swiped) return;
  const flicked = speed > FLICK && e.timeStamp - time < 100; // not held still first
  const far = y - startY > view.offsetHeight / 3;
  view.style.transition = view.style.transform = '';
  if (e.type === 'pointerup' && (far || flicked)) view.close();
}
view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', endDrag);
