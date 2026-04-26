import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ExerciseHeader } from './ExerciseHeader';

const BASE_EX = {
  id: 'e1',
  slug: 's',
  name: 'Bench Press',
  primaryMuscle: 'chest',
  secondaryMuscles: [] as string[],
  equipment: 'barbell',
  mechanic: null as string | null,
  instructions: null,
  mediaUrl: null,
  createdAt: '2026-01-01',
};

describe('<ExerciseHeader />', () => {
  it('renders name + primary chip + secondary chips + equipment chip', () => {
    const ex = { ...BASE_EX, secondaryMuscles: ['triceps', 'shoulders'] };
    render(<ExerciseHeader exercise={ex} />);
    expect(screen.getByTestId('exercise-header-name')).toHaveTextContent('Bench Press');
    expect(screen.getByTestId('exercise-header-primary-muscle')).toHaveTextContent('chest');
    expect(screen.getByTestId('exercise-header-secondary-muscle-triceps')).toBeInTheDocument();
    expect(screen.getByTestId('exercise-header-secondary-muscle-shoulders')).toBeInTheDocument();
    expect(screen.getByTestId('exercise-header-equipment')).toHaveTextContent('barbell');
  });

  it('renders mechanic chip when mechanic is present', () => {
    const ex = { ...BASE_EX, mechanic: 'compound' };
    render(<ExerciseHeader exercise={ex} />);
    const chip = screen.getByTestId('exercise-header-mechanic');
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveTextContent('compound');
  });

  it('omits mechanic chip when mechanic is null', () => {
    const ex = { ...BASE_EX, mechanic: null };
    render(<ExerciseHeader exercise={ex} />);
    expect(screen.queryByTestId('exercise-header-mechanic')).not.toBeInTheDocument();
  });

  it('renders zero secondary chips when secondaryMuscles is empty', () => {
    const ex = { ...BASE_EX, secondaryMuscles: [] };
    render(<ExerciseHeader exercise={ex} />);
    // No secondary muscle chips should appear
    const allChips = screen.queryAllByTestId(/^exercise-header-secondary-muscle-/);
    expect(allChips).toHaveLength(0);
  });

  it('renders correct ARIA structure with header element', () => {
    render(<ExerciseHeader exercise={BASE_EX} />);
    const header = screen.getByTestId('exercise-header');
    expect(header.tagName.toLowerCase()).toBe('header');
  });
});
