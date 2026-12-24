// Where cycles start, and where a day falls in its cycle. Cycles tile the calendar from a fixed day.
import { TODAY, add, daysBetween } from './dates.js';

export const CYCLE = 9;

const ANCHOR = '2026-12-01';

const cycleHolding = (day) =>
  add(ANCHOR, Math.floor(daysBetween(ANCHOR, day) / CYCLE) * CYCLE);

// Which day of its cycle a day is, from 1 to 9.
export const dayOfCycle = (day) => daysBetween(cycleHolding(day), day) + 1;

// The first day of the current cycle, or of the one that many cycles before it.
export const cycleStart = (ago) => add(cycleHolding(TODAY), -CYCLE * ago);
