import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
});
