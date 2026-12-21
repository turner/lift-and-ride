// The log (day → mark) and its persistence. See docs/adr/0001.
import { isDay } from './dates.js';

export const MARKS = ['', 'r', 'l'];

const LS_KEY = 'liftride';
const VERSION = 1;

// Accepts any saved or exported object with a `log`, including the original
// { start, log } shape. Throws unless every mark in it is valid.
function parse(text) {
  const data = JSON.parse(text);
  const isObject = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  if (!isObject(data) || !isObject(data.log)) throw new Error('No log found');
  if (data.version > VERSION) throw new Error('Saved by a newer version');
  const entries = Object.entries(data.log);
  if (!entries.every(([day, mark]) => isDay(day) && mark !== '' && MARKS.includes(mark))) {
    throw new Error('Invalid mark');
  }
  return Object.fromEntries(entries);
}

const serialize = () => ({ version: VERSION, log });

function load() {
  try {
    const text = localStorage.getItem(LS_KEY);
    return text ? parse(text) : {};
  } catch (e) {
    return {};
  }
}

let log = load();
let askedToPersist = false;

// Returns whether the log was saved.
function save() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(serialize()));
  } catch (e) {
    return false;
  }
  if (!askedToPersist) {
    askedToPersist = true;
    navigator.storage?.persist?.().catch(() => {});
  }
  return true;
}

export const markOn = (day) => log[day] || '';

export const countMarks = () => Object.keys(log).length;

// The first marked day, or undefined if the log is empty.
export const earliestMarkedDay = () => Object.keys(log).sort()[0];

export function cycleMark(day) {
  const next = MARKS[(MARKS.indexOf(markOn(day)) + 1) % MARKS.length];
  if (next) log[day] = next;
  else delete log[day];
  return save();
}

export const exportLog = () => JSON.stringify(serialize(), null, 2);

// Validates without changing anything; pass the result to replaceLog().
export const parseLog = parse;

export function replaceLog(newLog) {
  log = newLog;
  return save();
}
