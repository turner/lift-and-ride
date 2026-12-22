import { describe, expect, it } from 'vitest';
import { choose, cycles, day, exported, headings, iconsIn, importFile, loadApp, scrollToEnd, scrollToTop, totals } from './app.js';

const firstDays = () => cycles().map((days) => days[0]);

describe('the list of cycles', () => {
  it('starts with the cycle holding today and runs back past 1 Dec 2026, newest first', async () => {
    await loadApp({ today: '2026-12-22' });

    expect(firstDays().slice(0, 5)).toEqual(['2026-12-19', '2026-12-10', '2026-12-01', '2026-11-22', '2026-11-13']);
  });

  it('keeps adding earlier cycles as the athlete scrolls down, without gaps or overlaps', async () => {
    await loadApp({ today: '2026-12-22' });

    for (let i = 0; i < 10; i++) {
      const before = cycles();
      scrollToEnd();
      expect(cycles().length).toBeGreaterThan(before.length);
      expect(cycles().slice(0, before.length)).toEqual(before);
    }

    // Oldest day first
    const days = cycles().reverse().flat();
    const gaps = days.slice(1).map((d, i) => (Date.parse(d) - Date.parse(days[i])) / 864e5);
    expect(new Set(gaps)).toEqual(new Set([1]));
    expect(cycles().every((c) => c.length === 9)).toBe(true);
    // 81 cycles, or 729 days, before 1 Dec 2026
    expect(firstDays()).toContain('2024-12-02');
  });

  it('adds nothing while the athlete stays at the top', async () => {
    await loadApp({ today: '2026-12-22' });
    const before = cycles();

    scrollToTop();

    expect(cycles()).toEqual(before);
  });

  it('shows no cycle after the current one, even when the log has later marks', async () => {
    await loadApp({ today: '2026-12-09', log: { '2026-12-10': 'r' } });

    expect(firstDays()[0]).toBe('2026-12-01');
  });

  it('still starts with the cycle holding today when today is before 1 Dec 2026', async () => {
    await loadApp({ today: '2026-11-25' });

    expect(firstDays()[0]).toBe('2026-11-22');
  });
});

describe('totals', () => {
  // Today's cycle, then those starting 10 Dec, 1 Dec, 22 Nov and 13 Nov
  const newest = () => totals().slice(0, 5);
  const none = '0 rides, 0 lifts';

  it('are absent from every cycle while the log is empty', async () => {
    await loadApp({ today: '2026-12-22' });
    scrollToEnd();

    expect(totals().every((t) => t === null)).toBe(true);
  });

  it('show from the cycle holding the earliest mark on, as zeros for a cycle of rest', async () => {
    await loadApp({ today: '2026-12-22', log: { '2026-11-30': 'l', '2026-12-10': 'r' } });
    scrollToEnd();

    expect(newest()).toEqual([none, '1 rides, 0 lifts', none, '0 rides, 1 lifts', null]);
    expect(totals().slice(5).every((t) => t === null)).toBe(true);
  });

  it('follow the earliest mark as it is made, cleared or imported', async () => {
    await loadApp({ today: '2026-12-22', log: { '2026-12-10': 'r' } });
    expect(newest()).toEqual([none, '1 rides, 0 lifts', null, null, null]);

    choose('2026-11-22', 'Lift');
    expect(newest()).toEqual([none, '1 rides, 0 lifts', none, '0 rides, 1 lifts', null]);

    choose('2026-11-22', 'Rest');
    expect(newest()).toEqual([none, '1 rides, 0 lifts', null, null, null]);

    await importFile(exported({ '2026-12-01': 'r' }));
    expect(newest()).toEqual([none, none, '1 rides, 0 lifts', null, null]);
  });
});

describe('a cycle', () => {
  it('is one row of nine consecutive days', async () => {
    await loadApp({ today: '2027-01-05' });

    expect(cycles()[0]).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01',
      '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05',
    ]);
  });

  it('gives way to the next on the tenth day', async () => {
    await loadApp({ today: '2026-12-10' });

    expect(firstDays().slice(0, 2)).toEqual(['2026-12-10', '2026-12-01']);
  });

  it.each([
    ['within one month', '2026-12-20', 'Dec 19 – 27, 2026'],
    ['across two months', '2027-01-25', 'Jan 24 – Feb 1, 2027'],
    ['across two years', '2027-01-05', 'Dec 28, 2026 – Jan 5, 2027'],
  ])('%s is headed by its dates', async (_, today, heading) => {
    await loadApp({ today });

    expect(headings()[0]).toBe(heading);
    expect(headings()).toHaveLength(cycles().length);
  });

  it('shows only the date number in its squares, even on the first of a month', async () => {
    await loadApp({ today: '2027-01-05' });

    expect(day('2026-12-28').textContent).toBe('28');
    expect(day('2027-01-01').textContent).toBe('1');
  });

  it('shows its own ride and lift totals', async () => {
    await loadApp({
      today: '2026-12-20',
      log: { '2026-12-01': 'r', '2026-12-05': 'r', '2026-12-09': 'l', '2026-12-10': 'l', '2026-12-18': 'l' },
    });

    expect(totals().slice(0, 3)).toEqual(['0 rides, 0 lifts', '0 rides, 2 lifts', '2 rides, 1 lifts']);
  });

  it('puts a wheel beside the ride count and an arm beside the lift count', async () => {
    await loadApp({ today: '2026-12-09', log: { '2026-12-01': 'r', '2026-12-05': 'r', '2026-12-09': 'l' } });

    const counts = [...document.querySelector('#grid .cycle').querySelectorAll('.tot > span')];

    expect(counts.map((s) => [iconsIn(s), s.textContent.trim()])).toEqual([[['wheel'], '2'], [['arm'], '1']]);
  });

  it('counts a mark as soon as it is made', async () => {
    await loadApp({ today: '2026-12-10' });

    choose('2026-12-09', 'Ride');

    expect(totals().slice(0, 2)).toEqual(['0 rides, 0 lifts', '1 rides, 0 lifts']);
  });
});
