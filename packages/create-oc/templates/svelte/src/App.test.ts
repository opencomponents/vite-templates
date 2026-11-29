import { describe, it, expect } from 'vitest';
import { render } from 'svelte/server';

import App from './App.svelte';

describe('App - Page', () => {
  it('renders the fun fact button', () => {
    const { body } = render(App, {
      props: {
        name: 'firstName',
        year: 1991,
      },
    });

    expect(body).toMatch(/Fun year fact/i);
    expect(body).toMatch(/Broken fact/i);
    // The async outcomes are announced through live regions.
    expect(body).toMatch(/role="status"/);
    expect(body).toMatch(/aria-live="polite"/);
    expect(body).toMatch(/role="alert"/);
  });
});
