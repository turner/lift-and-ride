import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY, day, icons, label, loadApp, message, press, savedLog } from './app.js';

describe('tapping a day', () => {
  it('steps a rest day to a ride and saves it', async () => {
    await loadApp({ today: '2026-12-20' });

    day('2026-12-18').click();

    expect(label('2026-12-18')).toBe('Dec 18, ride');
    expect(icons('2026-12-18')).toEqual(['r']);
    expect(savedLog()).toEqual({ '2026-12-18': 'r' });
  });
});

describe('the legend', () => {
  it('names a ride and a lift, and says what tapping a day does', async () => {
    await loadApp({ today: '2026-12-20' });

    const items = [...document.querySelectorAll('footer .lg span')].map((s) => s.textContent);

    expect(items).toEqual(['Ride', 'Lift', 'Tap a day to cycle: ride, lift, rest']);
  });
});

describe('the saved log', () => {
  it('is shown when the app loads', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-03': 'l' } });

    expect(label('2026-12-03')).toBe('Dec 3, lift');
  });

  it('steps a marked day on through lift and back to rest', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-03': 'r', '2026-12-04': 'l' } });

    day('2026-12-03').click();
    expect(label('2026-12-03')).toBe('Dec 3, lift');
    expect(icons('2026-12-03')).toEqual(['l']);
    expect(savedLog()).toEqual({ '2026-12-03': 'l', '2026-12-04': 'l' });

    day('2026-12-03').click();
    expect(label('2026-12-03')).toBe('Dec 3, rest');
    expect(icons('2026-12-03')).toEqual([]);
    expect(savedLog()).toEqual({ '2026-12-04': 'l' });
  });

  it('starts empty in a fresh app, whatever an earlier test did', async () => {
    await loadApp({ today: '2026-12-20' });

    expect(label('2026-12-18')).toBe('Dec 18, rest');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('a save the browser refuses', () => {
  it('is reported, so the athlete knows to export', async () => {
    await loadApp({ today: '2026-12-20' });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });

    day('2026-12-18').click();

    expect(message()).toBe('Not saved: this browser is blocking storage or is out of space. Export to keep your marks.');
  });
});

describe('today', () => {
  it('is the pinned date', async () => {
    await loadApp({ today: '2027-01-05' });

    expect(document.querySelector('#grid .today').dataset.day).toBe('2027-01-05');
  });
});

describe('moving between blocks', () => {
  it('shows the next 36 days on Alt+ArrowRight and comes back on Alt+ArrowLeft', async () => {
    await loadApp({ today: '2026-12-20' });
    expect(day('2027-01-06')).toBeNull();

    press('ArrowRight', { altKey: true });
    expect(day('2027-01-06')).not.toBeNull();
    expect(day('2026-12-20')).toBeNull();

    press('ArrowLeft', { altKey: true });
    expect(label('2026-12-20')).toBe('Dec 20, rest');
  });
});
