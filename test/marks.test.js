import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY, button, choose, cycles, day, dayView, colour, icons, label, loadApp, message, savedLog, scrollToEnd } from './app.js';

describe('choosing a mark', () => {
  it.each([
    ['Ride', 'Dec 18, ride', 'orange', ['wheel'], { '2026-12-18': 'r' }],
    ['Lift', 'Dec 18, lift', 'blue', ['arm'], { '2026-12-18': 'l' }],
  ])('%s on a rest day saves it, shows it in the list and closes the day', async (choice, announced, shown, drawn, saved) => {
    await loadApp({ today: '2026-12-20' });

    choose('2026-12-18', choice);

    expect(dayView()).toBeNull();
    expect(label('2026-12-18')).toBe(announced);
    expect(colour('2026-12-18')).toBe(shown);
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
    expect(colour('2026-12-03')).toBeNull();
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

describe('an old day', () => {
  it('can be opened and marked, keeping the list and its place', async () => {
    await loadApp({ today: '2026-12-22' });
    for (let i = 0; i < 10 && !day('2024-02-29'); i++) scrollToEnd();
    const listed = cycles();
    window.scrollTo(0, 9000);

    day('2024-02-29').click();
    expect(dayView().title).toBe('Thu, Feb 29, 2024 · day 3 of 9');
    button('Ride').click();

    expect(label('2024-02-29')).toBe('Feb 29, 2024, ride');
    expect(savedLog()).toEqual({ '2024-02-29': 'r' });
    expect(document.activeElement).toBe(day('2024-02-29'));
    expect(cycles()).toEqual(listed);
    expect(window.scrollY).toBe(9000);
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
