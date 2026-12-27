// Keeps this device's log and the shared log in step. Nothing records which marks are
// waiting to be sent: each check compares the two logs, so whatever is missing is sent.
import { currentLog, mergeLogs, replaceLog, sameLog } from './state.js';
import { SyncError, readShared, writeShared } from './github.js';

const LS_KEY = 'liftride-key';
const LS_LAST = 'liftride-last-sync';
const ATTEMPTS = 5; // at a write, when the shared log keeps changing

// Read each time, as another tab may have changed them.
function read(name) {
  try {
    return localStorage.getItem(name);
  } catch (e) {
    return null;
  }
}

function saveKey(key) {
  try {
    localStorage.setItem(LS_KEY, key);
  } catch (e) {
    throw new SyncError('storage');
  }
}

export const isConnected = () => Boolean(read(LS_KEY));

// When the two logs were last in step, in ms, or undefined if never.
export const lastSync = () => Number(read(LS_LAST)) || undefined;

function recordSync() {
  try {
    localStorage.setItem(LS_LAST, Date.now());
  } catch (e) {
    // Only the menu's line is out of date
  }
}

// Calls `action` again whenever the shared log changed under it.
async function retrying(action) {
  for (let i = 1; ; i++) {
    try {
      return await action();
    } catch (e) {
      if (e.kind !== 'conflict') throw e;
      if (i === ATTEMPTS) throw new SyncError('unavailable');
    }
  }
}

let onChange, onResult;

// One exchange with the shared log. Resolves to whether that left the two in step;
// they aren't if a mark was made while sending.
async function exchange() {
  const key = read(LS_KEY);
  const shared = await readShared(key);
  const merged = shared ? mergeLogs(currentLog(), shared.log) : currentLog();
  if (!sameLog(merged, currentLog())) onChange(replaceLog(merged));
  if (!shared || !sameLog(merged, shared.log)) await writeShared(key, merged, shared?.version);
  return sameLog(merged, currentLog());
}

let running = false;
let askedAgain = false; // while running

// Sends and fetches changes, if this device is connected.
export async function sync() {
  if (!isConnected()) return;
  askedAgain = running;
  if (running) return;
  running = true;
  try {
    let problem;
    do {
      askedAgain = false;
      problem = undefined;
      try {
        while (!await retrying(exchange));
        recordSync();
      } catch (e) {
        if (!(e instanceof SyncError)) throw e;
        problem = e.kind;
      }
      // The network, or a new key, may have arrived since it failed
    } while (problem && askedAgain);
    onResult(problem);
  } finally {
    running = false;
  }
}

// Starts sharing the log. With no shared log yet, this device's becomes it; otherwise
// confirmReplace(shared) decides whether it replaces this device's. On a device already
// connected, the key replaces the old one and the logs are merged as usual, so marks
// waiting to be sent are kept. Resolves to whether the device is connected with the
// key, or throws a SyncError, having changed nothing. `signal` cancels it.
export async function connect(key, { signal, confirmReplace }) {
  const connected = await retrying(async () => {
    const shared = await readShared(key);
    if (signal.aborted) return false;
    if (isConnected()) {
      saveKey(key);
    } else if (!shared) {
      await writeShared(key, currentLog());
      saveKey(key);
    } else {
      if (!confirmReplace(shared.log)) return false;
      const before = currentLog();
      // The log first: a saved key with the old log would merge the two
      if (!replaceLog(shared.log)) {
        replaceLog(before);
        throw new SyncError('storage');
      }
      try {
        saveKey(key);
      } catch (e) {
        replaceLog(before);
        throw e;
      }
      onChange(true);
    }
    return true;
  });
  if (connected) await sync();
  return connected;
}

// Checks for changes now, when the athlete returns, and when the network comes back.
// changed(saved) is called when the log changes here, with whether it was saved;
// result(problem) after each check, with a SyncError's kind or undefined.
export function startSync({ changed, result }) {
  onChange = changed;
  onResult = result;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync();
  });
  window.addEventListener('focus', sync); // back from another window, with this one still visible
  window.addEventListener('online', sync);
  sync();
}
