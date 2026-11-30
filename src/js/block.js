// Which block is on screen. Cycles tile the calendar from a fixed day;
// the view is not saved, so the app always opens on the block holding today.
import { TODAY, add, toD } from './dates.js';

export const CYCLE = 9;
export const CYCLES = 4;
export const SPAN = CYCLE * CYCLES;

const ANCHOR = '2026-12-01';

const blockHolding = (day) =>
  add(ANCHOR, Math.floor((toD(day) - toD(ANCHOR)) / 864e5 / SPAN) * SPAN);

export let blockStart = blockHolding(TODAY);

export const step = (n) => { blockStart = add(blockStart, n * SPAN); };
export const goToToday = () => { blockStart = blockHolding(TODAY); };
