// App state and persistence: localStorage always, plus Claude artifact
// storage (window.claude) when the page runs inside an artifact.
import { ISO_RE } from './dates.js';

export const DEFAULT_START = '2026-12-01';
export const SPAN = 36;
export const STATES = ['', 'r', 'l', 'rl'];

const LS_KEY = 'liftride';

export let state = { start: DEFAULT_START, log: {} };

try {
  const s = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
  if (s && s.start) state = s;
} catch (e) {}

let ref = null;
let timer = 0;

function saveLocal() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
}

export function save() {
  saveLocal();
  if (!ref) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    ref.set({ start: state.start, log: JSON.stringify(state.log) }).catch(() => {});
  }, 700);
}

// Load remote state if available. Calls onChange() when remote data replaces local.
export async function connectRemote(onChange) {
  try {
    if (!window.claude || !claude.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    ref = db.collection('data/users/' + id).doc('main');

    const res = await ref.get();
    let data = res && typeof res.data === 'function' ? res.data() : res;
    if (data && data.data && !data.start) data = data.data;

    if (data && data.start) {
      let log = {};
      try { log = typeof data.log === 'string' ? JSON.parse(data.log) : (data.log || {}); } catch (e) {}
      state = { start: String(data.start).slice(0, 10), log };
      if (!ISO_RE.test(state.start)) state.start = DEFAULT_START;
      for (const k in state.log) {
        if (!ISO_RE.test(k) || !STATES.includes(state.log[k])) delete state.log[k];
      }
      saveLocal();
      onChange();
    } else if (Object.keys(state.log).length || state.start !== DEFAULT_START) {
      save();
    }
  } catch (e) {}
}
