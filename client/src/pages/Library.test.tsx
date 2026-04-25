import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Library from './Library';

describe('<Library />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders search input and filter selects', () => {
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
  });
});
