import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportFile, loadApp } from './app.js';

afterEach(() => vi.useRealTimers());

describe('export', () => {
  it('downloads the whole log in a file named with today’s date', async () => {
    const log = { '2026-12-01': 'r', '2026-12-03': 'l', '2026-11-02': 'r' };
    await loadApp({ today: '2026-12-20', log });

    const file = await exportFile();

    expect(file.name).toBe('lift-and-ride-2026-12-20.json');
    expect(JSON.parse(file.text)).toEqual({ version: 1, log });
  });
});
