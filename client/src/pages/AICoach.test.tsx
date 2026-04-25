import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

// Mock useAuth so AICoach renders without an actual auth context.
vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

import AICoach from './AICoach';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function jsonRes(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

describe('<AICoach />', () => {
  it('renders the form with default state', () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({})));
    render(<MemoryRouter><AICoach /></MemoryRouter>);
    expect(screen.getByTestId('coach-page')).toBeInTheDocument();
    expect(screen.getByTestId('coach-generate')).toBeInTheDocument();
    expect(screen.getByTestId('coach-goal-group')).toBeInTheDocument();
    expect(screen.getByTestId('coach-focus-group')).toBeInTheDocument();
    expect(screen.getByTestId('coach-equipment-group')).toBeInTheDocument();
    expect(screen.getByTestId('coach-duration')).toBeInTheDocument();
  });

  it('generates a workout and shows the "Smart suggestion" rules badge', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/api/ai/recommend')) {
        return jsonRes({
          provider: 'rules',
          workout: {
            title: 'Hypertrophy session — chest',
            blocks: [
              {
                exerciseSlug: 'bench-press',
                exerciseName: 'Bench Press',
                sets: 4,
                reps: 10,
                restSeconds: 90,
              },
            ],
          },
        });
      }
      return jsonRes({});
    }));

    render(<MemoryRouter><AICoach /></MemoryRouter>);
    await userEvent.click(screen.getByTestId('coach-generate'));

    await waitFor(() => {
      expect(screen.getByTestId('coach-result')).toBeInTheDocument();
    });

    expect(screen.getByTestId('coach-badge-rules')).toBeInTheDocument();
    expect(screen.queryByTestId('coach-badge-ai')).not.toBeInTheDocument();
    expect(screen.getByTestId('coach-workout-title')).toHaveTextContent('Hypertrophy session — chest');
    expect(screen.getByTestId('coach-block-0')).toBeInTheDocument();
  });

  it('generates a workout and shows the "AI" badge when provider is openrouter', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/api/ai/recommend')) {
        return jsonRes({
          provider: 'openrouter',
          model: 'openai/gpt-4o-mini',
          workout: {
            title: 'AI Chest Day',
            blocks: [
              {
                exerciseSlug: 'bench-press',
                exerciseName: 'Bench Press',
                sets: 4,
                reps: 10,
                restSeconds: 90,
              },
              {
                exerciseSlug: 'pushup',
                exerciseName: 'Push-up',
                sets: 3,
                reps: 12,
                restSeconds: 60,
              },
              {
                exerciseSlug: 'incline-db',
                exerciseName: 'Incline Dumbbell Press',
                sets: 4,
                reps: 10,
                restSeconds: 90,
              },
            ],
          },
        });
      }
      return jsonRes({});
    }));

    render(<MemoryRouter><AICoach /></MemoryRouter>);
    await userEvent.click(screen.getByTestId('coach-generate'));

    await waitFor(() => {
      expect(screen.getByTestId('coach-result')).toBeInTheDocument();
    });

    expect(screen.getByTestId('coach-badge-ai')).toBeInTheDocument();
    expect(screen.queryByTestId('coach-badge-rules')).not.toBeInTheDocument();
  });

  it('shows error message on API failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Internal server error' }),
    } as Response)));

    render(<MemoryRouter><AICoach /></MemoryRouter>);
    await userEvent.click(screen.getByTestId('coach-generate'));

    await waitFor(() => {
      expect(screen.getByTestId('coach-error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('coach-error')).toHaveTextContent('Internal server error');
  });
});
