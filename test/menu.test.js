import { describe, expect, it, vi } from 'vitest';
import {
  exported, exportFile, importFile, loadApp, menu, menuButton, pressEscape, reloadApp, tapOutside,
} from './app.js';

describe('menu', () => {
  it('opens with export, import and the legend', async () => {
    await loadApp({ today: '2026-12-20' });
    expect(menu()).toBeNull();

    menuButton().click();

    expect(menu().actions).toEqual(['Export', 'Import']);
    expect(menu().legend).toEqual([['Ride', 'wheel'], ['Lift', 'arm'], ['Tap a day to open it']]);
  });

  it.each([
    ['tapping outside it', tapOutside],
    ['Escape', pressEscape],
  ])('closes on %s, returning focus to its button', async (_, dismiss) => {
    await loadApp({ today: '2026-12-20' });
    menuButton().click();

    dismiss();

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(menuButton());
  });

  it('stays open when its text is tapped', async () => {
    await loadApp({ today: '2026-12-20' });
    menuButton().click();

    document.getElementById('last-export').click();

    expect(menu()).not.toBeNull();
  });

  it('stays open when a press on it is dragged outside', async () => {
    await loadApp({ today: '2026-12-20' });
    menuButton().click();

    document.getElementById('last-export').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    tapOutside(); // where the browser sends the click that ends the drag

    expect(menu()).not.toBeNull();
  });
});

describe('the last-export line', () => {
  const lastExport = () => {
    menuButton().click();
    const line = menu().lastExport;
    pressEscape();
    return line;
  };

  it('reads "Never exported" before the first export', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r' } });

    expect(lastExport()).toBe('Never exported');
  });

  it('reads "Last exported today" once the log is exported', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r' } });

    await exportFile();

    expect(lastExport()).toBe('Last exported today');
  });

  it.each([
    ['2026-12-20', 'Last exported today'],
    ['2026-12-21', 'Last exported 1 day ago'],
    ['2027-01-01', 'Last exported 12 days ago'],
  ])('survives a reload: on %s it reads "%s"', async (today, line) => {
    await loadApp({ today: '2026-12-20' });
    await exportFile();

    await reloadApp({ today });

    expect(lastExport()).toBe(line);
  });

  it('is not changed by an import', async () => {
    await loadApp({ today: '2026-12-20' });

    await importFile(exported({ '2026-12-02': 'l' }));

    expect(lastExport()).toBe('Never exported');
  });

  it('still updates when the browser refuses to save it', async () => {
    await loadApp({ today: '2026-12-20' });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('blocked'); });

    await exportFile();

    expect(lastExport()).toBe('Last exported today');
  });
});
