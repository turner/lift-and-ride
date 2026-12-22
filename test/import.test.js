import { describe, expect, it, vi } from 'vitest';
import { choose, exported, importFile, label, loadApp, message, savedLog } from './app.js';

describe('import', () => {
  it('asks before replacing the log, counting marked days on each side', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r' } });

    const question = await importFile(exported({ '2026-12-02': 'l', '2026-12-03': 'r' }), { answer: false });

    expect(question).toBe('Replace your log (marked days: 1) with this file (marked days: 2)?');
  });

  it('replaces the whole log once confirmed', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r' } });

    await importFile(exported({ '2026-12-02': 'l', '2026-12-03': 'r' }));

    expect(savedLog()).toEqual({ '2026-12-02': 'l', '2026-12-03': 'r' });
    expect(label('2026-12-01')).toBe('Dec 1, rest');
    expect(label('2026-12-02')).toBe('Dec 2, lift');
    expect(message()).toBe('Imported. Marked days: 2.');
  });

  it('changes nothing when the athlete declines', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r' } });

    await importFile(exported({ '2026-12-02': 'l' }), { answer: false });

    expect(savedLog()).toEqual({ '2026-12-01': 'r' });
    expect(label('2026-12-01')).toBe('Dec 1, ride');
  });

  it('accepts the original { start, log } export shape', async () => {
    await loadApp({ today: '2026-12-20' });

    await importFile(JSON.stringify({ start: '2026-12-01', log: { '2026-12-05': 'r' } }));

    expect(savedLog()).toEqual({ '2026-12-05': 'r' });
  });

  it.each([
    ['not JSON', 'hello'],
    ['JSON without a log', '{"marks":{}}'],
    ['a log with an unknown mark', exported({ '2026-12-02': 'x' })],
    ['a log with a day marked both ride and lift', exported({ '2026-12-02': 'r', '2026-12-03': 'rl' })],
    ['a log with a day that does not exist', exported({ '2026-02-30': 'r' })],
    ['an export from a newer version', JSON.stringify({ version: 2, log: { '2026-12-02': 'r' } })],
  ])('rejects %s without asking or changing anything', async (_, text) => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r' } });

    const question = await importFile(text);

    expect(question).toBeNull();
    expect(message()).toBe('Import failed: that file isn’t a Lift & Ride export. Nothing was changed.');
    expect(savedLog()).toEqual({ '2026-12-01': 'r' });
    expect(label('2026-12-01')).toBe('Dec 1, ride');
  });

  describe('its message', () => {
    const wait = (ms) => vi.advanceTimersByTime(ms);
    const loadWithClock = async () => {
      await loadApp({ today: '2026-12-20' });
      vi.useFakeTimers({ now: Date.now(), toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    };

    it.each([
      ['a success', exported({ '2026-12-02': 'l' })],
      ['a rejection', 'hello'],
    ])('clears by itself after %s, uncovering the list', async (_, text) => {
      await loadWithClock();
      await importFile(text);

      wait(5000);
      expect(message()).not.toBe('');
      wait(6000);
      expect(message()).toBe('');
    });

    it('does not take a later failed save with it', async () => {
      await loadWithClock();
      await importFile('hello');
      vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
      choose('2026-12-18', 'Ride');

      wait(60000);

      expect(message()).toMatch(/^Not saved/);
    });
  });
});
