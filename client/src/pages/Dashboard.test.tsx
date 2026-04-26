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
      if (url.includes('/api/plans')) return jsonRes({ plans: [] });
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
      if (url.includes('/api/plans')) return jsonRes({ plans: [] });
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

  it('shows TodayWorkoutCard when active plan exists', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/volume')) return jsonRes({ series: [] });
      if (url.includes('/progress')) {
        return jsonRes({ completedSessions: 0, totalSessions: 8, currentDayIndex: 0, currentWeek: 1 });
      }
      if (url.includes('/api/plans')) {
        return jsonRes({
          plans: [
            {
              id: 'p1',
              userId: 'u1',
              title: 'My Strength Plan',
              goal: 'strength',
              durationWeeks: 8,
              isActive: true,
              activatedAt: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              days: [
                {
                  id: 'd1',
                  planId: 'p1',
                  dayIndex: 0,
                  title: 'Push Day',
                  exercises: [
                    { exerciseSlug: 'barbell-bench-press', sets: 4, reps: 8, restSeconds: 90 },
                  ],
                },
              ],
            },
          ],
        });
      }
      return jsonRes({ weeks: [] });
    }));

    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByTestId('today-workout-card')).toBeInTheDocument();
    });
  });
});
