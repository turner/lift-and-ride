// The menu: a modal dialog holding connect, export and the last-sync line.
import { isConnected, lastSync } from './sync.js';

const menu = document.getElementById('menu');
const button = document.getElementById('menu-button');

const UNITS = [['day', 864e5], ['hour', 36e5], ['minute', 6e4]]; // in ms

function lastSyncLine() {
  if (!isConnected()) return 'Not connected to the shared log';
  const time = lastSync();
  if (!time) return 'Not synced yet';
  const ago = Date.now() - time;
  const [unit, size] = UNITS.find(([, ms]) => ago >= ms) ?? [];
  if (!unit) return 'Last synced just now';
  const n = Math.floor(ago / size);
  return `Last synced ${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

button.addEventListener('click', () => {
  document.getElementById('connect-button').textContent = isConnected() ? 'New key…' : 'Connect…';
  document.getElementById('last-sync').textContent = lastSyncLine();
  menu.showModal();
  // Not on the first action, where Safari may ring it after a tap.
  menu.querySelector('.panel').focus();
});

// Picking an action closes the menu, as on iOS. So does a tap outside it, which
// lands on the dialog itself, because the panel fills the dialog.
menu.addEventListener('click', (e) => {
  if (e.target === menu || e.target.closest('button')) menu.close();
});

// Safari doesn't focus a button when it is clicked, so can't return focus to it.
menu.addEventListener('close', () => button.focus());
