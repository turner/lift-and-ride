import { describe, expect, it, vi } from 'vitest';
import { button, headings, loadApp, scrollToEnd, scrollToTop } from './app.js';

describe('the title', () => {
  it('returns to today, at the top of the list', async () => {
    await loadApp({ today: '2026-12-20' });
    window.scrollTo(0, 900);

    button('Lift & Ride').click();

    await vi.waitFor(() => expect(window.scrollY).toBe(0));
  });
});

// Whether the button is also limited to narrow screens is up to the styles, which tests don't load.
describe('the Today button', () => {
  const offered = () => !button('Today').hidden;

  it('is offered only while the current cycle is out of view', async () => {
    await loadApp({ today: '2026-12-22' });
    expect(offered()).toBe(false);

    scrollToEnd();
    expect(offered()).toBe(true);

    scrollToTop();
    expect(offered()).toBe(false);
  });

  it('returns to the current cycle, taking focus with it', async () => {
    await loadApp({ today: '2026-12-22' });
    window.scrollTo(0, 900);
    scrollToEnd();

    button('Today').click();

    await vi.waitFor(() => expect(window.scrollY).toBe(0));
    expect(document.activeElement.textContent).toBe(headings()[0]);
  });
});
