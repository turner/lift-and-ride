import { describe, expect, it } from 'vitest';
import { button, choose, cycles, day, dayView, colour, icons, iconsIn, announcement, loadApp, pressEscape, savedLog, tap, tapOutside } from './app.js';

describe('tapping a day', () => {
  it('opens it, showing its date, day of cycle and current mark, and changes nothing', async () => {
    await loadApp({ today: '2026-12-22', log: { '2026-12-20': 'l' } });
    expect(dayView()).toBeNull();

    day('2026-12-20').click();

    expect(dayView()).toEqual({
      title: 'Sun, Dec 20 · day 2 of 9',
      choices: ['Ride', 'Lift', 'Rest'],
      current: ['Lift'],
    });
    expect(announcement('2026-12-20')).toBe('Sun, Dec 20, lift');
    expect(savedLog()).toEqual({ '2026-12-20': 'l' });
  });
});

describe('the choices in the day view', () => {
  it('show the icon each mark has in the list', async () => {
    await loadApp({ today: '2026-12-22' });

    day('2026-12-20').click();

    expect(['Ride', 'Lift', 'Rest'].map((name) => iconsIn(button(name)))).toEqual([['wheel'], ['arm'], []]);
  });
});

describe('the date in the day view', () => {
  it.each([
    // The first and last days of a cycle, and the first of the next
    ['2026-12-10', 'Thu, Dec 10 · day 1 of 9'],
    ['2026-12-18', 'Fri, Dec 18 · day 9 of 9'],
    ['2026-12-19', 'Sat, Dec 19 · day 1 of 9'],
    // Before the day cycles are counted from
    ['2026-11-30', 'Mon, Nov 30 · day 9 of 9'],
    ['2026-11-22', 'Sun, Nov 22 · day 1 of 9'],
    // Today
    ['2026-12-22', 'Tue, Dec 22 · day 4 of 9'],
  ])('%s reads %s', async (iso, title) => {
    await loadApp({ today: '2026-12-22', log: { '2026-11-22': 'r' } });

    day(iso).click();

    expect(dayView().title).toBe(title);
  });

  it('includes the year only when it is not the current year', async () => {
    await loadApp({ today: '2027-01-05' });

    day('2026-12-31').click();
    expect(dayView().title).toBe('Thu, Dec 31, 2026 · day 4 of 9');
    pressEscape();

    day('2027-01-01').click();
    expect(dayView().title).toBe('Fri, Jan 1 · day 5 of 9');
  });
});

describe('focus in the day view', () => {
  it('starts at the date, not on a choice', async () => {
    await loadApp({ today: '2026-12-22' });

    day('2026-12-20').click();

    expect(document.activeElement.textContent).toBe('Sun, Dec 20 · day 2 of 9');
  });
});

describe('dismissing the day view', () => {
  it.each([
    ['pressing Escape', pressEscape],
    ['tapping outside', tapOutside],
  ])('by %s changes nothing and returns focus to the day', async (_, dismiss) => {
    await loadApp({ today: '2026-12-22', log: { '2026-12-20': 'l' } });
    choose('2026-12-19', 'Ride'); // an earlier choice must not carry over

    day('2026-12-20').click();
    dismiss();

    expect(dayView()).toBeNull();
    expect(announcement('2026-12-20')).toBe('Sun, Dec 20, lift');
    expect(savedLog()).toEqual({ '2026-12-19': 'r', '2026-12-20': 'l' });
    expect(document.activeElement).toBe(day('2026-12-20'));
  });

  it('does not happen on a tap inside it that misses the choices', async () => {
    await loadApp({ today: '2026-12-22' });

    day('2026-12-20').click();
    document.querySelector('dialog h2').click();

    expect(dayView()).not.toBeNull();
  });
});

describe('days after today', () => {
  it('cannot be opened, and are announced as such', async () => {
    await loadApp({ today: '2026-12-22' });
    const after = cycles()[0].filter((iso) => iso > '2026-12-22');
    expect(after).toHaveLength(5);

    for (const iso of after) {
      day(iso).click();
      expect(dayView()).toBeNull();
      expect(day(iso).disabled).toBe(true);
    }
    expect(announcement('2026-12-23')).toBe('Wed, Dec 23, not yet');
    expect(day('2026-12-22').disabled).toBe(false);
  });

  it('show no mark, even when the log has one', async () => {
    await loadApp({ today: '2026-12-22', log: { '2026-12-21': 'r', '2026-12-23': 'r' } });

    expect(announcement('2026-12-23')).toBe('Wed, Dec 23, not yet');
    expect(colour('2026-12-23')).toBeNull();
    expect(icons('2026-12-23')).toEqual([]);
    expect(savedLog()).toEqual({ '2026-12-21': 'r', '2026-12-23': 'r' });
  });
});

// An iPhone may report a tap on the backdrop as a click with no pointerdown.
describe('a tap outside the open day', () => {
  it('still closes it after its title is tapped', async () => {
    await loadApp({ today: '2026-12-20' });
    day('2026-12-18').click();
    tap(document.getElementById('day-title'));

    tapOutside();

    expect(dayView()).toBeNull();
  });
});
