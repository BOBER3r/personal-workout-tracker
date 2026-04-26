import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { RestTimer } from './RestTimer';

// Fake rAF strategy: stub rAF/cAF to run via setTimeout so vi fake timers
// control when callbacks execute. performance.now() is also faked via toFake.
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('<RestTimer />', () => {
  it('renders countdown in mm:ss format', () => {
    render(<RestTimer seconds={90} onSkip={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.getByTestId('rest-timer-countdown')).toHaveTextContent('01:30');
  });

  it('Skip button calls onSkip', () => {
    const onSkip = vi.fn();
    render(<RestTimer seconds={30} onSkip={onSkip} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByTestId('rest-timer-skip'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('+15s adds 15 seconds to the displayed countdown', async () => {
    render(<RestTimer seconds={30} onSkip={vi.fn()} onComplete={vi.fn()} />);
    // Initial: 00:30
    expect(screen.getByTestId('rest-timer-countdown')).toHaveTextContent('00:30');

    await act(async () => {
      fireEvent.click(screen.getByTestId('rest-timer-add15'));
    });

    // After +15s with no time elapsed: should show 00:45
    // Because targetEpoch bumped +15000ms but performance.now() hasn't advanced.
    expect(screen.getByTestId('rest-timer-countdown')).toHaveTextContent('00:45');
  });

  it('Pause stops the countdown from advancing', async () => {
    render(<RestTimer seconds={60} onSkip={vi.fn()} onComplete={vi.fn()} />);

    // Pause immediately
    await act(async () => {
      fireEvent.click(screen.getByTestId('rest-timer-pause'));
    });

    // Capture displayed value after pause
    const valueBefore = screen.getByTestId('rest-timer-countdown').textContent;

    // Advance fake timers by 5 seconds — should not reduce the countdown while paused
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    const valueAfter = screen.getByTestId('rest-timer-countdown').textContent;
    expect(valueAfter).toBe(valueBefore);

    // Resume button should be visible while paused
    expect(screen.getByTestId('rest-timer-resume')).toBeInTheDocument();
    expect(screen.queryByTestId('rest-timer-pause')).not.toBeInTheDocument();
  });

  it('calls onComplete when timer reaches zero', async () => {
    const onComplete = vi.fn();
    render(<RestTimer seconds={2} onSkip={vi.fn()} onComplete={onComplete} />);

    await act(async () => {
      // Advance enough time that the rAF callback fires and detects left <= 0
      vi.advanceTimersByTime(3000);
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('Esc key triggers onSkip', () => {
    const onSkip = vi.fn();
    render(<RestTimer seconds={30} onSkip={onSkip} onComplete={vi.fn()} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('shows Resume button after Pause and Pause button after Resume', async () => {
    render(<RestTimer seconds={60} onSkip={vi.fn()} onComplete={vi.fn()} />);

    // Initially running — Pause visible
    expect(screen.getByTestId('rest-timer-pause')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('rest-timer-pause'));
    });

    // Paused — Resume visible
    expect(screen.getByTestId('rest-timer-resume')).toBeInTheDocument();
    expect(screen.queryByTestId('rest-timer-pause')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('rest-timer-resume'));
    });

    // Running again — Pause visible
    expect(screen.getByTestId('rest-timer-pause')).toBeInTheDocument();
    expect(screen.queryByTestId('rest-timer-resume')).not.toBeInTheDocument();
  });
});
