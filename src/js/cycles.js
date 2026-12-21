// Which cycles are on screen. Cycles tile the calendar from a fixed day.
import { TODAY, add, toD } from './dates.js';
import { earliestMark } from './state.js';

export const CYCLE = 9;

const ANCHOR = '2026-12-01';

const cycleHolding = (day) =>
  add(ANCHOR, Math.floor((toD(day) - toD(ANCHOR)) / 864e5 / CYCLE) * CYCLE);

// The first day of each cycle to show, newest first: from the one holding
// today back to the anchor's, or the earliest mark's if that is earlier.
export function cycleStarts() {
  const earliest = earliestMark();
  const last = earliest < ANCHOR ? cycleHolding(earliest) : ANCHOR;
  const starts = [];
  for (let s = cycleHolding(TODAY); s >= last; s = add(s, -CYCLE)) starts.push(s);
  return starts;
}
