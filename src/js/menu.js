// The menu: a modal dialog holding export, import, the last-export line and the legend.
import { TODAY, daysBetween } from './dates.js';
import { lastExport } from './last-export.js';

const menu = document.getElementById('menu');
const button = document.getElementById('menu-button');

function lastExportLine() {
  const day = lastExport();
  if (!day) return 'Never exported';
  const ago = daysBetween(day, TODAY);
  if (ago <= 0) return 'Last exported today'; // below zero if the clock was set back
  return `Last exported ${ago} ${ago === 1 ? 'day' : 'days'} ago`;
}

button.addEventListener('click', () => {
  document.getElementById('last-export').textContent = lastExportLine();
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
