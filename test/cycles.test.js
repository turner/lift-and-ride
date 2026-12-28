import { describe, expect, it } from 'vitest';
import { cycles, day, headings, iconsIn, announcement, loadApp, scrollToEnd, scrollToTop } from './app.js';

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

  it('shows only its heading, its days’ labels and the icons of its marks', async () => {
    await loadApp({ today: '2026-12-22', log: { '2026-12-19': 'l', '2026-12-20': 'r' } });

    const [current] = document.querySelectorAll('#grid .cycle');

    // Rests and days after today have labels too
    expect([...current.children].map((el) => el.textContent)).toEqual([
      'Dec 19 – 27, 2026',
      'Sat 19', 'Sun 20', 'Mon 21', 'Tue 22', 'Wed 23', 'Thu 24', 'Fri 25', 'Sat 26', 'Sun 27',
    ]);
    expect(iconsIn(current)).toEqual(['arm', 'wheel']);
  });

  it('has each day announced once, its label and icon hidden from screen readers', async () => {
    await loadApp({ today: '2026-12-22', log: { '2026-12-19': 'r' } });

    expect(announcement('2026-12-19')).toBe('Sat, Dec 19, ride');
    const shown = [...day('2026-12-19').children];
    expect(shown.map((el) => el.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
  });
});
