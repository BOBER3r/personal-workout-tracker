import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

import History from './History';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('<History />', () => {
  it('renders workout cards from listWorkouts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        workouts: [
          {
            id: 'w1',
            userId: 'u1',
            date: new Date().toISOString(),
            title: 'Push',
            createdAt: '',
            updatedAt: '',
            exerciseCount: 2,
            totalSets: 5,
            totalVolume: 1200,
          },
          {
            id: 'w2',
            userId: 'u1',
            date: new Date(Date.now() - 86400000).toISOString(),
            title: null,
            createdAt: '',
            updatedAt: '',
            exerciseCount: 0,
            totalSets: 0,
            totalVolume: 0,
          },
        ],
      }),
    }));

    render(<MemoryRouter><History /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByTestId('history-card-w1')).toBeInTheDocument();
    });
    expect(screen.getByTestId('history-card-w2')).toBeInTheDocument();
  });

  it('shows empty state when no workouts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ workouts: [] }),
    }));

    render(<MemoryRouter><History /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByTestId('history-empty')).toBeInTheDocument();
    });
  });
});
