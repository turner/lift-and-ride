import { describe, expect, it } from 'vitest';
import { exportFile, loadApp } from './app.js';

describe('export', () => {
  it('downloads the whole log in a file named with today’s date', async () => {
    const log = { '2026-12-01': 'r', '2026-12-03': 'l', '2026-11-02': 'r' };
    await loadApp({ today: '2026-12-20', log });

    const file = await exportFile();

    expect(file.name).toBe('lift-and-ride-2026-12-20.json');
    expect(JSON.parse(file.text)).toEqual({ version: 1, log });
  });

  it('leaves the last-export date out of the file', async () => {
    const log = { '2026-12-01': 'r' };
    await loadApp({ today: '2026-12-20', log });
    await exportFile();

    const second = await exportFile();

    expect(JSON.parse(second.text)).toEqual({ version: 1, log });
  });
});
