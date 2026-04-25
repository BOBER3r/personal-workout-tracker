import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { getVolumeSeries, getWeeklySummary, type VolumePoint, type WeeklyEntry } from '../api/stats';
import { listPlans, type Plan } from '../api/plans';
import { VolumeOverTime } from '../components/charts/VolumeOverTime';
import { WeeklyWorkouts } from '../components/charts/WeeklyWorkouts';
import { MuscleGroupBars } from '../components/charts/MuscleGroupBars';
import { TodayWorkoutCard } from '../components/TodayWorkoutCard';

export default function Dashboard() {
  const { user } = useAuth();
  const [series, setSeries] = useState<VolumePoint[]>([]);
  const [weeks, setWeeks] = useState<WeeklyEntry[]>([]);
  const [activePlan, setActivePlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    Promise.all([
      getVolumeSeries(ctrl.signal),
      getWeeklySummary(ctrl.signal),
      listPlans(ctrl.signal),
    ])
      .then(([v, w, p]) => {
        setSeries(v.series);
        setWeeks(w.weeks);
        // Pick the first active plan (list is ordered isActive desc)
        const found = p.plans.find((plan) => plan.isActive) ?? null;
        setActivePlan(found);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load stats');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  const isEmpty = !loading && series.length === 0 && weeks.length === 0;
  const currentWeek = weeks[weeks.length - 1];

  return (
    <main className="min-h-screen p-4 space-y-4" data-testid="dashboard-page">
      <header>
        <h1 className="text-xl font-bold" data-testid="dashboard-greeting">
          Welcome, {user?.email}
        </h1>
      </header>

      <Link
        to="/workouts/new"
        data-testid="start-workout-cta"
        className="block w-full rounded-2xl bg-blue-600 hover:bg-blue-500 px-4 py-4 text-center text-base font-semibold"
      >
        Start workout
      </Link>

      {/* Today's workout card — only shown when user has an active plan */}
      {!loading && activePlan && <TodayWorkoutCard plan={activePlan} />}

      {loading && (
        <p className="text-slate-400 text-sm" data-testid="dashboard-loading">Loading…</p>
      )}
      {error && (
        <p className="text-red-400 text-sm" data-testid="dashboard-error">{error}</p>
      )}

      {!loading && !error && isEmpty && (
        <div className="rounded-2xl bg-slate-900 p-6 text-center" data-testid="dashboard-empty">
          <p className="text-slate-300 mb-2">No workouts yet — log one to start tracking your progress.</p>
          <Link
            to="/workouts/new"
            className="inline-block mt-2 rounded-2xl bg-blue-600 hover:bg-blue-500 px-5 py-3 font-semibold"
          >
            Start your first workout
          </Link>
        </div>
      )}

      {!loading && !error && !isEmpty && (
        <section className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          <div className="lg:col-span-2">
            <VolumeOverTime data={series} />
          </div>
          <WeeklyWorkouts data={weeks} />
          <MuscleGroupBars week={currentWeek} />
        </section>
      )}
    </main>
  );
}
