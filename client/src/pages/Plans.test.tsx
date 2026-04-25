import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

import Plans from './Plans';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function jsonRes(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

describe('<Plans />', () => {
  it('renders empty state when user has no plans', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ plans: [] })));

    render(
      <MemoryRouter>
        <Plans />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('plans-empty')).toBeInTheDocument();
    });
    expect(screen.getByTestId('plans-page')).toBeInTheDocument();
  });

  it('renders plan list with active badge when plans exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonRes({
          plans: [
            {
              id: 'p1',
              userId: 'u1',
              title: 'My plan',
              goal: 'strength',
              durationWeeks: 8,
              isActive: true,
              activatedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              days: [{ id: 'd1', planId: 'p1', dayIndex: 0, title: null, exercises: [] }],
            },
          ],
        }),
      ),
    );

    render(
      <MemoryRouter>
        <Plans />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('My plan')).toBeInTheDocument();
    });
    expect(screen.getByTestId('plans-list')).toBeInTheDocument();
    expect(screen.getByTestId('plan-active-badge-p1')).toBeInTheDocument();
  });
});
