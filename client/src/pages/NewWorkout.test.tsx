import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// AuthContext mock — NewWorkout is wrapped in ProtectedRoute in production
// but we render it directly here for a smoke test
vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'test@test.com' }, logout: vi.fn() }),
}));

import NewWorkout from './NewWorkout';

const MOCK_WORKOUT = {
  id: 'w1',
  userId: 'u1',
  date: new Date().toISOString(),
  title: null,
  notes: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  exercises: [],
};

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Helper to render NewWorkout within a route so useParams() returns :id correctly.
 */
function renderWithRoute(path: string, initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path={path} element={<NewWorkout />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('<NewWorkout />', () => {
  it('renders title input and Add exercise button after loading an existing workout', async () => {
    // Stub fetch to return a mock workout when GET /api/workouts/w1 is called
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ workout: MOCK_WORKOUT }),
      }),
    );

    renderWithRoute('/workouts/:id', '/workouts/w1');

    // Wait for the async mount effect to complete (waitFor silences act() warnings)
    await waitFor(() => {
      expect(screen.getByTestId('workout-title-input')).toBeInTheDocument();
    });

    // The Add exercise button should be visible
    expect(screen.getByTestId('workout-add-exercise')).toBeInTheDocument();
    expect(screen.getByTestId('workout-add-exercise')).toHaveTextContent('Add exercise');

    // The no-exercises placeholder should be visible when exercises are empty
    expect(screen.getByTestId('workout-no-exercises')).toBeInTheDocument();
  });

  it('shows loading state initially', () => {
    // Stub fetch to never resolve during this test
    vi.stubGlobal(
      'fetch',
      vi.fn().mockReturnValue(new Promise(() => {})),
    );

    renderWithRoute('/workouts/:id', '/workouts/w1');

    // Loading state should be visible immediately
    expect(screen.getByTestId('workout-loading')).toBeInTheDocument();
  });
});
