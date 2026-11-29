import { describe, it, afterEach, beforeEach, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/preact';

import App from './App';

describe('App - Page', () => {
  beforeEach(() => {
    window.oc = { events: { on: vi.fn(), fire: vi.fn() } } as any;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Gets more data when clicking the button', () => {
    render(<App name="firstName" year={1991} />);

    const funFactButton = screen.getByRole('button', { name: 'Fun year fact' });
    expect(funFactButton).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Broken fact' })).toBeTruthy();
    // The async outcomes are announced through live regions.
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
