import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ExerciseInstructions } from './ExerciseInstructions';

describe('<ExerciseInstructions />', () => {
  it('renders nothing when text is null', () => {
    const { container } = render(<ExerciseInstructions text={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when text is undefined', () => {
    const { container } = render(<ExerciseInstructions text={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when text is an empty string', () => {
    const { container } = render(<ExerciseInstructions text="" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders <p> with no toggle when only one segment', () => {
    render(<ExerciseInstructions text="Lift the bar." />);
    expect(screen.getByTestId('exercise-instructions-text')).toBeInTheDocument();
    expect(screen.queryByTestId('exercise-instructions-list')).toBeNull();
    expect(screen.queryByTestId('exercise-instructions-toggle')).toBeNull();
  });

  it('renders <ol> with correct number of <li>s for multi-sentence text', () => {
    render(<ExerciseInstructions text="Step one. Step two. Step three." />);
    const list = screen.getByTestId('exercise-instructions-list');
    expect(list.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByTestId('exercise-instructions-toggle')).toHaveTextContent('Show full text');
  });

  it('Show full text toggle swaps <ol> for raw <p>', () => {
    render(<ExerciseInstructions text="Step one. Step two." />);
    // Initially shows list
    expect(screen.getByTestId('exercise-instructions-list')).toBeInTheDocument();
    // Click toggle
    fireEvent.click(screen.getByTestId('exercise-instructions-toggle'));
    // Now shows raw paragraph
    expect(screen.getByTestId('exercise-instructions-raw')).toBeInTheDocument();
    expect(screen.queryByTestId('exercise-instructions-list')).toBeNull();
    // Toggle label changes
    expect(screen.getByTestId('exercise-instructions-toggle')).toHaveTextContent('Show steps');
  });

  it('clicking toggle twice returns to <ol> view', () => {
    render(<ExerciseInstructions text="Step one. Step two." />);
    const toggle = screen.getByTestId('exercise-instructions-toggle');
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(screen.getByTestId('exercise-instructions-list')).toBeInTheDocument();
    expect(screen.queryByTestId('exercise-instructions-raw')).toBeNull();
    expect(toggle).toHaveTextContent('Show full text');
  });

  it('splits on newlines as well as period-space', () => {
    render(<ExerciseInstructions text={'Line one\nLine two\nLine three'} />);
    const list = screen.getByTestId('exercise-instructions-list');
    expect(list.querySelectorAll('li')).toHaveLength(3);
  });
});
