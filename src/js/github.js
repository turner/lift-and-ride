// Reads and writes the shared log: a file in a private GitHub repo. See docs/adr/0002.
import { logText, parseLog } from './state.js';

const REPO = 'https://api.github.com/repos/turner/lift-and-ride-log';
const FILE = `${REPO}/contents/log.json`;
const TIMEOUT = 20000; // ms

// `kind` is one of:
//   refused      the key is wrong, has expired, or can't read and write the log
//   unavailable  no network, or GitHub can't answer now; worth trying again later
//   unreadable   the file is there, but it isn't a log this version understands
//   conflict     the shared log changed since it was read
//   storage      this browser won't save the key or the log
export class SyncError extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

async function call(key, url, { change, signal } = {}) {
  if (!/^[\x21-\x7e]+$/.test(key)) throw new SyncError('refused'); // can't be sent in a header
  let res, body;
  try {
    res = await fetch(url, {
      method: change ? 'PUT' : 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' },
      body: change && JSON.stringify(change),
      signal: AbortSignal.any([AbortSignal.timeout(TIMEOUT), ...(signal ? [signal] : [])]),
    });
    if (res.ok) body = await res.json();
  } catch (e) {
    throw new SyncError('unavailable');
  }
  // GitHub also answers 403 when it is asked too often
  const tooOften = res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after');
  if (res.status === 401 || (res.status === 403 && !tooOften)) throw new SyncError('refused');
  return { ok: res.ok, status: res.status, body };
}

// Resolves to { log, version }, or null when there is no shared log yet. In both of
// these functions, `signal` cancels the request.
export async function readShared(key, { signal } = {}) {
  const file = await call(key, FILE, { signal });
  if (file.status === 404) {
    // Either there is no file, or the key can't see the repo
    const repo = await call(key, REPO, { signal });
    if (repo.ok) return null;
    throw new SyncError(repo.status === 404 ? 'refused' : 'unavailable');
  }
  if (!file.ok) throw new SyncError('unavailable');
  try {
    return { log: parseLog(atob(file.body.content)), version: file.body.sha };
  } catch (e) {
    throw new SyncError('unreadable');
  }
}

// Replaces the version that was read, or with no version, creates the shared log.
export async function writeShared(key, log, { version, signal } = {}) {
  const { ok, status } = await call(key, FILE, {
    change: { message: 'Update the log', content: btoa(logText(log)), sha: version },
    signal,
  });
  if (ok) return;
  // 409 is an out-of-date version; 422 is no version, when a file now exists
  if (status === 409 || status === 422) throw new SyncError('conflict');
  throw new SyncError(status === 404 ? 'refused' : 'unavailable');
}
