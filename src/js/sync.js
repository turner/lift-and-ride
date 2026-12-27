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

let onLogChange, onChecked;

// One exchange with the shared log, which leaves the two in step.
async function exchange() {
  const key = read(LS_KEY);
  const shared = await readShared(key);
  const merged = shared ? mergeLogs(currentLog(), shared.log) : currentLog();
  if (!sameLog(merged, currentLog())) onLogChange(replaceLog(merged));
  if (!shared || !sameLog(merged, shared.log)) await writeShared(key, merged, { version: shared?.version });
}

let running = false;
let askedAgain = false; // while running: a mark was made, or the answer may be out of date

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
        await retrying(exchange);
        recordSync();
      } catch (e) {
        if (!(e instanceof SyncError)) throw e;
        problem = e.kind;
      }
    } while (askedAgain);
    onChecked(problem);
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
    const shared = await readShared(key, { signal });
    if (isConnected()) {
      saveKey(key);
    } else if (!shared) {
      await writeShared(key, currentLog(), { signal });
      saveKey(key);
    } else {
      if (!confirmReplace(shared.log)) return false;
      const before = currentLog();
      // The log first: a saved key with the old log would merge the two
      try {
        if (!replaceLog(shared.log)) throw new SyncError('storage');
        saveKey(key);
      } catch (e) {
        replaceLog(before);
        throw e;
      }
      onLogChange(true);
    }
    return true;
  });
  if (connected) await sync();
  return connected;
}

// Checks for changes now, when the athlete returns, and when the network comes back.
// logChanged(saved) is called when a check changes this device's log, with whether it was
// saved; checked(problem) after each check, with a SyncError's kind or undefined.
export function startSync({ logChanged, checked }) {
  onLogChange = logChanged;
  onChecked = checked;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync();
  });
  window.addEventListener('focus', sync); // back from another window, with this one still visible
  window.addEventListener('online', sync);
  sync();
}
