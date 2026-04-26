import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getWorkout, updateSet, type Workout, type WorkoutExercise, type WorkoutSet } from '../api/workouts';

/**
 * Session page — /session/:id
 *
 * Focused, mobile-first per-exercise player. Loads the workout once on mount
 * via GET /api/workouts/:id, then navigates exercises with local state only
 * (no refetch on Prev/Next). Set inputs blur-save via PATCH; Done button marks
 * a set completed via PATCH { completed: true }.
 */
export default function Session() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ─── Mount: load workout once ──────────────────────────────────────────────

  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    getWorkout(id, ctrl.signal)
      .then((data) => setWorkout(data.workout))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load workout');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [id]);

  // ─── Set blur handler (reps / weight) ─────────────────────────────────────

  async function onSetBlur(
    we: WorkoutExercise,
    set: WorkoutSet,
    field: 'reps' | 'weight',
    raw: string,
  ) {
    if (!workout) return;
    const num = parseFloat(raw);
    if (isNaN(num)) return;
    const body =
      field === 'reps'
        ? { reps: Math.max(0, Math.round(num)) }
        : { weight: Math.max(0, num) };
    try {
      const data = await updateSet(workout.id, we.id, set.id, body);
      setWorkout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          exercises: prev.exercises.map((e) =>
            e.id === we.id
              ? { ...e, sets: e.sets.map((s) => (s.id === set.id ? data.set : s)) }
              : e,
          ),
        };
      });
    } catch {
      // Silently ignore transient save errors
    }
  }

  // ─── Done button handler ───────────────────────────────────────────────────

  async function onSetCompleted(we: WorkoutExercise, set: WorkoutSet) {
    if (!workout) return;
    try {
      const data = await updateSet(workout.id, we.id, set.id, { completed: true });
      setWorkout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          exercises: prev.exercises.map((e) =>
            e.id === we.id
              ? { ...e, sets: e.sets.map((s) => (s.id === set.id ? data.set : s)) }
              : e,
          ),
        };
      });
    } catch {
      // Silently ignore transient save errors
    }
  }

  // ─── Loading / error / null gates ─────────────────────────────────────────

  if (loading) {
    return (
      <main className="min-h-screen p-4 flex items-center justify-center" data-testid="session-page">
        <p className="text-slate-400" data-testid="session-loading">
          Loading…
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen p-4 flex items-center justify-center" data-testid="session-page">
        <p className="text-red-400" data-testid="session-error">
          {error}
        </p>
      </main>
    );
  }

  if (!workout) return null;

  // ─── Empty-state gate ──────────────────────────────────────────────────────

  if (workout.exercises.length === 0) {
    return (
      <main className="min-h-screen p-6 flex flex-col items-center justify-center gap-4 bg-slate-950" data-testid="session-page">
        <p className="text-slate-400 text-center" data-testid="session-empty">
          This workout has no exercises.
        </p>
        <button
          onClick={() => navigate('/dashboard')}
          className="rounded-2xl bg-blue-600 hover:bg-blue-500 px-6 py-3 font-semibold transition-colors"
          data-testid="session-empty-cta"
        >
          Back to dashboard
        </button>
      </main>
    );
  }

  // ─── Clamp exerciseIndex if workout changed ────────────────────────────────

  const safeIndex = Math.min(exerciseIndex, workout.exercises.length - 1);
  const currentExercise = workout.exercises[safeIndex];
  const ex = currentExercise.exercise;

  // ─── Instructions split ────────────────────────────────────────────────────

  const raw = ex.instructions ?? '';
  const segs = raw.split(/(?<=[.])\s+|\n+/).filter((s) => s.trim().length > 2);

  return (
    <main className="min-h-screen bg-slate-950 pb-32" data-testid="session-page">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-slate-950/90 backdrop-blur px-4 py-3 flex items-center gap-3 border-b border-slate-800">
        <button
          onClick={() => navigate('/dashboard')}
          className="text-slate-400 hover:text-white text-sm shrink-0"
          aria-label="Back to dashboard"
          data-testid="session-back"
        >
          ← Back
        </button>
        <span
          className="ml-auto shrink-0 rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300"
          data-testid="session-progress-chip"
        >
          Exercise {safeIndex + 1} of {workout.exercises.length}
        </span>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {/* 16:9 Media area */}
        {ex.mediaUrl ? (
          <MediaImage mediaUrl={ex.mediaUrl} fallback={ex.primaryMuscle} />
        ) : (
          <div
            className="aspect-video w-full rounded-2xl bg-slate-800 flex items-center justify-center text-slate-500 capitalize"
            data-testid="session-media-placeholder"
          >
            {ex.primaryMuscle}
          </div>
        )}

        {/* Exercise name */}
        <h1 className="text-2xl font-bold leading-tight" data-testid="session-exercise-name">
          {ex.name}
        </h1>

        {/* Muscle / equipment chips */}
        <div className="flex flex-wrap gap-2">
          <span
            className="rounded-full bg-blue-600 px-3 py-1 text-xs font-medium capitalize"
            data-testid="session-primary-muscle-chip"
          >
            {ex.primaryMuscle}
          </span>
          {ex.secondaryMuscles.map((m) => (
            <span
              key={m}
              className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300 capitalize"
              data-testid={`session-secondary-muscle-${m}`}
            >
              {m}
            </span>
          ))}
          <span
            className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300 capitalize"
            data-testid="session-equipment-chip"
          >
            {ex.equipment}
          </span>
        </div>

        {/* Target line — only when targets exist */}
        {(currentExercise.targetSets != null || currentExercise.targetReps != null) && (
          <p className="text-sm text-slate-300" data-testid="session-target-line">
            Target: {currentExercise.targetSets ?? '—'} × {currentExercise.targetReps ?? '—'}
          </p>
        )}

        {/* Instructions */}
        {raw.length > 0 && (
          segs.length >= 2 ? (
            <ol className="list-decimal list-inside space-y-1 text-sm text-slate-300" data-testid="session-instructions-list">
              {segs.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-slate-300" data-testid="session-instructions-text">
              {raw}
            </p>
          )
        )}

        {/* Set rows */}
        <section className="space-y-2">
          <h2 className="text-xs uppercase tracking-widest text-slate-500 font-medium">Sets</h2>
          {currentExercise.sets.map((set, idx) => (
            <SessionSetRow
              key={set.id}
              index={idx + 1}
              set={set}
              we={currentExercise}
              onBlur={onSetBlur}
              onDone={onSetCompleted}
            />
          ))}
        </section>
      </div>

      {/* Sticky bottom Prev / Next bar */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-6 pt-3 bg-gradient-to-t from-slate-950 to-transparent flex gap-3">
        {safeIndex > 0 ? (
          <button
            onClick={() => setExerciseIndex((i) => i - 1)}
            className="flex-1 rounded-2xl bg-slate-800 hover:bg-slate-700 py-4 text-base font-semibold transition-colors"
            data-testid="session-prev"
          >
            Prev
          </button>
        ) : (
          <div className="flex-1" />
        )}
        {safeIndex < workout.exercises.length - 1 ? (
          <button
            onClick={() => setExerciseIndex((i) => i + 1)}
            className="flex-1 rounded-2xl bg-blue-600 hover:bg-blue-500 py-4 text-base font-semibold transition-colors"
            data-testid="session-next"
          >
            Next
          </button>
        ) : (
          <button
            onClick={() => navigate(`/history/${workout.id}`)}
            className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-4 text-base font-semibold transition-colors"
            data-testid="session-finish"
          >
            Finish workout
          </button>
        )}
      </div>
    </main>
  );
}

// ─── MediaImage sub-component ──────────────────────────────────────────────────

type MediaImageProps = {
  mediaUrl: string;
  fallback: string;
};

function MediaImage({ mediaUrl, fallback }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="aspect-video w-full rounded-2xl bg-slate-800 flex items-center justify-center text-slate-500 capitalize"
        data-testid="session-media-placeholder"
      >
        {fallback}
      </div>
    );
  }

  return (
    <img
      src={mediaUrl}
      alt={fallback}
      className="aspect-video w-full object-cover rounded-2xl bg-slate-800"
      onError={() => setFailed(true)}
      data-testid="session-media"
    />
  );
}

// ─── SessionSetRow sub-component ──────────────────────────────────────────────

type SessionSetRowProps = {
  index: number;
  set: WorkoutSet;
  we: WorkoutExercise;
  onBlur: (we: WorkoutExercise, set: WorkoutSet, field: 'reps' | 'weight', raw: string) => Promise<void>;
  onDone: (we: WorkoutExercise, set: WorkoutSet) => Promise<void>;
};

function SessionSetRow({ index, set, we, onBlur, onDone }: SessionSetRowProps) {
  const [reps, setReps] = useState(String(set.reps));
  const [weight, setWeight] = useState(String(set.weight));

  return (
    <div
      className={`flex items-center gap-3 py-2 px-3 rounded-xl ${set.completed ? 'bg-emerald-950/30 ring-1 ring-emerald-700/40' : 'bg-slate-900'}`}
      data-testid={`session-set-row-${set.id}`}
    >
      <span className="w-6 text-slate-500 text-sm shrink-0">{index}</span>

      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        onBlur={() => void onBlur(we, set, 'reps', reps)}
        className={`min-h-12 w-20 rounded-lg bg-slate-800 px-3 text-base text-right ${set.completed ? 'line-through text-slate-500' : 'text-white'}`}
        aria-label={`Set ${index} reps`}
        data-testid={`session-set-reps-${set.id}`}
      />
      <span className="text-slate-500 text-xs">reps</span>

      <input
        type="number"
        inputMode="decimal"
        min={0}
        step={0.5}
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={() => void onBlur(we, set, 'weight', weight)}
        className={`min-h-12 w-24 rounded-lg bg-slate-800 px-3 text-base text-right ${set.completed ? 'line-through text-slate-500' : 'text-white'}`}
        aria-label={`Set ${index} weight`}
        data-testid={`session-set-weight-${set.id}`}
      />
      <span className="text-slate-500 text-xs">kg</span>

      <button
        type="button"
        onClick={() => void onDone(we, set)}
        className={`ml-auto min-h-12 min-w-16 rounded-lg px-4 text-sm font-semibold transition-colors ${
          set.completed
            ? 'bg-emerald-600 ring-2 ring-emerald-400 text-white'
            : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
        }`}
        aria-label={`Mark set ${index} done`}
        aria-pressed={set.completed}
        data-testid={`session-set-done-${set.id}`}
      >
        {set.completed ? '✓' : 'Done'}
      </button>
    </div>
  );
}
