import { describe, expect, it, vi } from 'vitest';
import { button, loadApp } from './app.js';

describe('the title', () => {
  it('returns to today, at the top of the list', async () => {
    await loadApp({ today: '2026-12-20' });
    window.scrollTo(0, 900);

    button('Lift & Ride').click();

    await vi.waitFor(() => expect(window.scrollY).toBe(0));
  });
});
