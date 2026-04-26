import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

// Stable user reference — avoids re-triggering useEffect([slug, user]) on every render.
const STABLE_USER = { id: 'u1', email: 't@t.com' };

// Module-level mocks (hoisted by vitest before imports)
vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: STABLE_USER, logout: vi.fn() }),
}));

vi.mock('../api/exercises', () => ({
  getExercise: vi.fn(),
}));

vi.mock('../api/stats', () => ({
  getExercisePRs: vi.fn(),
}));

import ExerciseDetail from './ExerciseDetail';
import { getExercise } from '../api/exercises';
import { getExercisePRs } from '../api/stats';

afterEach(() => {
  vi.clearAllMocks();
});

const EXERCISE = {
  id: 'e1',
  slug: 'bench-press',
  name: 'Bench Press',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipment: 'barbell',
  mechanic: null,
  instructions: null,
  mediaUrl: null,
  createdAt: '2026-01-01',
};

function renderExerciseDetail(slug = 'bench-press') {
  return render(
    <MemoryRouter initialEntries={[`/library/${slug}`]}>
      <Routes>
        <Route path="/library/:slug" element={<ExerciseDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('<ExerciseDetail />', () => {
  beforeEach(() => {
    vi.mocked(getExercise).mockResolvedValue(EXERCISE);
  });

  it('renders exercise name + chart when authed and data exists', async () => {
    vi.mocked(getExercisePRs).mockResolvedValue({
      points: [{ date: '2026-04-20', maxWeight: 100, maxReps: 5, e1RM: 116.67 }],
    });

    renderExerciseDetail();

    await waitFor(() => expect(screen.getByText('Bench Press')).toBeInTheDocument());
    expect(screen.getByTestId('exercise-detail-page')).toBeInTheDocument();
    expect(screen.getByTestId('chart-exercise-pr')).toBeInTheDocument();
  });

  it('shows "No data yet" when authed but exercise has empty PR history', async () => {
    vi.mocked(getExercisePRs).mockResolvedValue({ points: [] });

    renderExerciseDetail();

    await waitFor(() => expect(screen.getByText('Bench Press')).toBeInTheDocument());
    expect(screen.getByTestId('exercise-no-data')).toBeInTheDocument();
    expect(screen.queryByTestId('chart-exercise-pr')).toBeNull();
  });

  it('shows exercise info on the page', async () => {
    vi.mocked(getExercisePRs).mockResolvedValue({ points: [] });

    renderExerciseDetail();

    await waitFor(() => expect(screen.getByText('Bench Press')).toBeInTheDocument());
    expect(screen.getByTestId('exercise-detail-page')).toBeInTheDocument();
    // Muscle and equipment info shown (placeholder + chip both contain "chest")
    expect(screen.getAllByText(/chest/i).length).toBeGreaterThanOrEqual(1);
  });
});
