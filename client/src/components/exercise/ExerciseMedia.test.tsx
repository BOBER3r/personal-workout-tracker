import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ExerciseMedia } from './ExerciseMedia';

const BASE_EX = {
  id: 'e1',
  slug: 's',
  name: 'Bench Press',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipment: 'barbell',
  mechanic: null,
  instructions: null,
  mediaUrl: null,
  createdAt: '2026-01-01',
};

describe('<ExerciseMedia />', () => {
  it('renders placeholder when mediaUrl is null', () => {
    const ex = { ...BASE_EX, mediaUrl: null };
    render(<ExerciseMedia exercise={ex} />);
    const ph = screen.getByTestId('exercise-media-placeholder');
    expect(ph).toBeInTheDocument();
    expect(ph).toHaveAttribute('role', 'img');
    expect(ph).toHaveAttribute('aria-label', 'chest exercise placeholder');
    expect(ph).toHaveTextContent('chest');
  });

  it('renders <img> when mediaUrl is present', () => {
    const ex = { ...BASE_EX, mediaUrl: 'https://x.com/a.png' };
    render(<ExerciseMedia exercise={ex} />);
    const img = screen.getByTestId('exercise-media');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://x.com/a.png');
    expect(img).toHaveAttribute('alt', 'Bench Press');
  });

  it('falls back to placeholder onError', () => {
    const ex = { ...BASE_EX, mediaUrl: 'https://x.com/broken.png' };
    render(<ExerciseMedia exercise={ex} />);
    // Initially shows img
    const img = screen.getByTestId('exercise-media');
    expect(img).toBeInTheDocument();
    // Fire error event — should swap to placeholder
    fireEvent.error(img);
    expect(screen.getByTestId('exercise-media-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('exercise-media')).not.toBeInTheDocument();
  });

  it('applies optional className to the placeholder', () => {
    const ex = { ...BASE_EX, mediaUrl: null };
    render(<ExerciseMedia exercise={ex} className="my-custom-class" />);
    const ph = screen.getByTestId('exercise-media-placeholder');
    expect(ph.className).toContain('my-custom-class');
  });
});
