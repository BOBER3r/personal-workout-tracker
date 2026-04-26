import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getPlan, activatePlan, deletePlan, getPlanProgress, startPlanDay, type Plan, type PlanProgress } from '../api/plans';

export default function PlanDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [progress, setProgress] = useState<PlanProgress | null>(null);
  const [startingDay, setStartingDay] = useState<number | null>(null);

  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    getPlan(id, ctrl.signal)
      .then((data) => {
        setPlan(data.plan);
        if (data.plan.isActive) {
          getPlanProgress(id, ctrl.signal)
            .then(setProgress)
            .catch(() => { /* swallow — progress error should not block the page */ });
        }
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load plan');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [id]);

  async function onActivate() {
    if (!plan) return;
    setActivating(true);
    setError(null);
    try {
      const data = await activatePlan(plan.id);
      setPlan(data.plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to activate plan');
    } finally {
      setActivating(false);
    }
  }

  async function onDelete() {
    if (!plan) return;
    setDeleting(true);
    setError(null);
    try {
      await deletePlan(plan.id);
      navigate('/plans', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete plan');
      setDeleting(false);
    }
  }

  async function onStartDay(dayIndex: number) {
    if (!plan) return;
    setStartingDay(dayIndex);
    setError(null);
    try {
      const { workout } = await startPlanDay(plan.id, dayIndex);
      navigate(`/session/${workout.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start day');
      setStartingDay(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen p-4" data-testid="plan-detail-page">
        <p className="text-slate-400 text-sm" data-testid="plan-detail-loading">
          Loading…
        </p>
      </main>
    );
  }

  if (error && !plan) {
    return (
      <main className="min-h-screen p-4" data-testid="plan-detail-page">
        <p className="text-red-400 text-sm" data-testid="plan-detail-error">
          {error}
        </p>
      </main>
    );
  }

  if (!plan) {
    return (
      <main className="min-h-screen p-4" data-testid="plan-detail-page">
        <p className="text-slate-400 text-sm">Plan not found.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-4 space-y-4" data-testid="plan-detail-page">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{plan.title}</h1>
          <p className="text-sm text-slate-400 mt-1 capitalize">
            {plan.goal.replace('-', ' ')} · {plan.durationWeeks} weeks ·{' '}
            {plan.days.length} {plan.days.length === 1 ? 'day' : 'days'}
          </p>
        </div>
        {plan.isActive && (
          <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-emerald-700/80 text-emerald-100 font-medium">
            Active
          </span>
        )}
      </header>

      {plan.isActive && progress && (
        <div className="rounded-2xl bg-slate-900 p-3" data-testid="plan-progress">
          <p className="text-xs text-slate-400 mb-1">
            Week {progress.currentWeek} of {plan.durationWeeks} ·{' '}
            Session {Math.min(progress.completedSessions, progress.totalSessions)} of {progress.totalSessions} ·{' '}
            {progress.totalSessions === 0
              ? '0%'
              : `${Math.round((progress.completedSessions / progress.totalSessions) * 100)}%`}{' '}
            complete
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.totalSessions}
            aria-valuenow={Math.min(progress.completedSessions, progress.totalSessions)}
            className="h-2 rounded-full bg-slate-800 overflow-hidden"
          >
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{
                width: progress.totalSessions === 0
                  ? '0%'
                  : `${Math.min(100, (progress.completedSessions / progress.totalSessions) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="text-red-400 text-sm" data-testid="plan-detail-error">
          {error}
        </p>
      )}

      {/* Days breakdown */}
      <section className="space-y-3">
        {plan.days.map((day) => (
          <div
            key={day.id}
            className="rounded-2xl bg-slate-900 p-4"
            data-testid={`plan-day-${day.dayIndex}`}
          >
            <h2 className="font-semibold mb-2">
              Day {day.dayIndex + 1}
              {day.title && (
                <span className="text-slate-400 font-normal ml-2">— {day.title}</span>
              )}
            </h2>
            <ul className="space-y-1.5">
              {day.exercises.map((ex, i) => (
                <li key={i} className="text-sm rounded-xl bg-slate-800 px-3 py-2">
                  <span className="font-medium text-blue-300">{ex.exerciseSlug}</span>
                  <span className="text-slate-400 ml-2">
                    {ex.sets} × {ex.reps} · {ex.restSeconds}s rest
                  </span>
                  {ex.notes && (
                    <p className="text-xs text-slate-500 italic mt-0.5">{ex.notes}</p>
                  )}
                </li>
              ))}
            </ul>
            {plan.isActive && (
              <button
                type="button"
                onClick={() => void onStartDay(day.dayIndex)}
                disabled={startingDay !== null}
                className="mt-3 w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-40 px-4 py-2.5 font-semibold text-white transition-colors"
                data-testid={`plan-day-start-${day.dayIndex}`}
              >
                {startingDay === day.dayIndex ? 'Starting…' : `Start Day ${day.dayIndex + 1}`}
              </button>
            )}
          </div>
        ))}
      </section>

      {/* Actions */}
      <div className="flex gap-3">
        {!plan.isActive && (
          <button
            type="button"
            onClick={() => void onActivate()}
            disabled={activating}
            className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-40 px-4 py-3 font-semibold text-white transition-colors"
            data-testid="plan-activate"
          >
            {activating ? 'Activating…' : 'Activate plan'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void onDelete()}
          disabled={deleting}
          className="flex-1 rounded-2xl bg-red-800 hover:bg-red-700 active:bg-red-900 disabled:opacity-40 px-4 py-3 font-semibold text-white transition-colors"
          data-testid="plan-delete"
        >
          {deleting ? 'Deleting…' : 'Delete plan'}
        </button>
      </div>
    </main>
  );
}
