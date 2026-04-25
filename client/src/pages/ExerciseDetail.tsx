import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { getExercise, type Exercise } from '../api/exercises';
import { getExercisePRs, type ExercisePoint } from '../api/stats';
import { ExercisePR } from '../components/charts/ExercisePR';

export default function ExerciseDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [points, setPoints] = useState<ExercisePoint[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    const exercisePromise = getExercise(slug, ctrl.signal);
    const prsPromise = user
      ? getExercisePRs(slug, ctrl.signal)
      : Promise.resolve({ points: [] });
    Promise.all([exercisePromise, prsPromise])
      .then(([ex, pr]) => {
        setExercise(ex);
        setPoints(pr.points);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load exercise');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [slug, user]);

  if (loading)
    return (
      <main className="p-4 text-slate-400" data-testid="exercise-loading">
        Loading…
      </main>
    );
  if (error)
    return (
      <main className="p-4 text-red-400" data-testid="exercise-error">
        {error}
      </main>
    );
  if (!exercise) return null;

  return (
    <main className="min-h-screen p-4 space-y-4" data-testid="exercise-detail-page">
      <Link to="/library" className="text-slate-400 text-sm">
        ← Library
      </Link>
      <header>
        <h1 className="text-2xl font-bold">{exercise.name}</h1>
        <p className="text-sm text-slate-400 capitalize">
          {exercise.primaryMuscle} · {exercise.equipment}
        </p>
      </header>
      {exercise.mediaUrl && (
        <img src={exercise.mediaUrl} alt={exercise.name} className="rounded-2xl w-full" />
      )}
      {exercise.instructions && (
        <p className="text-sm text-slate-300 whitespace-pre-wrap">{exercise.instructions}</p>
      )}

      {user &&
        (points && points.length > 0 ? (
          <ExercisePR data={points} />
        ) : (
          <p className="text-slate-400 text-sm" data-testid="exercise-no-data">
            No data yet — log this exercise to see your PRs.
          </p>
        ))}
    </main>
  );
}
