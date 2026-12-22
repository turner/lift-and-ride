// Loads the real page for a test, the way the athlete gets it: browser
// storage and the clock are set first, because the app reads today once at
// load. Tests drive the result only through the DOM and browser APIs.
import { expect, vi } from 'vitest';
import page from '../index.html?raw';

const body = page.match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');

export const STORAGE_KEY = 'liftride';

// The text of an export file, or of the saved log, holding `log`.
export const exported = (log) => JSON.stringify({ version: 1, log });

// happy-dom lays nothing out, so it can't tell what is on screen. This stands in
// for the browser's IntersectionObserver, reporting to the app as a scroll would.
let observers = [];
class FakeIntersectionObserver {
  targets = new Set();
  constructor(callback) { this.callback = callback; observers.push(this); }
  observe(target) { this.targets.add(target); }
  unobserve(target) { this.targets.delete(target); }
  disconnect() { this.targets.clear(); }
}
// isOnScreen: whether an element is in view, or near enough for its observer.
const scrolled = (isOnScreen) => {
  for (const o of observers) {
    const entries = [...o.targets].map((target) => ({ target, isIntersecting: isOnScreen(target) }));
    if (entries.length) o.callback(entries, o);
  }
};
const inCurrentCycle = (el) => document.querySelector('#grid .cycle').contains(el);
export const scrollToTop = () => scrolled(inCurrentCycle);
// Scrolls down to the oldest cycle in the list so far.
export const scrollToEnd = () => scrolled((el) => !inCurrentCycle(el));

// Listeners the app put on `document`, which outlives each load.
const documentListeners = [];

// today: 'YYYY-MM-DD'. log: { day: mark }, saved before the app loads.
export async function loadApp({ today, log }) {
  localStorage.clear();
  if (log !== undefined) localStorage.setItem(STORAGE_KEY, exported(log));
  await reloadApp({ today });
}

// Loads the page again, perhaps on a later day, with whatever it left in storage.
export async function reloadApp({ today }) {
  unloadApp();
  vi.useFakeTimers({ toFake: ['Date'] });
  const [y, m, d] = today.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, 12));

  document.body.innerHTML = body;
  observers = [];
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  vi.resetModules();
  const add = document.addEventListener;
  document.addEventListener = function (...args) {
    documentListeners.push(args);
    return add.apply(this, args);
  };
  try {
    await import('../src/main.js');
  } finally {
    document.addEventListener = add;
  }
  scrollToTop();
}

// Undoes loadApp, so the next test starts from a fresh app. Runs after every
// test (see test/setup.js).
export function unloadApp() {
  for (const args of documentListeners.splice(0)) document.removeEventListener(...args);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
}

export const savedLog = () => JSON.parse(localStorage.getItem(STORAGE_KEY))?.log;

export const day = (iso) => document.querySelector(`#grid [data-day="${iso}"]`);
// How a day is announced, e.g. "Dec 3, lift".
export const label = (iso) => day(iso).getAttribute('aria-label');
// The icons drawn inside an element: 'wheel' for a ride, 'arm' for a lift.
// Only counts icons the page really defines; a dangling reference draws nothing.
export const iconsIn = (el) =>
  [...el.querySelectorAll('svg use')]
    .map((use) => use.getAttribute('href').slice(1))
    .filter((id) => document.getElementById(id));
export const icons = (iso) => iconsIn(day(iso));
// The colour of a day's mark: 'orange', 'blue', or null when it has none.
// Judged by its class, as tests don't load the styles that do the colouring.
export const colour = (iso) => {
  const { classList } = day(iso);
  return classList.contains('r') ? 'orange' : classList.contains('l') ? 'blue' : null;
};
// The cycles on screen, top to bottom, each as the list of its days.
export const cycles = () =>
  [...document.querySelectorAll('#grid .cycle')].map((cycle) =>
    [...cycle.querySelectorAll('[data-day]')].map((d) => d.dataset.day));
// Each cycle's heading, top to bottom. The styles, which tests don't load, put it in capitals.
export const headings = () =>
  [...document.querySelectorAll('#grid .cycle h2')].map((h) => h.textContent);
// Each cycle's totals, top to bottom, as announced, e.g. "2 rides, 3 lifts", or
// null where it shows none. Without a role, assistive technology may ignore the label.
export const totals = () =>
  [...document.querySelectorAll('#grid .cycle')].map((cycle) => {
    const tot = cycle.querySelector('.tot');
    return tot && (tot.getAttribute('role') === 'img' ? tot.getAttribute('aria-label') : 'unannounced');
  });
export const button = (name) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === name);
// The day view as the athlete sees it, or null when no day is open.
export const dayView = () => {
  const view = document.querySelector('dialog[open]');
  if (!view) return null;
  const choices = [...view.querySelectorAll('button')];
  return {
    title: document.getElementById(view.getAttribute('aria-labelledby')).textContent,
    choices: choices.map((b) => b.textContent.trim()),
    current: choices.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()),
  };
};
// Opens a day and taps one of its choices: 'Ride', 'Lift' or 'Rest'.
export const choose = (iso, choice) => {
  day(iso).click();
  button(choice).click();
};
// The menu as the athlete sees it, or null when it is closed.
export const menu = () => {
  const panel = document.querySelector('dialog[open][aria-label="Menu"]');
  if (!panel) return null;
  return {
    actions: [...panel.querySelectorAll('button')].map((b) => b.textContent.trim()),
    legend: [...panel.querySelectorAll('.legend span')].map((s) => [s.textContent.trim(), ...iconsIn(s)]),
    lastExport: panel.querySelector('#last-export').textContent,
  };
};
export const menuButton = () => document.querySelector('button[aria-label="Menu"]');
// Opens the menu and picks one of its actions: 'Export' or 'Import'.
const pick = (action) => {
  menuButton().click();
  button(action).click();
};
// Presses Escape on the open day or menu. The browser turns that into a cancel event
// and then closes the dialog; happy-dom doesn't, so this does.
export const pressEscape = () => {
  const view = document.querySelector('dialog[open]');
  if (view.dispatchEvent(new Event('cancel', { cancelable: true }))) view.close();
};
// Taps outside the open day or menu. The browser sends a tap on a dialog's backdrop
// to the dialog itself.
export const tapOutside = () => document.querySelector('dialog[open]').click();
// Taps something inside the open day or menu.
export const tap = (el) => {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }));
  el.click();
};
export const message = () => document.getElementById('msg').textContent;

// Clicks Export and returns the file the browser was asked to download.
export async function exportFile() {
  let blob, name;
  const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blob = b; return 'blob:export'; });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { name = this.download; });
  try {
    pick('Export');
  } finally {
    create.mockRestore();
    click.mockRestore();
  }
  return { name, text: await blob.text() };
}

// Clicks Import and chooses a file holding `text`. The athlete's answer to the
// confirmation is `answer`; returns the question asked, or null if none was.
export async function importFile(text, { answer = true } = {}) {
  let question = null;
  vi.stubGlobal('confirm', (q) => { question = q; return answer; });
  const input = document.querySelector('input[type=file]');
  const click = vi.spyOn(input, 'click').mockImplementation(() => {});
  try {
    pick('Import');
    expect(click).toHaveBeenCalled();
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: [new File([text], 'lift-and-ride.json', { type: 'application/json' })],
    });
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 0));
  } finally {
    click.mockRestore();
    vi.unstubAllGlobals();
  }
  return question;
}
