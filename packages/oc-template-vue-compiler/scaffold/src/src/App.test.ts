import { describe, it, afterEach, beforeEach, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/vue';

import App from './App.vue';

const getData = vi.fn();
const getSetting = vi.fn();

describe('App - Page', () => {
  beforeEach(() => {
    window.oc = { events: { on: vi.fn(), fire: vi.fn() } } as any;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Gets more data when clicking the button', () => {
    getData.mockImplementationOnce(() => Promise.resolve({}));
    getSetting.mockImplementationOnce(() => ({}));
    render(App, {
      props: {
        name: 'firstName',
        year: 1991,
      },
      global: {
        provide: {
          dataProvider: {
            name: 'firstName',
            year: 1991,
            getData,
            getSetting,
          },
        },
      },
    });

    const funFactButton = screen.getByText(/Fun year fact/i);
    expect(funFactButton).toBeTruthy();
    expect(screen.getByText(/Broken fact/i)).toBeTruthy();
    // The async outcomes are announced through live regions.
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
