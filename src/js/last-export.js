// The day the log was last exported. Saved apart from the log, so that it is
// never part of an export file.
import { TODAY, isDay } from './dates.js';

const LS_KEY = 'liftride-last-export';

function load() {
  try {
    const day = localStorage.getItem(LS_KEY);
    return day && isDay(day) ? day : undefined;
  } catch (e) {
    return undefined;
  }
}

let day = load();

// A 'YYYY-MM-DD' day, or undefined if the log was never exported.
export const lastExport = () => day;

export function recordExport() {
  day = TODAY;
  try {
    localStorage.setItem(LS_KEY, day);
  } catch (e) {
    // Remembered until the app closes; the file itself was still downloaded.
  }
}
