import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPlans, type Plan } from '../api/plans';

export default function Plans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    listPlans(ctrl.signal)
      .then((data) => setPlans(data.plans))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load plans');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  return (
    <main className="min-h-screen p-4" data-testid="plans-page">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Plans</h1>
      </header>

      {loading && (
        <p className="text-slate-400 text-sm" data-testid="plans-loading">
          Loading…
        </p>
      )}
      {error && (
        <p className="text-red-400 text-sm" data-testid="plans-error">
          {error}
        </p>
      )}

      {!loading && !error && plans.length === 0 && (
        <div className="text-center pt-12" data-testid="plans-empty">
          <p className="text-slate-400 mb-4">No plans yet.</p>
          <p className="text-slate-500 text-sm">
            Go to{' '}
            <Link to="/coach" className="text-blue-400 hover:text-blue-300 underline">
              AI Coach
            </Link>{' '}
            to generate and save a workout plan.
          </p>
        </div>
      )}

      {!loading && !error && plans.length > 0 && (
        <ul className="space-y-3" data-testid="plans-list">
          {plans.map((plan) => (
            <li key={plan.id}>
              <Link
                to={`/plans/${plan.id}`}
                className="block bg-slate-900 rounded-2xl p-4 hover:bg-slate-800 transition"
                data-testid={`plan-card-${plan.id}`}
              >
                <div className="flex items-baseline justify-between mb-2">
                  <p className="font-semibold text-base">{plan.title}</p>
                  {plan.isActive && (
                    <span
                      className="text-xs px-2 py-0.5 rounded-full bg-emerald-700/80 text-emerald-100 font-medium"
                      data-testid={`plan-active-badge-${plan.id}`}
                    >
                      Active
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs text-slate-400">
                  <span className="capitalize">{plan.goal.replace('-', ' ')}</span>
                  <span>·</span>
                  <span>{plan.durationWeeks} weeks</span>
                  <span>·</span>
                  <span>
                    {plan.days.length} {plan.days.length === 1 ? 'day' : 'days'}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
