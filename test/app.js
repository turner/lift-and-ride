// Loads the real page for a test, the way the athlete gets it: browser
// storage and the clock are set first, because the app reads today once at
// load. Tests drive the result only through the DOM and browser APIs.
import { vi } from 'vitest';
import page from '../index.html?raw';
import { FakeGitHub, KEY } from './github.js';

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

// Listeners the app put on `document` and `window`, which outlive each load.
const listeners = [];

// Notes each listener added while `load` runs.
async function noteListeners(load) {
  const targets = [document, window];
  const adds = targets.map((target) => target.addEventListener);
  targets.forEach((target, i) => {
    target.addEventListener = function (...args) {
      listeners.push([target, args]);
      return adds[i].apply(target, args);
    };
  });
  try {
    await load();
  } finally {
    targets.forEach((target, i) => { target.addEventListener = adds[i]; });
  }
}

// today: 'YYYY-MM-DD'. log: { day: mark }, saved before the app loads.
// github: a FakeGitHub; without one, the app finds an empty one.
export async function loadApp({ today, log, github }) {
  localStorage.clear();
  if (log !== undefined) localStorage.setItem(STORAGE_KEY, exported(log));
  await reloadApp({ today, github });
}

// Loads the page again, perhaps on a later day, with whatever it left in storage.
export async function reloadApp({ today, github = new FakeGitHub() }) {
  unloadApp();
  vi.stubGlobal('fetch', github.fetch);
  vi.useFakeTimers({ toFake: ['Date'] });
  const [y, m, d] = today.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, 12));

  document.body.innerHTML = body;
  observers = [];
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  vi.resetModules();
  await noteListeners(() => import('../src/main.js'));
  scrollToTop();
  await settled();
}

// Undoes loadApp, so the next test starts from a fresh app. Runs after every
// test (see test/setup.js).
export function unloadApp() {
  for (const [target, args] of listeners.splice(0)) target.removeEventListener(...args);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
}

// Waits for the app to finish talking to GitHub, which answers at once.
export const settled = () => new Promise((r) => setTimeout(r, 0));

// Makes the browser refuse to save anything, until the end of the test.
export const blockStorage = () => {
  const real = localStorage;
  vi.stubGlobal('localStorage', {
    getItem: (key) => real.getItem(key),
    setItem: () => { throw new Error('QuotaExceededError'); },
  });
};

export const savedLog = () => JSON.parse(localStorage.getItem(STORAGE_KEY))?.log;

export const day = (iso) => document.querySelector(`#grid [data-day="${iso}"]`);
// How a day is announced, e.g. "Thu, Dec 3, lift".
export const announcement = (iso) => day(iso).getAttribute('aria-label');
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
    lastSync: panel.querySelector('#last-sync').textContent,
  };
};
export const menuButton = () => document.querySelector('button[aria-label="Menu"]');
// Opens the menu and picks one of its actions, e.g. 'Export'.
const pick = (action) => {
  menuButton().click();
  button(action).click();
};
// Presses Escape on the open dialog. The browser turns that into a cancel event
// and then closes the dialog; happy-dom doesn't, so this does.
export const pressEscape = () => {
  const view = document.querySelector('dialog[open]');
  if (view.dispatchEvent(new Event('cancel', { cancelable: true }))) view.close();
};
// Taps outside the open dialog. The browser sends a tap on a dialog's backdrop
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

// The connect view as the athlete sees it, or null when it is closed.
export const connectView = () => {
  const view = document.querySelector('#connect[open]');
  return view && { error: view.querySelector('[role=alert]').textContent };
};
// Picks Connect in the menu, or New key once connected, and pastes a key. The athlete's
// answer to a confirmation is `answer`; returns the question asked, or null if none was.
export async function connect(key = KEY, { answer = true } = {}) {
  let question = null;
  vi.stubGlobal('confirm', (q) => { question = q; return answer; });
  menuButton().click();
  document.getElementById('connect-button').click();
  document.getElementById('key').value = key;
  document.querySelector('#connect form').dispatchEvent(new Event('submit', { cancelable: true }));
  await settled();
  return question;
}
