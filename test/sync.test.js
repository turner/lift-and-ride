import { describe, expect, it, vi } from 'vitest';
import {
  STORAGE_KEY, blockStorage, choose, connect, day, exportFile, announcement, loadApp, message, reloadApp, savedLog, settled,
} from './app.js';
import { FakeGitHub, KEY } from './github.js';

const today = '2026-12-20'; // tests run at noon
const EARLIER = '2026-12-19T08:00:00.000Z';
const LATER = '2026-12-22T08:00:00.000Z';

// A connected device, and the GitHub it shares its log through.
async function connected(shared = { log: {} }) {
  const github = new FakeGitHub(shared);
  await loadApp({ today, github });
  await connect();
  return github;
}

const returnToApp = () => document.dispatchEvent(new Event('visibilitychange'));
const networkBack = (github) => {
  github.online = true;
  window.dispatchEvent(new Event('online'));
};

describe('a mark on a connected device', () => {
  it('is saved at once, then sent', async () => {
    const github = await connected();

    choose('2026-12-18', 'Ride');
    expect(savedLog()).toEqual({ '2026-12-18': 'r' });
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
  });

  it('waits without a message while offline, and is sent when the network returns', async () => {
    const github = await connected();
    github.online = false;

    choose('2026-12-18', 'Ride');
    await settled();
    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, ride');
    expect(message()).toBe('');
    networkBack(github);
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
  });

  it('is sent later even if the app was closed while offline', async () => {
    const github = await connected();
    github.online = false;
    choose('2026-12-18', 'Ride');
    await settled();

    github.online = true;
    await reloadApp({ today: '2026-12-21', github });

    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
  });

  it('is sent when it was made while another was being sent', async () => {
    const github = await connected();
    github.beforeWrite = () => choose('2026-12-19', 'Lift');

    choose('2026-12-18', 'Ride');
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-18': 'r', '2026-12-19': 'l' });
  });

  it('is sent when the network returns just as a check fails', async () => {
    const github = await connected();
    github.online = false;

    choose('2026-12-18', 'Ride');
    networkBack(github);
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
  });
});

describe('a mark from another device', () => {
  it.each([
    ['the app opens', (github) => reloadApp({ today, github })],
    ['the athlete returns to it', returnToApp],
    ['the athlete returns from another window', () => window.dispatchEvent(new Event('focus'))],
    ['the network comes back', networkBack],
  ])('appears when %s, and nothing is written', async (_, happen) => {
    const github = await connected();
    github.shared = { log: { '2026-12-18': 'l' }, changed: { '2026-12-18': EARLIER } };

    await happen(github);
    await settled();

    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, lift');
    expect(savedLog()).toEqual({ '2026-12-18': 'l' });
    expect(github.writes).toBe(0);
  });

  it('leaves focus on the day that had it', async () => {
    const github = await connected();
    day('2026-12-15').focus();
    github.shared = { log: { '2026-12-18': 'l' } };

    returnToApp();
    await settled();

    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, lift');
    expect(document.activeElement).toBe(day('2026-12-15'));
  });
});

describe('a check asked for during another', () => {
  it('finds a mark that arrived since', async () => {
    const github = await connected();
    github.afterRead = () => {
      github.shared = { log: { '2026-12-18': 'l' }, changed: { '2026-12-18': EARLIER } };
      returnToApp();
    };

    returnToApp();
    await settled();

    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, lift');
  });
});

describe('changes on both devices', () => {
  // This device changes a day while offline; the other changes the shared log.
  async function bothChange(choice, shared) {
    const github = await connected({ log: { '2026-12-18': 'l' } });
    github.online = false;
    choose('2026-12-18', choice);
    await settled();
    github.shared = shared;
    networkBack(github);
    await settled();
    return github;
  }

  it('to different days are all kept', async () => {
    const github = await bothChange('Ride', {
      log: { '2026-12-18': 'l', '2026-12-10': 'r' }, changed: { '2026-12-10': EARLIER },
    });

    expect(savedLog()).toEqual({ '2026-12-10': 'r', '2026-12-18': 'r' });
    expect(github.shared.log).toEqual({ '2026-12-10': 'r', '2026-12-18': 'r' });
  });

  it.each([
    ['this device’s mark, when later', 'Ride', { log: { '2026-12-18': 'l' }, changed: { '2026-12-18': EARLIER } }, 'r'],
    ['the other device’s mark, when later', 'Ride', { log: { '2026-12-18': 'l' }, changed: { '2026-12-18': LATER } }, 'l'],
    ['this device’s clearing, when later', 'Rest', { log: { '2026-12-18': 'r' }, changed: { '2026-12-18': EARLIER } }, undefined],
    ['the other device’s clearing, when later', 'Ride', { log: {}, changed: { '2026-12-18': LATER } }, undefined],
  ])('to the same day keep %s', async (_, choice, shared, winner) => {
    const github = await bothChange(choice, shared);

    expect(savedLog()['2026-12-18']).toBe(winner);
    expect(github.shared.log['2026-12-18']).toBe(winner);
  });

  it('are merged when the shared log changes just before a write', async () => {
    const github = await connected();
    github.beforeWrite = () => {
      github.shared = { log: { '2026-12-10': 'l' }, changed: { '2026-12-10': EARLIER } };
    };

    choose('2026-12-18', 'Ride');
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-10': 'l', '2026-12-18': 'r' });
    expect(announcement('2026-12-10')).toBe('Thu, Dec 10, lift');
    expect(message()).toBe('');
  });

  it('let the athlete replace a mark made by a clock running ahead', async () => {
    const github = await connected({ log: { '2026-12-18': 'l' }, changed: { '2026-12-18': LATER } });

    choose('2026-12-18', 'Ride');
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, ride');
  });
});

describe('a cleared day', () => {
  it('stays cleared when a device still holds its old, undated mark', async () => {
    // This device last synced when the day was marked
    const github = await connected({ log: { '2026-12-18': 'r' } });
    github.shared = { log: {}, changed: { '2026-12-18': EARLIER } };

    returnToApp();
    await settled();

    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, rest');
    expect(github.shared.log).toEqual({});
  });

  it('is remembered in the shared log', async () => {
    const github = await connected({ log: { '2026-12-18': 'r' } });

    choose('2026-12-18', 'Rest');
    await settled();

    expect(github.shared.log).toEqual({});
    expect(Object.keys(github.shared.changed)).toEqual(['2026-12-18']);
  });
});

describe('the message on the main screen', () => {
  const EXPIRED = 'Not syncing: your key has expired or was refused. Choose New key in the menu.';

  it('says when the key no longer works, until it does', async () => {
    const github = await connected();
    github.key = 'another';
    choose('2026-12-18', 'Ride');
    await settled();
    expect(message()).toBe(EXPIRED);

    // Going offline doesn't solve it
    github.online = false;
    returnToApp();
    await settled();
    expect(message()).toBe(EXPIRED);

    github.key = KEY;
    networkBack(github);
    await settled();
    expect(message()).toBe('');
    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
  });

  it.each([
    ['may not use the repo', { status: 403 }, EXPIRED],
    ['has asked too often', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }, ''],
    ['finds GitHub broken', { status: 503 }, ''],
  ])('when the key %s', async (_, failure, expected) => {
    const github = await connected();
    github.failure = failure;

    returnToApp();
    await settled();

    expect(message()).toBe(expected);
  });

  it('says when the shared log can’t be read, and leaves it alone', async () => {
    const github = await connected();
    github.put('{"version":2,"log":{}}');

    choose('2026-12-18', 'Ride');
    await settled();

    expect(message()).toMatch(/^Not syncing: the shared log can’t be read/);
    expect(github.text).toBe('{"version":2,"log":{}}');
    expect(savedLog()).toEqual({ '2026-12-18': 'r' });
  });
});

describe('the key', () => {
  it('never appears in an export, the shared log or the saved log', async () => {
    const github = await connected();
    choose('2026-12-18', 'Ride');
    await settled();

    const file = await exportFile();

    expect(file.text).not.toContain(KEY);
    expect(github.text).not.toContain(KEY);
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain(KEY);
  });
});

describe('another tab of the same browser', () => {
  it('has its marks shown, and not overwritten', async () => {
    const github = await connected();
    github.online = false;
    const other = JSON.stringify({ version: 1, log: { '2026-12-10': 'l' }, changed: { '2026-12-10': EARLIER } });
    localStorage.setItem(STORAGE_KEY, other);
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: other }));
    expect(announcement('2026-12-10')).toBe('Thu, Dec 10, lift');

    choose('2026-12-18', 'Ride');
    await settled();

    expect(savedLog()).toEqual({ '2026-12-10': 'l', '2026-12-18': 'r' });
  });

  // Browsers don't tell a page in the back/forward cache, or tell it late
  it('does not lose its marks when this one was never told of them', async () => {
    const github = await connected();
    github.online = false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, log: { '2026-12-10': 'l' }, changed: { '2026-12-10': EARLIER },
    }));

    choose('2026-12-18', 'Ride');
    await settled();

    expect(savedLog()).toEqual({ '2026-12-10': 'l', '2026-12-18': 'r' });
    expect(announcement('2026-12-10')).toBe('Thu, Dec 10, lift');
  });

  it('can connect without this one bringing back the log that was replaced', async () => {
    const github = await connected({ log: { '2026-12-02': 'l' } });
    const afterConnecting = Object.entries({ ...localStorage });
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });
    for (const [key, value] of afterConnecting) localStorage.setItem(key, value);

    returnToApp();
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-02': 'l' });
    expect(announcement('2026-12-01')).toBe('Tue, Dec 1, rest');
    expect(announcement('2026-12-02')).toBe('Wed, Dec 2, lift');
  });
});

describe('a mark the browser refuses to save', () => {
  it('is still sent', async () => {
    const github = await connected();
    blockStorage();

    choose('2026-12-18', 'Ride');
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-18': 'r' });
    expect(announcement('2026-12-18')).toBe('Fri, Dec 18, ride');
    expect(message()).toMatch(/^Not saved/);
  });
});
