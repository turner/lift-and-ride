import { describe, expect, it, vi } from 'vitest';
import {
  STORAGE_KEY, blockStorage, button, choose, connect, connectView, announcement, loadApp, menuButton, message, pressEscape,
  reloadApp, savedLog, settled,
} from './app.js';
import { FakeGitHub } from './github.js';

const today = '2026-12-20';

describe('connecting', () => {
  it('makes this device’s log the shared log when there is none yet', async () => {
    const github = new FakeGitHub();
    await loadApp({ today, github, log: { '2026-12-01': 'r', '2026-12-03': 'l' } });

    const question = await connect();

    expect(question).toBeNull();
    expect(github.shared.log).toEqual({ '2026-12-01': 'r', '2026-12-03': 'l' });
    expect(connectView()).toBeNull();
  });

  it('replaces this device’s log with the shared log once confirmed', async () => {
    const github = new FakeGitHub({ log: { '2026-12-02': 'l', '2026-12-03': 'r' } });
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });

    const question = await connect();

    expect(question).toBe('Replace this device’s log (marked days: 1) with the shared log (marked days: 2)?');
    expect(savedLog()).toEqual({ '2026-12-02': 'l', '2026-12-03': 'r' });
    expect(announcement('2026-12-01')).toBe('Tue, Dec 1, rest');
    expect(announcement('2026-12-02')).toBe('Wed, Dec 2, lift');
    expect(github.shared.log).toEqual({ '2026-12-02': 'l', '2026-12-03': 'r' });
  });

  it('changes nothing when the athlete declines', async () => {
    const github = new FakeGitHub({ log: { '2026-12-02': 'l' } });
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });

    await connect(undefined, { answer: false });
    choose('2026-12-05', 'Ride');
    await settled();

    expect(savedLog()).toEqual({ '2026-12-01': 'r', '2026-12-05': 'r' });
    expect(github.writes).toBe(0);
  });

  it('asks first if another device created the shared log in the meantime', async () => {
    const github = new FakeGitHub();
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });
    github.beforeWrite = () => { github.shared = { log: { '2026-12-02': 'l' } }; };

    const question = await connect();

    expect(question).toMatch(/^Replace this device’s log/);
    expect(savedLog()).toEqual({ '2026-12-02': 'l' });
    expect(github.shared.log).toEqual({ '2026-12-02': 'l' });
  });

  it('does nothing if the view is closed before GitHub answers', async () => {
    const github = new FakeGitHub({ log: { '2026-12-02': 'l' } });
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });

    const connecting = connect();
    pressEscape();

    expect(await connecting).toBeNull();
    expect(savedLog()).toEqual({ '2026-12-01': 'r' });
    expect(connectView()).toBeNull();
  });

  it('can be cancelled while the shared log is being created', async () => {
    const github = new FakeGitHub();
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });
    github.beforeWrite = pressEscape;

    await connect();
    choose('2026-12-05', 'Ride');
    await settled();

    expect(github.text).toBeNull();
    expect(message()).toBe('');
  });

  it('can be cancelled', async () => {
    await loadApp({ today });
    menuButton().click();
    button('Connect…').click();
    expect(connectView()).toEqual({ error: '' });

    button('Cancel').click();

    expect(connectView()).toBeNull();
    expect(document.activeElement).toBe(menuButton());
  });

  it.each([
    ['a wrong key', 'github_pat_wrong', {}, /^GitHub refused that key/],
    ['a key with characters no key has', 'github_pat_“good”', {}, /^GitHub refused that key/],
    // GitHub answers 404 here, as it does when there is no log yet
    ['a key that can’t see the repo', undefined, { seesRepo: false }, /^GitHub refused that key/],
    ['no network', undefined, { online: false }, /^GitHub can’t be reached/],
    ['a shared log it can’t read', undefined, { text: '{"version":2,"log":{}}' }, /^The shared log can’t be read/],
  ])('explains %s and changes nothing', async (_, key, state, error) => {
    const github = Object.assign(new FakeGitHub(), state);
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });

    const question = await connect(key);

    expect(question).toBeNull();
    expect(connectView().error).toMatch(error);
    expect(message()).toBe('');
    expect(savedLog()).toEqual({ '2026-12-01': 'r' });
    expect(github.writes).toBe(0);
  });

  it('changes nothing when the browser refuses to save', async () => {
    const github = new FakeGitHub({ log: { '2026-12-02': 'l' } });
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });
    blockStorage();

    await connect();

    expect(connectView().error).toMatch(/^This browser is blocking storage/);
    expect(announcement('2026-12-01')).toBe('Tue, Dec 1, ride');
    expect(announcement('2026-12-02')).toBe('Wed, Dec 2, rest');
  });
});

describe('a new key on a connected device', () => {
  it('keeps marks waiting to be sent, without asking', async () => {
    const github = new FakeGitHub({ log: { '2026-12-02': 'l' } });
    await loadApp({ today, github });
    await connect();
    github.key = 'github_pat_renewed';
    choose('2026-12-05', 'Ride');
    await settled();
    expect(message()).toBe('Not syncing: your key has expired or was refused. Choose New key in the menu.');

    const question = await connect('github_pat_renewed');

    expect(question).toBeNull();
    expect(github.shared.log).toEqual({ '2026-12-02': 'l', '2026-12-05': 'r' });
    expect(message()).toBe('');
  });

  it('keeps the old key if the new one is refused', async () => {
    const github = new FakeGitHub();
    await loadApp({ today, github });
    await connect();

    await connect('github_pat_wrong');
    expect(connectView().error).toMatch(/^GitHub refused that key/);
    pressEscape();
    choose('2026-12-05', 'Ride');
    await settled();

    expect(github.shared.log).toEqual({ '2026-12-05': 'r' });
  });
});

describe('an app with no key', () => {
  it('works on its own log and never contacts GitHub', async () => {
    const github = new FakeGitHub();
    github.fetch = vi.fn(github.fetch);
    await loadApp({ today, github, log: { '2026-12-01': 'r' } });

    choose('2026-12-05', 'Lift');
    window.dispatchEvent(new Event('online'));
    await settled();
    await reloadApp({ today, github });

    expect(savedLog()).toEqual({ '2026-12-01': 'r', '2026-12-05': 'l' });
    expect(announcement('2026-12-05')).toBe('Sat, Dec 5, lift');
    expect(message()).toBe('');
    expect(github.fetch).not.toHaveBeenCalled();
  });

  it('loads a log saved in the original { start, log } shape', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ start: '2026-12-01', log: { '2026-12-05': 'r' } }));

    await reloadApp({ today });

    expect(announcement('2026-12-05')).toBe('Sat, Dec 5, ride');
  });
});
