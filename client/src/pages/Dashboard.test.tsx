import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

import Dashboard from './Dashboard';

afterEach(() => {
  vi.restoreAllMocks();
});

function jsonRes(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

describe('<Dashboard />', () => {
  it('renders greeting, CTA, and empty state when no data', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/volume')) return jsonRes({ series: [] });
      return jsonRes({ weeks: [] });
    }));

    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-empty')).toBeInTheDocument();
    });
    expect(screen.getByTestId('start-workout-cta')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-greeting')).toHaveTextContent('t@t.com');
  });

  it('renders charts when stats exist', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/volume')) {
        return jsonRes({ series: [{ date: '2026-04-20', volume: 500 }] });
      }
      return jsonRes({
        weeks: [
          {
            weekStart: '2026-04-20',
            workouts: 1,
            volume: 500,
            muscleGroupCounts: { chest: 1, back: 0, shoulders: 0, biceps: 0, triceps: 0, legs: 0, core: 0, other: 0 },
          },
        ],
      });
    }));

    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByTestId('chart-volume')).toBeInTheDocument();
    });
    expect(screen.getByTestId('chart-weekly')).toBeInTheDocument();
    expect(screen.getByTestId('chart-muscle')).toBeInTheDocument();
  });
});
