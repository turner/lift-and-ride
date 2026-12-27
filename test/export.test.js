import { describe, expect, it } from 'vitest';
import { choose, exportFile, loadApp } from './app.js';

describe('export', () => {
  it('downloads the whole log in a file named with today’s date', async () => {
    const log = { '2026-12-01': 'r', '2026-12-03': 'l', '2026-11-02': 'r' };
    await loadApp({ today: '2026-12-20', log });

    const file = await exportFile();

    expect(file.name).toBe('lift-and-ride-2026-12-20.json');
    expect(JSON.parse(file.text)).toEqual({ version: 1, log });
  });

  it('holds only days and marks, whatever else is saved with them', async () => {
    await loadApp({ today: '2026-12-20', log: { '2026-12-01': 'r', '2026-12-02': 'l' } });
    choose('2026-12-02', 'Rest');
    choose('2026-12-03', 'Lift');

    const file = await exportFile();

    expect(JSON.parse(file.text)).toEqual({ version: 1, log: { '2026-12-01': 'r', '2026-12-03': 'l' } });
  });
});
