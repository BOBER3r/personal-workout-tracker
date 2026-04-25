import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type Plan } from '../api/plans';
import { createWorkout } from '../api/workouts';
import { getExercise } from '../api/exercises';
import { addExercise } from '../api/workouts';

type Props = {
  plan: Plan;
};

/**
 * Renders the "Today's workout" card on the Dashboard when the user has an active plan.
 *
 * Day index computation:
 *   daysSince = Math.floor((now - activatedAt) / 86400000)
 *   dayIndex  = daysSince % planDayCount
 *
 * planDayCount is Math.max(1, plan.days.length) to avoid division by zero
 * (though the schema guarantees days.length >= 1).
 *
 * Tapping the card:
 *   1. POST /api/workouts → new workout
 *   2. For each exercise in the day's exercises, resolve slug → exerciseId via
 *      /api/exercises/:slug, then POST /api/workouts/:id/exercises
 *   3. navigate(`/workouts/${workout.id}`)
 */
export function TodayWorkoutCard({ plan }: Props) {
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plan.activatedAt || plan.days.length === 0) return null;

  const now = Date.now();
  const activatedAt = new Date(plan.activatedAt).getTime();
  const daysSince = Math.floor((now - activatedAt) / 86_400_000);
  const planDayCount = Math.max(1, plan.days.length);
  const todayDayIndex = daysSince % planDayCount;

  // Sort by dayIndex ASC to ensure consistent ordering (API already orders them, but be defensive)
  const sortedDays = [...plan.days].sort((a, b) => a.dayIndex - b.dayIndex);
  const todayDay = sortedDays[todayDayIndex];

  if (!todayDay) return null;

  async function onStartToday() {
    if (!todayDay) return;
    setStarting(true);
    setError(null);
    try {
      const { workout } = await createWorkout({ title: `${plan.title} — Day ${todayDayIndex + 1}` });
      for (const ex of todayDay.exercises) {
        try {
          const exercise = await getExercise(ex.exerciseSlug);
          await addExercise(workout.id, exercise.id);
        } catch {
          // Skip exercises that can't be resolved — don't abort the whole flow
        }
      }
      navigate(`/workouts/${workout.id}`);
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
        {starting ? 'Starting…' : "Start today’s workout"}
      </button>
    </div>
  );
}
