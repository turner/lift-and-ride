import { describe, expect, it, vi } from 'vitest';
import {
  connect, loadApp, menu, menuButton, pressEscape, reloadApp, tap, tapOutside,
} from './app.js';
import { FakeGitHub } from './github.js';

describe('menu', () => {
  it('opens with connect and export', async () => {
    await loadApp({ today: '2026-12-20' });
    expect(menu()).toBeNull();

    menuButton().click();

    expect(menu().actions).toEqual(['Connect…', 'Export']);
  });

  it('offers a new key instead once connected', async () => {
    await loadApp({ today: '2026-12-20' });
    await connect();

    menuButton().click();

    expect(menu().actions).toEqual(['New key…', 'Export']);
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

    document.getElementById('last-sync').click();

    expect(menu()).not.toBeNull();
  });

  // An iPhone may report a tap on the backdrop as a click with no pointerdown.
  it('still closes on a tap outside after its text is tapped', async () => {
    await loadApp({ today: '2026-12-20' });
    menuButton().click();
    tap(document.getElementById('last-sync'));

    tapOutside();

    expect(menu()).toBeNull();
  });
});

describe('the last-sync line', () => {
  const lastSync = () => {
    menuButton().click();
    const line = menu().lastSync;
    pressEscape();
    return line;
  };

  it('says when the device isn’t connected', async () => {
    await loadApp({ today: '2026-12-20' });

    expect(lastSync()).toBe('Not connected to the shared log');
  });

  it.each([
    [0, 'Last synced just now'],
    [60, 'Last synced 1 minute ago'],
    [59 * 60, 'Last synced 59 minutes ago'],
    [3 * 3600, 'Last synced 3 hours ago'],
    [12 * 86400, 'Last synced 12 days ago'],
    [-3600, 'Last synced just now'], // the clock was set back
  ])('%s seconds after the last sync reads "%s"', async (seconds, line) => {
    await loadApp({ today: '2026-12-20' });
    await connect();

    vi.setSystemTime(Date.now() + seconds * 1000);

    expect(lastSync()).toBe(line);
  });

  it('counts from the last check that reached GitHub, even across a reload', async () => {
    const github = new FakeGitHub();
    await loadApp({ today: '2026-12-20', github });
    await connect();
    github.online = false;

    await reloadApp({ today: '2026-12-22', github });

    expect(lastSync()).toBe('Last synced 2 days ago');
  });
});
