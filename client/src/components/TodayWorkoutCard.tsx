import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type Plan, getPlanProgress, startPlanDay, type PlanProgress } from '../api/plans';

type Props = {
  plan: Plan;
};

/**
 * Renders the "Today's workout" card on the Dashboard when the user has an active plan.
 *
 * Day index computation:
 *   Primary: uses progress.currentDayIndex when completedSessions > 0.
 *   Fallback: date-modulo (existing behaviour) when completedSessions === 0.
 *     daysSince = Math.floor((now - activatedAt) / 86400000)
 *     dayIndex  = daysSince % planDayCount
 *
 * planDayCount is Math.max(1, plan.days.length) to avoid division by zero
 * (though the schema guarantees days.length >= 1).
 *
 * Start button:
 *   Calls POST /api/plans/:id/start with the resolved dayIndex → navigate(`/session/<id>`).
 */
export function TodayWorkoutCard({ plan }: Props) {
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<PlanProgress | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    getPlanProgress(plan.id, ctrl.signal)
      .then(setProgress)
      .catch(() => { /* swallow — fall back to date-modulo */ });
    return () => ctrl.abort();
  }, [plan.id]);

  if (!plan.activatedAt || plan.days.length === 0) return null;

  const planDayCount = Math.max(1, plan.days.length);
  let todayDayIndex: number;
  if (progress && progress.completedSessions > 0) {
    // Primary: completion cursor
    todayDayIndex = progress.currentDayIndex;
  } else {
    // Fallback: existing date-modulo (for users who haven't recorded a completion yet)
    const now = Date.now();
    const activatedAt = new Date(plan.activatedAt).getTime();
    const daysSince = Math.floor((now - activatedAt) / 86_400_000);
    todayDayIndex = daysSince % planDayCount;
  }

  // Sort by dayIndex ASC to ensure consistent ordering (API already orders them, but be defensive)
  const sortedDays = [...plan.days].sort((a, b) => a.dayIndex - b.dayIndex);
  const todayDay = sortedDays[todayDayIndex];

  if (!todayDay) return null;

  async function onStartToday() {
    if (!todayDay) return;
    setStarting(true);
    setError(null);
    try {
      const { workout } = await startPlanDay(plan.id, todayDayIndex);
      navigate(`/session/${workout.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start workout');
      setStarting(false);
    }
  }

  return (
    <div
      className="rounded-2xl bg-slate-900 border border-emerald-800/50 p-4 space-y-3"
      data-testid="today-workout-card"
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-0.5">
            Today's workout
          </p>
          <h2 className="font-bold text-base">
            {plan.title} — Day {todayDayIndex + 1}
          </h2>
          {todayDay.title && (
            <p className="text-sm text-slate-400 mt-0.5">{todayDay.title}</p>
          )}
        </div>
        <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-emerald-700/80 text-emerald-100 font-medium">
          Active
        </span>
      </header>

      <ul className="space-y-1">
        {todayDay.exercises.map((ex, i) => (
          <li key={i} className="text-sm text-slate-300">
            <span className="text-blue-300 font-medium">{ex.exerciseSlug}</span>
            <span className="text-slate-400 ml-2">
              {ex.sets} × {ex.reps}
            </span>
          </li>
        ))}
      </ul>

      {error && (
        <p className="text-red-400 text-xs" data-testid="today-workout-error">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => void onStartToday()}
        disabled={starting}
        className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-40 px-4 py-3 font-semibold text-white transition-colors"
        data-testid="today-workout-start"
      >
        {starting ? 'Starting…' : "Start today's workout"}
      </button>
    </div>
  );
}
