// Tests whether a page can keep its log in a private GitHub repo (#27, ADR 0002).
// It only touches phone-test.json. The key is saved in this browser and sent only to GitHub.
const URL_ = 'https://api.github.com/repos/turner/lift-and-ride-log/contents/phone-test.json';
const LS_KEY = 'lab-log-key';

const $ = (id) => document.getElementById(id);
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const device = `${/iPhone/.test(navigator.userAgent) ? 'iPhone' : 'desktop'}, ${installed ? 'Home Screen' : 'browser'}`;
const savedKey = () => localStorage.getItem(LS_KEY) || '';

// Resolves to { status, body }; status 0 means GitHub could not be reached.
async function call(key, change) {
  let res;
  try {
    res = await fetch(URL_, {
      method: change ? 'PUT' : 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' },
      body: change && JSON.stringify(change),
    });
  } catch (e) {
    return { status: 0, body: {} };
  }
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

const write = (key, data, sha) =>
  call(key, { message: `Phone test from ${device}`, content: btoa(JSON.stringify(data)), sha });
const contents = (body) => JSON.parse(atob(body.content));

function show(ok, text) {
  const li = document.createElement('li');
  li.textContent = `${ok ? '✅' : '❌'} ${text}`;
  $('results').append(li);
  return ok;
}

const why = ({ status, body }) => (status ? `${status} ${body.message || ''}` : 'no network');

async function runChecks() {
  const key = savedKey();
  const first = await call(key);
  // 404 is either no file yet or a key that can't see the repo; the write tells them apart.
  if (!show([200, 404].includes(first.status), first.status === 200 ? 'Read the file'
    : first.status === 404 ? 'No file found yet, so creating it' : `Could not read: ${why(first)}`)) return;

  const data = { by: device, at: new Date().toISOString() };
  const written = await write(key, data, first.body.sha);
  if (!show(written.status === 200 || written.status === 201, written.status < 300 && written.status
    ? 'Wrote a change' : `Could not write: ${why(written)}`)) return;

  const again = await call(key);
  show(again.status === 200 && contents(again.body).at === data.at, 'Read the change straight back');

  // Two writes from the same version: the second must be refused.
  const newer = await write(key, { ...data, step: 2 }, written.body.content.sha);
  const stale = await write(key, { ...data, step: 'stale' }, written.body.content.sha);
  show(newer.status === 200 && stale.status === 409, `An out-of-date write is refused (${why(stale)})`);

  const wrong = await call('not-a-real-key');
  show(wrong.status === 401, `A wrong key is recognised (${why(wrong)})`);
}

async function readFile() {
  const res = await call(savedKey());
  if (!show(res.status === 200, res.status === 200 ? 'Read the file' : `Could not read: ${why(res)}`)) return;
  const { by, at } = contents(res.body);
  show(true, `Last written by ${by}, at ${new Date(at).toLocaleTimeString()}`);
}

async function checkOffline() {
  const res = await call(savedKey());
  show(res.status === 0, res.status === 0 ? 'No network is recognised'
    : 'GitHub was reached. Turn on Airplane Mode, make sure Wi-Fi is off, and try again.');
}

function showKey(text) {
  $('key-state').textContent = text;
  $('key-form').hidden = Boolean(savedKey());
  for (const id of ['run', 'read', 'offline', 'forget']) $(id).disabled = !savedKey();
}

const actions = { run: runChecks, read: readFile, offline: checkOffline };
for (const [id, action] of Object.entries(actions)) {
  $(id).addEventListener('click', async () => {
    $('results').replaceChildren();
    $(id).disabled = true;
    try {
      await action();
    } catch (e) {
      show(false, `Unexpected: ${e.message}`);
    }
    $(id).disabled = false;
  });
}

$('key-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const key = $('key').value.trim();
  if (!key) return;
  try {
    localStorage.setItem(LS_KEY, key);
  } catch (err) {
    showKey('❌ This browser refused to save the key.');
    return;
  }
  $('key').value = '';
  showKey('Key saved just now.');
});

$('forget').addEventListener('click', () => {
  localStorage.removeItem(LS_KEY);
  $('results').replaceChildren();
  showKey('No key saved here.');
});

$('where').textContent = `Running on: ${device}`;
showKey(savedKey() ? '✅ The key was still here when the page opened.' : 'No key saved here.');
