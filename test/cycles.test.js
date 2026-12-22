import { describe, expect, it } from 'vitest';
import { choose, cycles, day, exported, headings, iconsIn, importFile, loadApp, totals } from './app.js';

const firstDays = () => cycles().map((days) => days[0]);

describe('the list of cycles', () => {
  it('runs from the cycle holding today back to the 1 Dec 2026 cycle, newest first', async () => {
    await loadApp({ today: '2027-01-08' });

    expect(firstDays()).toEqual(['2027-01-06', '2026-12-28', '2026-12-19', '2026-12-10', '2026-12-01']);
  });

  it('runs back to the cycle holding the earliest mark when that is before 1 Dec 2026', async () => {
    await loadApp({ today: '2026-12-10', log: { '2026-12-02': 'r', '2026-11-13': 'l' } });

    expect(firstDays()).toEqual(['2026-12-10', '2026-12-01', '2026-11-22', '2026-11-13']);
  });

  it('grows to hold marks imported from before 1 Dec 2026', async () => {
    await loadApp({ today: '2026-12-09' });
    expect(firstDays()).toEqual(['2026-12-01']);

    await importFile(exported({ '2026-11-21': 'r' }));

    expect(firstDays()).toEqual(['2026-12-01', '2026-11-22', '2026-11-13']);
  });

  it('shows no cycle after the current one, even when the log has later marks', async () => {
    await loadApp({ today: '2026-12-09', log: { '2026-12-10': 'r' } });

    expect(firstDays()).toEqual(['2026-12-01']);
  });

  it('still shows the cycle holding today when today is before 1 Dec 2026', async () => {
    await loadApp({ today: '2026-11-25' });

    expect(firstDays()).toEqual(['2026-11-22']);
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

    expect(firstDays()).toEqual(['2026-12-10', '2026-12-01']);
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

    expect(totals()).toEqual(['0 rides, 0 lifts', '0 rides, 2 lifts', '2 rides, 1 lifts']);
  });

  it('puts a wheel beside the ride count and an arm beside the lift count', async () => {
    await loadApp({ today: '2026-12-09', log: { '2026-12-01': 'r', '2026-12-05': 'r', '2026-12-09': 'l' } });

    const counts = [...document.querySelectorAll('#grid .tot > span')];

    expect(counts.map((s) => [iconsIn(s), s.textContent.trim()])).toEqual([[['wheel'], '2'], [['arm'], '1']]);
  });

  it('counts a mark as soon as it is made', async () => {
    await loadApp({ today: '2026-12-10' });

    choose('2026-12-09', 'Ride');

    expect(totals()).toEqual(['0 rides, 0 lifts', '1 rides, 0 lifts']);
  });
});
