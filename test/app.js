// Loads the real page for a test, the way the athlete gets it: browser
// storage and the clock are set first, because the app reads today once at
// load. Tests drive the result only through the DOM and browser APIs.
import { expect, vi } from 'vitest';
import page from '../index.html?raw';

const body = page.match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');

export const STORAGE_KEY = 'liftride';

// today: 'YYYY-MM-DD'. log: { day: mark } saved before load, or a raw string.
export async function loadApp({ today, log } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] });
  const [y, m, d] = today.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, 12));

  localStorage.clear();
  if (log !== undefined) {
    localStorage.setItem(STORAGE_KEY, typeof log === 'string' ? log : JSON.stringify({ version: 1, log }));
  }

  document.body.innerHTML = body;
  vi.resetModules();
  await import('../src/main.js');
}

export const savedLog = () => JSON.parse(localStorage.getItem(STORAGE_KEY))?.log;

export const day = (iso) => document.querySelector(`#grid [data-day="${iso}"]`);
export const button = (name) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === name);
export const message = () => document.getElementById('msg').textContent;

// Clicks Export and returns the file the browser was asked to download.
export async function exportFile() {
  let blob, name;
  const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blob = b; return 'blob:export'; });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { name = this.download; });
  try {
    button('Export').click();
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
    button('Import').click();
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
