import { describe, it, expect } from 'vitest';
import { render } from '@remix-run/component/test';

import App from './App';

describe('App - Page', () => {
  it('renders the fun fact button', async () => {
    // Seed the initial data the same way server-side rendering does.
    (globalThis as any).__$$oc_initialData__ = {
      name: 'firstName',
      year: 1991,
    };
    try {
      const view = render(<App />);
      await view.act(() => {});
      expect(view.$('button')?.textContent).toMatch(/Fun year fact/i);
      expect(view.$('button:nth-of-type(2)')?.textContent).toMatch(
        /Broken fact/i
      );
      view.cleanup();
    } finally {
      delete (globalThis as any).__$$oc_initialData__;
    }
  });
});
