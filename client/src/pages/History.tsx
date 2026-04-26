import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listWorkouts, type WorkoutSummary } from '../api/workouts';
import { formatFriendlyDate } from '../lib/formatDate';

export default function History() {
  const [items, setItems] = useState<WorkoutSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    listWorkouts(ctrl.signal)
      .then((data) => setItems(data.workouts))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load history');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  return (
    <main className="min-h-screen p-4" data-testid="history-page">
      <header className="mb-4">
        <h1 className="text-2xl font-bold">History</h1>
      </header>

      {loading && (
        <p className="text-slate-400 text-sm" data-testid="history-loading">Loading…</p>
      )}
      {error && (
        <p className="text-red-400 text-sm" data-testid="history-error">{error}</p>
      )}
      {!loading && !error && items.length === 0 && (
        <div className="text-center pt-12" data-testid="history-empty">
          <p className="text-slate-400 mb-4">No workouts yet.</p>
          <Link
            to="/workouts/new"
            className="inline-block rounded-2xl bg-blue-600 hover:bg-blue-500 px-5 py-3 font-semibold"
            data-testid="history-empty-cta"
          >
            Start your first workout
          </Link>
        </div>
      )}
      {!loading && !error && items.length > 0 && (
        <ul className="space-y-3" data-testid="history-list">
          {items.map((w) => {
            const inProgress = w.completedAt === null;
            return (
              <li key={w.id}>
                <Link
                  to={inProgress ? `/session/${w.id}` : `/history/${w.id}`}
                  className="block bg-slate-900 rounded-2xl p-4 hover:bg-slate-800 transition"
                  data-testid={`history-card-${w.id}`}
                >
                  <div className="flex items-baseline justify-between mb-2">
                    <p className="font-semibold text-base">{w.title || 'Workout'}</p>
                    <p className="text-xs text-slate-400">{formatFriendlyDate(w.date)}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {inProgress && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-full bg-emerald-700/80 text-emerald-100 font-medium"
                        data-testid={`history-in-progress-${w.id}`}
                      >
                        In progress
                      </span>
                    )}
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-200">
                      {w.exerciseCount} {w.exerciseCount === 1 ? 'exercise' : 'exercises'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-200">
                      {w.totalSets} {w.totalSets === 1 ? 'set' : 'sets'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/50 text-blue-200">
                      {Math.round(w.totalVolume)} kg
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
