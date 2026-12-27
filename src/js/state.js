// This device's copy of the log, saved in localStorage. A log and its changes are kept
// together, as { log, changed }:
//   log      day → mark
//   changed  day → when it last changed, in ISO form. A day here with no mark was
//            cleared. Marks made before changes were recorded, or by the
//            backfill, are not here.
// See docs/adr/0002.
import { isDay } from './dates.js';

const MARKS = ['r', 'l'];

const LS_KEY = 'liftride';
const VERSION = 1;

const isObject = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const isTime = (t) => typeof t === 'string' && new Date(t).toISOString() === t;

// Accepts any saved, shared or exported object with a `log`, including the original
// { start, log } shape. Throws unless everything in it is valid.
export function parseLog(text) {
  const data = JSON.parse(text);
  if (!isObject(data) || !isObject(data.log)) throw new Error('No log found');
  if (data.version > VERSION) throw new Error('Saved by a newer version');
  const { log, changed = {} } = data;
  if (!Object.entries(log).every(([day, mark]) => isDay(day) && MARKS.includes(mark))) {
    throw new Error('Invalid mark');
  }
  if (!isObject(changed) || !Object.entries(changed).every(([day, time]) => isDay(day) && isTime(time))) {
    throw new Error('Invalid change');
  }
  return { log, changed };
}

const inDayOrder = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

// The text of a saved or shared log. Equal logs give equal text.
export const logText = ({ log, changed }) =>
  JSON.stringify({ version: VERSION, log: inDayOrder(log), changed: inDayOrder(changed) }, null, 2);

export const sameLog = (a, b) => logText(a) === logText(b);

export const countMarks = ({ log }) => Object.keys(log).length;

// Combines two logs. Where they differ on a day, its latest change wins; `theirs`
// wins a tie, so that every device settles on the same mark.
export function mergeLogs(ours, theirs) {
  const log = { ...theirs.log }, changed = { ...theirs.changed };
  for (const day of new Set([...Object.keys(ours.log), ...Object.keys(ours.changed)])) {
    const known = day in theirs.log || day in theirs.changed;
    const time = ours.changed[day];
    if (known && (time ?? '') <= (theirs.changed[day] ?? '')) continue;
    if (day in ours.log) log[day] = ours.log[day];
    else delete log[day];
    if (time) changed[day] = time;
  }
  return { log, changed };
}

let current = { log: {}, changed: {} };
let currentText; // what was in storage when it was last read or saved
let onRefresh = () => {};

// Takes up what another tab of this browser has saved. A tab's own copy can be out of
// date, and must not overwrite or be merged with a log that replaced it.
function refresh() {
  try {
    const text = localStorage.getItem(LS_KEY);
    if (text === currentText) return;
    current = text ? parseLog(text) : { log: {}, changed: {} };
    currentText = text;
  } catch (e) {
    return; // keeps what it has
  }
  onRefresh();
}
refresh();

let askedToPersist = false;

// Returns whether the log was saved.
function save() {
  const text = logText(current);
  try {
    localStorage.setItem(LS_KEY, text);
  } catch (e) {
    return false;
  }
  currentText = text;
  if (!askedToPersist) {
    askedToPersist = true;
    navigator.storage?.persist?.().catch(() => {});
  }
  return true;
}

export function currentLog() {
  refresh();
  return current;
}

export const markOn = (day) => current.log[day] || '';

// Sets a day's mark; '' clears it, making the day rest. Returns whether it was saved.
export function setMark(day, mark) {
  refresh();
  if (mark !== markOn(day)) {
    // Later than the change it replaces, even if that came from a clock running ahead
    const last = current.changed[day];
    const time = Math.max(Date.now(), last ? Date.parse(last) + 1 : 0);
    const log = { ...current.log };
    if (mark) log[day] = mark;
    else delete log[day];
    current = { log, changed: { ...current.changed, [day]: new Date(time).toISOString() } };
  }
  return save();
}

// Returns whether it was saved.
export function replaceLog(log) {
  current = log;
  return save();
}

// Calls back whenever this tab takes up a log saved by another.
export function onOtherTab(callback) {
  onRefresh = callback;
  window.addEventListener('storage', refresh);
}

export const exportLog = () => JSON.stringify({ version: VERSION, log: currentLog().log }, null, 2);
