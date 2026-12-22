// The day view: a modal dialog showing one day and its three choices.
import { full } from './dates.js';
import { CYCLE, dayOfCycle } from './cycles.js';
import { markOn } from './state.js';

const view = document.getElementById('day');
const title = document.getElementById('day-title');
const choices = [...view.querySelectorAll('[data-mark]')];

const SLIDE = 250; // ms the panel takes to open; repeated in _day.scss

let chosen, onClosed;
let openedAt;
let pressedInside = false; // whether the latest press began on the panel
let swiped = false; // whether it then moved the panel

// Opens a day. Once it has closed, calls back with the chosen mark ('' for
// rest), or undefined if the athlete dismissed it.
export function openDay(day, callback) {
  title.textContent = `${full(day)} · day ${dayOfCycle(day)} of ${CYCLE}`;
  for (const b of choices) b.setAttribute('aria-pressed', b.dataset.mark === markOn(day));
  chosen = undefined;
  pressedInside = swiped = false;
  openedAt = performance.now();
  onClosed = callback;
  view.showModal();
  // Start at the date, so no choice looks picked. Safari's own initial focus
  // misses, as it still takes the dialog for hidden.
  title.focus();
}

view.addEventListener('close', () => onClosed(chosen));

view.addEventListener('click', (e) => {
  // Each press explains one click only. An iPhone may send a tap on the backdrop
  // with no pointerdown to reset these, which would leave the day stuck open.
  const wasSwiped = swiped, wasInside = pressedInside;
  swiped = pressedInside = false;
  // Neither the tap that ends a swipe nor the second of a double tap on the day
  // is meant for the day view. Keyboard clicks, which have no detail, always are.
  const doubled = e.detail > 1 || e.timeStamp - openedAt < SLIDE;
  if (e.detail && (wasSwiped || doubled)) return;
  const choice = e.target.closest('[data-mark]');
  if (choice) chosen = choice.dataset.mark;
  // The panel fills the dialog, so a tap on the dialog itself is on its backdrop.
  // A press dragged out of the panel also ends there, but isn't one.
  if (choice || (e.target === view && !wasInside)) view.close();
});

// Swiping the panel down dismisses it, as on a native iOS sheet. Only where it
// is a sheet: the width repeats $bp-mobile in _tokens.scss.
const narrow = matchMedia('(max-width: 700px)');
const SLOP = 8; // px a finger may wander and still be tapping
const FLICK = 0.5; // px per ms

let drag = null; // the finger on the panel: where it started and last was

view.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  swiped = false;
  pressedInside = e.target !== view;
  if (narrow.matches && e.button === 0 && pressedInside) {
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
