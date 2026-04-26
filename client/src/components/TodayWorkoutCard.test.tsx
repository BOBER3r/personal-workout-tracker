import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

import { TodayWorkoutCard } from './TodayWorkoutCard';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function jsonRes(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

// A plan with 3 days activated 1 day ago (date-modulo → index 1 → "Day 2")
const PLAN_3_DAYS = {
  id: 'p1',
  userId: 'u1',
  title: 'Strength Plan',
  goal: 'strength',
  durationWeeks: 3,
  isActive: true,
  activatedAt: new Date(Date.now() - 86_400_000).toISOString(), // 1 day ago → daysSince=1 → index 1
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  days: [
    {
      id: 'd1',
      planId: 'p1',
      dayIndex: 0,
      title: 'Push Day',
      exercises: [{ exerciseSlug: 'squat', sets: 3, reps: 8, restSeconds: 90 }],
    },
    {
      id: 'd2',
      planId: 'p1',
      dayIndex: 1,
      title: 'Pull Day',
      exercises: [{ exerciseSlug: 'pull-up', sets: 3, reps: 10, restSeconds: 60 }],
    },
    {
      id: 'd3',
      planId: 'p1',
      dayIndex: 2,
      title: 'Leg Day',
      exercises: [{ exerciseSlug: 'deadlift', sets: 4, reps: 6, restSeconds: 120 }],
    },
  ],
};

// A plan with no days
const PLAN_NO_DAYS = {
  ...PLAN_3_DAYS,
  days: [],
};

describe('<TodayWorkoutCard />', () => {
  // Test 1: with completedSessions=0, falls back to date-modulo path
  // Plan activated 1 day ago, 3 days → daysSince=1, index=1 → "Day 2"
  it('falls back to date-modulo when progress.completedSessions is 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      jsonRes({ completedSessions: 0, totalSessions: 9, currentDayIndex: 2, currentWeek: 1 }),
    ));

    render(
      <MemoryRouter>
        <TodayWorkoutCard plan={PLAN_3_DAYS} />
      </MemoryRouter>,
    );

    // completedSessions=0 → falls back to date-modulo: daysSince=1 → index=1 → "Day 2"
    await waitFor(() => {
      expect(screen.getByTestId('today-workout-card')).toHaveTextContent('Day 2');
    });
  });

  // Test 2: with completedSessions>0, picks currentDayIndex from progress
  // currentDayIndex=2 → "Day 3"
  it('uses progress.currentDayIndex when completedSessions > 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      jsonRes({ completedSessions: 2, totalSessions: 9, currentDayIndex: 2, currentWeek: 1 }),
    ));

    render(
      <MemoryRouter>
        <TodayWorkoutCard plan={PLAN_3_DAYS} />
      </MemoryRouter>,
    );

    // completedSessions=2 > 0 → use currentDayIndex=2 → "Day 3"
    await waitFor(() => {
      expect(screen.getByTestId('today-workout-card')).toHaveTextContent('Day 3');
    });
  });

  // Test 3: Start button calls startPlanDay with the right dayIndex
  it('Start button calls POST /api/plans/:id/start with the correct dayIndex', async () => {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
      if ((options?.method === 'POST') && url.includes('/start')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            workout: {
              id: 'w-new',
              userId: 'u1',
              date: new Date().toISOString(),
              title: null,
              notes: null,
              planId: 'p1',
              planDayIndex: 2,
              completedAt: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              exercises: [],
            },
            skipped: [],
          }),
        } as Response;
      }
      // progress: completedSessions=2 → currentDayIndex=2
      return jsonRes({ completedSessions: 2, totalSessions: 9, currentDayIndex: 2, currentWeek: 1 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <TodayWorkoutCard plan={PLAN_3_DAYS} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('today-workout-start')).toBeInTheDocument();
    });

    screen.getByTestId('today-workout-start').click();

    await waitFor(() => {
      const startCall = fetchMock.mock.calls.find(
        (args) => (args[0] as string).includes('/start') && (args[1] as RequestInit | undefined)?.method === 'POST',
      );
      expect(startCall).toBeDefined();
      const body = JSON.parse((startCall![1] as RequestInit).body as string) as { dayIndex: number };
      expect(body.dayIndex).toBe(2);
    });
  });

  // Test 4: does NOT render when plan has no days
  it('does not render when plan has no days', () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      jsonRes({ completedSessions: 0, totalSessions: 0, currentDayIndex: 0, currentWeek: 1 }),
    ));

    const { container } = render(
      <MemoryRouter>
        <TodayWorkoutCard plan={PLAN_NO_DAYS} />
      </MemoryRouter>,
    );

    expect(container.firstChild).toBeNull();
  });
});
