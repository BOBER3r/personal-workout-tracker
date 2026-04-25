import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Library from './Library';

describe('<Library />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders search input and filter selects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], page: 1, pageSize: 24, total: 0 }),
    }));

    render(
      <MemoryRouter>
        <Library />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('library-search')).toBeInTheDocument();
    expect(screen.getByTestId('library-muscle')).toBeInTheDocument();
    expect(screen.getByTestId('library-equipment')).toBeInTheDocument();

    // Wait for the async fetch to settle so the loading→empty transition
    // happens inside act(), eliminating the React 18 act() warning.
    await waitFor(() => {
      expect(screen.getByTestId('library-empty')).toBeInTheDocument();
    });
  });
});
