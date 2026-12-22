import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY, choose, day, dayView, fill, icons, iconsIn, label, loadApp, message, savedLog } from './app.js';

describe('choosing a mark', () => {
  it.each([
    ['Ride', 'Dec 18, ride', 'orange', ['wheel'], { '2026-12-18': 'r' }],
    ['Lift', 'Dec 18, lift', 'blue', ['plate'], { '2026-12-18': 'l' }],
  ])('%s on a rest day saves it, shows it in the list and closes the day', async (choice, announced, colour, drawn, saved) => {
    await loadApp({ today: '2026-12-20' });

    choose('2026-12-18', choice);

    expect(dayView()).toBeNull();
    expect(label('2026-12-18')).toBe(announced);
    expect(fill('2026-12-18')).toBe(colour);
    expect(icons('2026-12-18')).toEqual(drawn);
    expect(savedLog()).toEqual(saved);
    expect(document.activeElement).toBe(day('2026-12-18'));
  });

  it('replaces the mark a day already has', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-03': 'r', '2026-12-04': 'l' } });

    choose('2026-12-03', 'Lift');

    expect(label('2026-12-03')).toBe('Dec 3, lift');
    expect(savedLog()).toEqual({ '2026-12-03': 'l', '2026-12-04': 'l' });
  });

  it('Rest clears the mark', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-03': 'r', '2026-12-04': 'l' } });

    choose('2026-12-03', 'Rest');

    expect(dayView()).toBeNull();
    expect(label('2026-12-03')).toBe('Dec 3, rest');
    expect(fill('2026-12-03')).toBeNull();
    expect(icons('2026-12-03')).toEqual([]);
    expect(savedLog()).toEqual({ '2026-12-04': 'l' });
  });

  it('keeps the mark when the current one is chosen again', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-03': 'r' } });

    choose('2026-12-03', 'Ride');

    expect(dayView()).toBeNull();
    expect(savedLog()).toEqual({ '2026-12-03': 'r' });
  });
});

describe('the legend', () => {
  it('shows the wheel for a ride and the plate for a lift', async () => {
    await loadApp({ today: '2026-12-20' });

    const [ride, lift] = document.querySelectorAll('footer .lg span');

    expect(iconsIn(ride)).toEqual(['wheel']);
    expect(iconsIn(lift)).toEqual(['plate']);
  });

  it('names a ride and a lift, and says what tapping a day does', async () => {
    await loadApp({ today: '2026-12-20' });

    const items = [...document.querySelectorAll('footer .lg span')].map((s) => s.textContent);

    expect(items).toEqual(['Ride', 'Lift', 'Tap a day to open it']);
  });
});

describe('the saved log', () => {
  it('is shown when the app loads', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-03': 'l' } });

    expect(label('2026-12-03')).toBe('Dec 3, lift');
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

    choose('2026-12-18', 'Ride');

    expect(dayView()).toBeNull();
    expect(message()).toBe('Not saved: this browser is blocking storage or is out of space. Export to keep your marks.');
  });
});

describe('today', () => {
  it('is the pinned date', async () => {
    await loadApp({ today: '2027-01-05' });

    expect(document.querySelector('#grid .today').dataset.day).toBe('2027-01-05');
  });
});
