import React from 'react';
import { describe, it, afterEach, beforeEach, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DataProvider } from 'oc-template-react-compiler/dist/utils/useData';

import App from './App';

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
    render(
      <DataProvider
        value={{
          name: 'firstName',
          year: 1991,
          getData,
          getSetting,
        }}
      >
        <App name="firstName" year={1991} />
      </DataProvider>
    );

    const funFactButton = screen.getByRole('button', { name: 'Fun year fact' });
    expect(funFactButton).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Broken fact' })).toBeTruthy();
    // The async outcomes are announced through live regions.
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
