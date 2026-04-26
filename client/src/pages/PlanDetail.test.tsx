import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

import PlanDetail from './PlanDetail';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function jsonRes(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

const PLAN = {
  id: 'p1',
  userId: 'u1',
  title: 'Test Strength Plan',
  goal: 'strength',
  durationWeeks: 8,
  isActive: false,
  activatedAt: null,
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
};

const ACTIVE_PLAN = {
  ...PLAN,
  isActive: true,
  activatedAt: new Date().toISOString(),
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
    {
      id: 'd2',
      planId: 'p1',
      dayIndex: 1,
      title: 'Pull Day',
      exercises: [
        { exerciseSlug: 'pull-up', sets: 3, reps: 10, restSeconds: 60 },
      ],
    },
  ],
};

const MOCK_PROGRESS = {
  completedSessions: 6,
  totalSessions: 9,
  currentDayIndex: 0,
  currentWeek: 3,
};

describe('<PlanDetail />', () => {
  it('renders plan title and days', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ plan: PLAN })));

    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:id" element={<PlanDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Test Strength Plan')).toBeInTheDocument();
    });
    expect(screen.getByTestId('plan-detail-page')).toBeInTheDocument();
    expect(screen.getByTestId('plan-day-0')).toBeInTheDocument();
  });

  it('renders the Activate button when plan is not active', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ plan: PLAN })));

    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:id" element={<PlanDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('plan-activate')).toBeInTheDocument();
    });
    expect(screen.getByTestId('plan-delete')).toBeInTheDocument();
  });

  it('renders Start Day buttons for every day when plan.isActive=true', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/progress')) return jsonRes(MOCK_PROGRESS);
      return jsonRes({ plan: ACTIVE_PLAN });
    }));

    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:id" element={<PlanDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('plan-day-start-0')).toBeInTheDocument();
    });
    expect(screen.getByTestId('plan-day-start-1')).toBeInTheDocument();
  });

  it('does NOT render Start Day buttons when plan.isActive=false', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ plan: PLAN })));

    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:id" element={<PlanDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Test Strength Plan')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('plan-day-start-0')).not.toBeInTheDocument();
  });

  it('progress bar renders with correct ARIA attributes (valuenow=6, valuemax=9)', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/progress')) return jsonRes(MOCK_PROGRESS);
      return jsonRes({ plan: ACTIVE_PLAN });
    }));

    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:id" element={<PlanDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '9');
    expect(bar).toHaveAttribute('aria-valuenow', '6');
  });

  it('clicking Start Day 1 button calls POST /api/plans/:id/start with dayIndex=0', async () => {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
      if (url.includes('/progress')) return jsonRes(MOCK_PROGRESS);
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
              planDayIndex: 0,
              completedAt: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              exercises: [],
            },
            skipped: [],
          }),
        } as Response;
      }
      return jsonRes({ plan: ACTIVE_PLAN });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:id" element={<PlanDetail />} />
          <Route path="/session/:id" element={<div data-testid="session-page" />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('plan-day-start-0')).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByTestId('plan-day-start-0'));

    await waitFor(() => {
      const startCall = fetchMock.mock.calls.find(
        (args) => (args[0] as string).includes('/start') && (args[1] as RequestInit | undefined)?.method === 'POST',
      );
      expect(startCall).toBeDefined();
      const body = JSON.parse((startCall![1] as RequestInit).body as string) as { dayIndex: number };
      expect(body.dayIndex).toBe(0);
    });

    // After successful start, should navigate to /session/w-new
    await waitFor(() => {
      expect(screen.getByTestId('session-page')).toBeInTheDocument();
    });
  });
});
