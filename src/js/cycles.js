// Which cycles are on screen. Cycles tile the calendar from a fixed day.
import { TODAY, add, toD } from './dates.js';
import { earliestMarkedDay } from './state.js';

export const CYCLE = 9;

const ANCHOR = '2026-12-01';

const daysBetween = (from, to) => (toD(to) - toD(from)) / 864e5;

const cycleHolding = (day) =>
  add(ANCHOR, Math.floor(daysBetween(ANCHOR, day) / CYCLE) * CYCLE);

// Which day of its cycle a day is, from 1 to 9.
export const dayOfCycle = (day) => daysBetween(cycleHolding(day), day) + 1;

// The first day of each cycle to show, newest first: from the one holding
// today back to the anchor's, or the earliest mark's if that is earlier.
export function cycleStarts() {
  // An empty log gives undefined, which sort() puts last.
  const [oldestDay] = [TODAY, ANCHOR, earliestMarkedDay()].sort();
  const oldest = cycleHolding(oldestDay);
  const starts = [];
  for (let s = cycleHolding(TODAY); s >= oldest; s = add(s, -CYCLE)) starts.push(s);
  return starts;
}
