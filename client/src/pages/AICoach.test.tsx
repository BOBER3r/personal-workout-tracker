import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useNavigate, type NavigateFunction } from 'react-router-dom';

// Mock useAuth so AICoach renders without an actual auth context.
vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t.com' }, logout: vi.fn() }),
}));

// Mock react-router-dom — keep all exports (including MemoryRouter) via importActual,
// but replace useNavigate so we can assert calls.
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: vi.fn() };
});

import AICoach from './AICoach';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function jsonRes(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

// Helper to create a typed navigate mock.
function makeNavigate(): NavigateFunction {
  return vi.fn() as unknown as NavigateFunction;
}

describe('<AICoach />', () => {
  it('renders the form with default state', () => {
    vi.mocked(useNavigate).mockReturnValue(makeNavigate());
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
    vi.mocked(useNavigate).mockReturnValue(makeNavigate());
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
    vi.mocked(useNavigate).mockReturnValue(makeNavigate());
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
    vi.mocked(useNavigate).mockReturnValue(makeNavigate());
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

  it('starts the recommended workout — creates workout, adds exercises, navigates', async () => {
    const navigate = makeNavigate();
    vi.mocked(useNavigate).mockReturnValue(navigate);

    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/api/ai/recommend')) {
        return jsonRes({
          provider: 'rules',
          workout: {
            title: 'Hypertrophy session — chest',
            blocks: [
              { exerciseSlug: 'bench-press', exerciseName: 'Bench Press', sets: 4, reps: 10, restSeconds: 90 },
            ],
          },
        });
      }
      if (url === '/api/workouts' && init?.method === 'POST') {
        return jsonRes({ workout: { id: 'w1', title: 'Hypertrophy session — chest' } });
      }
      if (url.match(/^\/api\/exercises\/[^/]+$/)) {
        return jsonRes({ exercise: { id: 'e1', slug: 'bench-press', name: 'Bench Press' } });
      }
      if (url.includes('/api/workouts/w1/exercises')) {
        return jsonRes({ workoutExercise: { id: 'we1' } });
      }
      return jsonRes({});
    }));

    render(<MemoryRouter><AICoach /></MemoryRouter>);
    await userEvent.click(screen.getByTestId('coach-generate'));
    await waitFor(() => expect(screen.getByTestId('coach-result')).toBeInTheDocument());
    await userEvent.click(screen.getByTestId('coach-start'));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/workouts/w1'));
  });
});
