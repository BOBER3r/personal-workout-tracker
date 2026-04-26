import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Workout } from '../api/workouts';
import { ToasterProvider } from '../components/Toaster';

// AuthContext mock — Session is wrapped in ProtectedRoute in production
// but we render it directly here for unit testing.
vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'test@test.com' }, logout: vi.fn() }),
}));

import Session from './Session';

// ─── Test fixtures ─────────────────────────────────────────────────────────────

const EX1 = {
  id: 'we1',
  workoutId: 'w1',
  exerciseId: 'e1',
  order: 1,
  targetSets: 3,
  targetReps: 8,
  targetRestSeconds: 90,
  exercise: {
    id: 'e1',
    slug: 'bench-press',
    name: 'Bench Press',
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps'],
    equipment: 'barbell',
    mechanic: 'compound',
    instructions: 'Lie on bench. Lower bar. Press up.',
    mediaUrl: null,
    createdAt: new Date().toISOString(),
  },
  sets: [
    { id: 's1', workoutExerciseId: 'we1', order: 1, reps: 0, weight: 0, rpe: null, completed: false },
    { id: 's2', workoutExerciseId: 'we1', order: 2, reps: 0, weight: 0, rpe: null, completed: false },
    { id: 's3', workoutExerciseId: 'we1', order: 3, reps: 0, weight: 0, rpe: null, completed: false },
  ],
};

const EX2 = {
  id: 'we2',
  workoutId: 'w1',
  exerciseId: 'e2',
  order: 2,
  targetSets: null,
  targetReps: null,
  targetRestSeconds: null,
  exercise: {
    id: 'e2',
    slug: 'squat',
    name: 'Squat',
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes'],
    equipment: 'barbell',
    mechanic: 'compound',
    instructions: null,
    mediaUrl: null,
    createdAt: new Date().toISOString(),
  },
  sets: [
    { id: 's4', workoutExerciseId: 'we2', order: 1, reps: 0, weight: 0, rpe: null, completed: false },
  ],
};

const EX3 = {
  id: 'we3',
  workoutId: 'w1',
  exerciseId: 'e3',
  order: 3,
  targetSets: null,
  targetReps: null,
  targetRestSeconds: null,
  exercise: {
    id: 'e3',
    slug: 'deadlift',
    name: 'Deadlift',
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['back'],
    equipment: 'barbell',
    mechanic: 'compound',
    instructions: null,
    mediaUrl: null,
    createdAt: new Date().toISOString(),
  },
  sets: [
    { id: 's5', workoutExerciseId: 'we3', order: 1, reps: 0, weight: 0, rpe: null, completed: false },
  ],
};

const MOCK_WORKOUT: Workout = {
  id: 'w1',
  userId: 'u1',
  date: new Date().toISOString(),
  title: 'Push Day',
  notes: null,
  planId: 'p1',
  planDayIndex: 0,
  completedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  exercises: [EX1, EX2, EX3],
};

const MOCK_WORKOUT_NO_TARGETS: Workout = {
  ...MOCK_WORKOUT,
  planId: null,
  planDayIndex: null,
  exercises: [
    { ...EX1, targetSets: null, targetReps: null, targetRestSeconds: null },
    EX2,
    EX3,
  ],
};

afterEach(() => {
  vi.restoreAllMocks();
});

// ─── Render helper ─────────────────────────────────────────────────────────────

function renderRoute(initial = '/session/w1') {
  return render(
    <ToasterProvider>
      <MemoryRouter initialEntries={[initial]}>
        <Routes>
          <Route path="/session/:id" element={<Session />} />
          <Route path="/history/:id" element={<div data-testid="history-page" />} />
          <Route path="/dashboard" element={<div data-testid="dashboard-page" />} />
        </Routes>
      </MemoryRouter>
    </ToasterProvider>,
  );
}

// ─── Fetch stub helpers ────────────────────────────────────────────────────────

function stubFetchSequence(workoutOverride = MOCK_WORKOUT) {
  const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
    const urlStr = String(url);
    if (urlStr === '/api/workouts/w1' && (!init?.method || init.method === 'GET')) {
      return { ok: true, status: 200, json: async () => ({ workout: workoutOverride }) } as Response;
    }
    if (urlStr === '/api/workouts/w1/complete' && init?.method === 'POST') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          workout: { ...workoutOverride, completedAt: new Date().toISOString() },
        }),
      } as Response;
    }
    if (init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      // Return a set echoing the patch body merged onto the first set of the first exercise
      const baseSet = workoutOverride.exercises[0].sets[0];
      return {
        ok: true,
        status: 200,
        json: async () => ({ set: { ...baseSet, ...body } }),
      } as Response;
    }
    return { ok: false, status: 404, json: async () => ({ error: 'unknown' }) } as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('<Session />', () => {
  it('renders the first exercise after load', async () => {
    stubFetchSequence();
    renderRoute();
    await waitFor(() => expect(screen.getByTestId('session-exercise-name')).toBeInTheDocument());
    expect(screen.getByTestId('session-exercise-name')).toHaveTextContent('Bench Press');
    expect(screen.getByTestId('session-progress-chip')).toHaveTextContent('Exercise 1 of 3');
    expect(screen.getAllByTestId(/^session-set-row-/)).toHaveLength(3);
  });

  it('Next advances exercise and Prev goes back', async () => {
    stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-exercise-name'));
    fireEvent.click(screen.getByTestId('session-next'));
    expect(screen.getByTestId('session-progress-chip')).toHaveTextContent('Exercise 2 of 3');
    fireEvent.click(screen.getByTestId('session-prev'));
    expect(screen.getByTestId('session-progress-chip')).toHaveTextContent('Exercise 1 of 3');
  });

  it('Prev button is absent on the first exercise', async () => {
    stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-exercise-name'));
    expect(screen.queryByTestId('session-prev')).not.toBeInTheDocument();
  });

  it('shows Finish workout on last exercise and navigates to /history/:id', async () => {
    stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-next'));
    expect(screen.getByTestId('session-finish')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('session-finish'));
    await waitFor(() => expect(screen.getByTestId('history-page')).toBeInTheDocument());
  });

  it('renders target line when targetSets and targetReps exist', async () => {
    stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-target-line'));
    expect(screen.getByTestId('session-target-line')).toHaveTextContent('Target: 3 × 8');
  });

  it('hides target line when targets are null', async () => {
    stubFetchSequence(MOCK_WORKOUT_NO_TARGETS);
    renderRoute();
    await waitFor(() => screen.getByTestId('session-exercise-name'));
    expect(screen.queryByTestId('session-target-line')).not.toBeInTheDocument();
  });

  it('PATCHes weight on input blur', async () => {
    const fetchMock = stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-set-weight-s1'));
    const input = screen.getByTestId('session-set-weight-s1') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '60' } });
    fireEvent.blur(input);
    await waitFor(() => {
      const patchCalls = fetchMock.mock.calls.filter(
        (c) => (c[1] as RequestInit | undefined)?.method === 'PATCH',
      );
      expect(patchCalls.length).toBeGreaterThan(0);
      const lastBody = JSON.parse(String((patchCalls.at(-1)![1] as RequestInit).body)) as Record<string, unknown>;
      expect(lastBody).toEqual({ weight: 60 });
    });
  });

  it('PATCHes completed=true and marks row done when Done is clicked', async () => {
    const fetchMock = stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-set-done-s1'));
    fireEvent.click(screen.getByTestId('session-set-done-s1'));
    await waitFor(() => {
      const patchCalls = fetchMock.mock.calls.filter(
        (c) => (c[1] as RequestInit | undefined)?.method === 'PATCH',
      );
      expect(patchCalls.length).toBeGreaterThan(0);
      const lastBody = JSON.parse(String((patchCalls.at(-1)![1] as RequestInit).body)) as Record<string, unknown>;
      expect(lastBody).toEqual({ completed: true });
    });
  });

  // ─── Sprint 3 new tests ────────────────────────────────────────────────────

  it('Done opens RestTimer overlay; Skip closes it', async () => {
    stubFetchSequence();
    renderRoute();
    await waitFor(() => screen.getByTestId('session-set-done-s1'));

    // Timer should NOT be visible before Done
    expect(screen.queryByTestId('rest-timer')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('session-set-done-s1'));

    // After Done, RestTimer overlay should appear
    await waitFor(() => expect(screen.getByTestId('rest-timer')).toBeInTheDocument());

    // Skip closes it
    await act(async () => {
      fireEvent.click(screen.getByTestId('rest-timer-skip'));
    });

    expect(screen.queryByTestId('rest-timer')).not.toBeInTheDocument();
  });

  it('PR toast fires when PATCH response has isPRWeight=true', async () => {
    // Override fetch to return isPRWeight: true on PATCH
    const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr === '/api/workouts/w1' && (!init?.method || init.method === 'GET')) {
        return { ok: true, status: 200, json: async () => ({ workout: MOCK_WORKOUT }) } as Response;
      }
      if (init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const baseSet = MOCK_WORKOUT.exercises[0].sets[0];
        return {
          ok: true,
          status: 200,
          json: async () => ({ set: { ...baseSet, ...body, isPRWeight: true, isPRReps: false } }),
        } as Response;
      }
      return { ok: false, status: 404, json: async () => ({ error: 'unknown' }) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRoute();
    await waitFor(() => screen.getByTestId('session-set-done-s1'));

    fireEvent.click(screen.getByTestId('session-set-done-s1'));

    // Wait for the toast to appear
    await waitFor(() => expect(screen.getByTestId('toast-success')).toBeInTheDocument());
    expect(screen.getByTestId('toast-success')).toHaveTextContent('New PR!');
  });

  it('smart prefill: focusing weight on next empty set after a completed set prefills with previous weight', async () => {
    // Build a workout where s1 is already completed with reps=5, weight=100
    const completedSet = { id: 's1', workoutExerciseId: 'we1', order: 1, reps: 5, weight: 100, rpe: null, completed: true };
    const emptySet = { id: 's2', workoutExerciseId: 'we1', order: 2, reps: 0, weight: 0, rpe: null, completed: false };
    const workoutWithCompleted: Workout = {
      ...MOCK_WORKOUT,
      exercises: [
        {
          ...EX1,
          sets: [completedSet, emptySet, EX1.sets[2]],
        },
        EX2,
        EX3,
      ],
    };

    const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr === '/api/workouts/w1' && (!init?.method || init.method === 'GET')) {
        return { ok: true, status: 200, json: async () => ({ workout: workoutWithCompleted }) } as Response;
      }
      if (init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        return {
          ok: true,
          status: 200,
          json: async () => ({ set: { ...emptySet, ...body } }),
        } as Response;
      }
      return { ok: false, status: 404, json: async () => ({ error: 'unknown' }) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRoute();
    await waitFor(() => screen.getByTestId(`session-set-weight-${emptySet.id}`));

    const weightInput = screen.getByTestId(`session-set-weight-${emptySet.id}`) as HTMLInputElement;

    // Initially shows 0
    expect(weightInput.value).toBe('0');

    // Focus the weight input — should prefill with completed set's weight
    fireEvent.focus(weightInput);
    expect(weightInput.value).toBe('100');

    // Blur commits the prefilled value via PATCH
    fireEvent.blur(weightInput);
    await waitFor(() => {
      const patchCalls = fetchMock.mock.calls.filter(
        (c) => (c[1] as RequestInit | undefined)?.method === 'PATCH',
      );
      expect(patchCalls.length).toBeGreaterThan(0);
      const body = JSON.parse(String((patchCalls.at(-1)![1] as RequestInit).body)) as Record<string, unknown>;
      expect(body).toEqual({ weight: 100 });
    });
  });

  it('single PR toast even when both isPRWeight and isPRReps are true', async () => {
    const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr === '/api/workouts/w1' && (!init?.method || init.method === 'GET')) {
        return { ok: true, status: 200, json: async () => ({ workout: MOCK_WORKOUT }) } as Response;
      }
      if (init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const baseSet = MOCK_WORKOUT.exercises[0].sets[0];
        return {
          ok: true,
          status: 200,
          json: async () => ({ set: { ...baseSet, ...body, isPRWeight: true, isPRReps: true } }),
        } as Response;
      }
      return { ok: false, status: 404, json: async () => ({ error: 'unknown' }) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRoute();
    await waitFor(() => screen.getByTestId('session-set-done-s1'));
    fireEvent.click(screen.getByTestId('session-set-done-s1'));

    await waitFor(() => expect(screen.getByTestId('toast-success')).toBeInTheDocument());
    // Only ONE toast even though both flags are true
    expect(screen.getAllByTestId('toast-success')).toHaveLength(1);
  });

  // ─── Sprint 5 new tests ────────────────────────────────────────────────────

  it('Finish calls /complete then navigates to /history/:id', async () => {
    const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr === '/api/workouts/w1' && (!init?.method || init.method === 'GET')) {
        return { ok: true, status: 200, json: async () => ({ workout: MOCK_WORKOUT }) } as Response;
      }
      if (urlStr === '/api/workouts/w1/complete' && init?.method === 'POST') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            workout: { ...MOCK_WORKOUT, completedAt: new Date().toISOString() },
          }),
        } as Response;
      }
      return { ok: false, status: 404, json: async () => ({ error: 'unknown' }) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRoute();
    await waitFor(() => screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-next'));
    expect(screen.getByTestId('session-finish')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('session-finish'));

    await waitFor(() => expect(screen.getByTestId('history-page')).toBeInTheDocument());

    // Verify /complete was POSTed
    const completeCalls = fetchMock.mock.calls.filter(
      (c) => String(c[0]).endsWith('/complete') && (c[1] as RequestInit | undefined)?.method === 'POST',
    );
    expect(completeCalls.length).toBe(1);
  });

  it('shows error toast and stays on /session when /complete fails', async () => {
    const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr === '/api/workouts/w1' && (!init?.method || init.method === 'GET')) {
        return { ok: true, status: 200, json: async () => ({ workout: MOCK_WORKOUT }) } as Response;
      }
      if (urlStr === '/api/workouts/w1/complete' && init?.method === 'POST') {
        return { ok: false, status: 500, json: async () => ({ error: 'boom' }) } as Response;
      }
      return { ok: false, status: 404, json: async () => ({ error: 'unknown' }) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRoute();
    await waitFor(() => screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-next'));
    fireEvent.click(screen.getByTestId('session-finish'));

    await waitFor(() => expect(screen.getByTestId('toast-error')).toBeInTheDocument());
    expect(screen.getByTestId('toast-error')).toHaveTextContent('Failed to finish');
    // Did NOT navigate
    expect(screen.queryByTestId('history-page')).not.toBeInTheDocument();
    expect(screen.getByTestId('session-page')).toBeInTheDocument();
  });
});
