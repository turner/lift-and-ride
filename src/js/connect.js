// The connect view: a modal dialog for pasting the key to the shared log.
import { countMarks, currentLog } from './state.js';
import { connect } from './sync.js';

const $ = (id) => document.getElementById(id);
const view = $('connect');
const form = view.querySelector('form');
const field = $('key');
const error = $('connect-error');
const submit = form.querySelector('[type=submit]');

const ERRORS = {
  refused: 'GitHub refused that key. Check that it is complete, hasn’t expired, and can read and write the log’s repo.',
  unavailable: 'GitHub can’t be reached. Try again when you’re online.',
  unreadable: 'The shared log can’t be read. Nothing was changed.',
  storage: 'This browser is blocking storage or is out of space, so the key can’t be saved.',
};

let attempt; // aborted when the view closes

const confirmReplace = (shared) => confirm(
  `Replace this device’s log (marked days: ${countMarks(currentLog())}) with the shared log (marked days: ${countMarks(shared)})?`,
);

$('connect-button').addEventListener('click', () => {
  $('menu').close(); // first, or it would take focus back from this view
  error.textContent = '';
  view.showModal();
  field.focus();
});

$('connect-cancel').addEventListener('click', () => view.close());

view.addEventListener('close', () => {
  attempt?.abort();
  field.value = '';
  $('menu-button').focus();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const key = field.value.trim();
  if (!key || submit.disabled) return;
  const { signal } = attempt = new AbortController();
  error.textContent = '';
  submit.disabled = true;
  try {
    await connect(key, { signal, confirmReplace });
    if (!signal.aborted) view.close();
  } catch (e) {
    if (!ERRORS[e.kind]) throw e;
    if (!signal.aborted) error.textContent = ERRORS[e.kind];
  } finally {
    submit.disabled = false;
  }
});
