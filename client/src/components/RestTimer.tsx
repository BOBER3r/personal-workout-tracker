import { useEffect, useRef, useState } from 'react';

type Props = {
  seconds: number;
  onSkip: () => void;
  onComplete: () => void;
};

/**
 * Fullscreen rest-timer overlay.
 * Uses rAF + performance.now() for countdown math — never setInterval.
 * Pause/Resume rebases the target epoch from remaining ms.
 * +15s bumps the target epoch (and remaining when paused).
 */
export function RestTimer({ seconds, onSkip, onComplete }: Props) {
  const [remainingMs, setRemainingMs] = useState(seconds * 1000);
  const [paused, setPaused] = useState(false);

  // targetEpochRef stores the performance.now() value at which the timer should reach 0.
  const targetEpochRef = useRef<number>(performance.now() + seconds * 1000);
  const rafRef = useRef<number | null>(null);

  // rAF loop — restarts whenever paused changes. Cleans up rAF on unmount.
  useEffect(() => {
    if (paused) return;

    const tick = () => {
      const left = targetEpochRef.current - performance.now();
      if (left <= 0) {
        setRemainingMs(0);
        onComplete();
        return; // Do NOT schedule another frame after completion.
      }
      setRemainingMs(left);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [paused, onComplete]);

  // Esc key → skip
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  function handlePause() {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    // Capture remaining before pausing so Resume can re-base correctly.
    const left = Math.max(0, targetEpochRef.current - performance.now());
    setRemainingMs(left);
    setPaused(true);
  }

  function handleResume() {
    // Re-base targetEpoch from current remaining so we pick up exactly where we stopped.
    targetEpochRef.current = performance.now() + remainingMs;
    setPaused(false);
  }

  function handleAdd15() {
    targetEpochRef.current += 15_000;
    // Update state immediately in both paused and running cases so the display
    // updates right away rather than waiting for the next rAF tick.
    setRemainingMs((prev) => prev + 15_000);
  }

  // Compute display value: always ceiling so "1" shows until the very last ms.
  const totalSecs = Math.max(0, Math.ceil(remainingMs / 1000));
  const mm = Math.floor(totalSecs / 60).toString().padStart(2, '0');
  const ss = (totalSecs % 60).toString().padStart(2, '0');
  const display = `${mm}:${ss}`;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/95 backdrop-blur"
      data-testid="rest-timer"
      role="dialog"
      aria-modal="true"
      aria-label="Rest timer"
    >
      <p className="text-sm text-slate-400 mb-4 tracking-widest uppercase">Rest</p>

      <span
        className="text-8xl font-bold tabular-nums text-white mb-10"
        data-testid="rest-timer-countdown"
        aria-live="off"
      >
        {display}
      </span>

      {/* Action buttons */}
      <div className="flex items-center gap-4 mb-8">
        {paused ? (
          <button
            type="button"
            onClick={handleResume}
            className="rounded-2xl bg-blue-600 hover:bg-blue-500 px-8 py-4 text-base font-semibold transition-colors"
            data-testid="rest-timer-resume"
            aria-label="Resume rest timer"
          >
            Resume
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePause}
            className="rounded-2xl bg-slate-700 hover:bg-slate-600 px-8 py-4 text-base font-semibold transition-colors"
            data-testid="rest-timer-pause"
            aria-label="Pause rest timer"
          >
            Pause
          </button>
        )}

        <button
          type="button"
          onClick={handleAdd15}
          className="rounded-2xl bg-slate-800 hover:bg-slate-700 px-5 py-4 text-sm font-semibold transition-colors text-slate-300"
          data-testid="rest-timer-add15"
          aria-label="Add 15 seconds"
        >
          +15s
        </button>
      </div>

      <button
        type="button"
        onClick={onSkip}
        className="text-slate-500 hover:text-slate-300 text-sm underline-offset-2 hover:underline transition-colors"
        data-testid="rest-timer-skip"
        aria-label="Skip rest timer"
      >
        Skip (Esc)
      </button>
    </div>
  );
}
