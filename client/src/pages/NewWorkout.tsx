import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Exercise } from '../api/exercises';
import {
  addExercise,
  addSet,
  createWorkout,
  getWorkout,
  removeExercise,
  updateSet,
  updateWorkout,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from '../api/workouts';
import { ExercisePicker } from '../components/ExercisePicker';

/**
 * NewWorkout page — serves both /workouts/new and /workouts/:id.
 *
 * On mount:
 * - If no :id in URL, POST /api/workouts to create a draft, then navigate to
 *   /workouts/<id> with { replace: true } so refresh works.
 * - If :id present, GET /api/workouts/:id to restore the workout.
 *
 * Sets are persisted on blur via PATCH /api/workouts/:id/exercises/:weId/sets/:setId.
 */
export default function NewWorkout() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [savingTitle, setSavingTitle] = useState(false);

  // Title managed as local state, synced to server on blur
  const [title, setTitle] = useState('');
  const titleRef = useRef(title);
  titleRef.current = title;

  // ─── Mount: create or load workout ─────────────────────────────────────────

  useEffect(() => {
    const ctrl = new AbortController();

    async function init() {
      setLoading(true);
      setError(null);
      try {
        if (!id) {
          // Create a new draft workout, then redirect to its URL
          const data = await createWorkout({}, ctrl.signal);
          navigate(`/workouts/${data.workout.id}`, { replace: true });
          return;
        }
        // Load existing workout
        const data = await getWorkout(id, ctrl.signal);
        setWorkout(data.workout);
        setTitle(data.workout.title ?? '');
      } catch (e: unknown) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load workout');
      } finally {
        setLoading(false);
      }
    }

    void init();
    return () => ctrl.abort();
  }, [id, navigate]);

  // ─── Title autosave on blur ─────────────────────────────────────────────────

  async function onTitleBlur() {
    if (!workout) return;
    const newTitle = titleRef.current;
    if (newTitle === (workout.title ?? '')) return; // no change
    setSavingTitle(true);
    try {
      const data = await updateWorkout(workout.id, { title: newTitle || undefined });
      setWorkout(data.workout);
    } catch {
      // Silently ignore save errors — workout data is still in DB from last successful save
    } finally {
      setSavingTitle(false);
    }
  }

  // ─── Exercise picker callback ───────────────────────────────────────────────

  const onExerciseSelect = useCallback(
    async (exercise: Exercise) => {
      if (!workout) return;
      setShowPicker(false);
      try {
        const data = await addExercise(workout.id, exercise.id);
        setWorkout((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            exercises: [...prev.exercises, data.workoutExercise],
          };
        });
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to add exercise');
      }
    },
    [workout],
  );

  // ─── Remove exercise ────────────────────────────────────────────────────────

  async function onRemoveExercise(weId: string) {
    if (!workout) return;
    try {
      await removeExercise(workout.id, weId);
      setWorkout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          exercises: prev.exercises.filter((we) => we.id !== weId),
        };
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to remove exercise');
    }
  }

  // ─── Add a set to a workoutExercise ────────────────────────────────────────

  async function onAddSet(we: WorkoutExercise) {
    if (!workout) return;
    try {
      const data = await addSet(workout.id, we.id, { reps: 0, weight: 0 });
      setWorkout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          exercises: prev.exercises.map((e) =>
            e.id === we.id ? { ...e, sets: [...e.sets, data.set] } : e,
          ),
        };
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to add set');
    }
  }

  // ─── Update set fields (called on blur from input) ──────────────────────────

  async function onSetBlur(
    we: WorkoutExercise,
    set: WorkoutSet,
    field: 'reps' | 'weight' | 'rpe',
    raw: string,
  ) {
    if (!workout) return;
    const num = raw === '' ? null : parseFloat(raw);
    if (num === null && field !== 'rpe') return; // reps/weight cannot be empty
    const body =
      field === 'rpe'
        ? { rpe: num }
        : field === 'reps'
          ? { reps: Math.max(0, Math.round(num ?? 0)) }
          : { weight: Math.max(0, num ?? 0) };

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
      // Silently ignore — transient save errors don't need to block UX
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <main className="min-h-screen p-4 flex items-center justify-center">
        <p className="text-slate-400" data-testid="workout-loading">
          Loading…
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen p-4 flex items-center justify-center">
        <p className="text-red-400" data-testid="workout-error">
          {error}
        </p>
      </main>
    );
  }

  if (!workout) return null;

  return (
    <main className="min-h-screen bg-slate-950 pb-32" data-testid="new-workout-page">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-slate-950/90 backdrop-blur px-4 py-3 flex items-center gap-3 border-b border-slate-800">
        <button
          onClick={() => navigate('/dashboard')}
          className="text-slate-400 hover:text-white text-sm"
          aria-label="Back to dashboard"
          data-testid="workout-back"
        >
          ← Back
        </button>
        <div className="flex-1 min-w-0">
          <input
            type="text"
            placeholder="Workout title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => void onTitleBlur()}
            className="w-full bg-transparent font-semibold text-base placeholder-slate-500 outline-none truncate"
            aria-label="Workout title"
            data-testid="workout-title-input"
          />
        </div>
        {savingTitle && (
          <span className="text-slate-500 text-xs shrink-0" aria-live="polite">
            Saving…
          </span>
        )}
        <button
          onClick={() => navigate('/dashboard')}
          className="shrink-0 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-sm font-semibold"
          data-testid="workout-finish"
        >
          Finish
        </button>
      </header>

      {/* Exercises list */}
      <div className="px-4 pt-4 space-y-6">
        {workout.exercises.length === 0 && (
          <p className="text-slate-400 text-sm text-center pt-8" data-testid="workout-no-exercises">
            No exercises yet. Tap &ldquo;Add exercise&rdquo; to begin.
          </p>
        )}

        {workout.exercises.map((we) => (
          <section
            key={we.id}
            className="rounded-xl bg-slate-900 overflow-hidden"
            data-testid={`workout-exercise-${we.id}`}
          >
            {/* Exercise header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div>
                <p className="font-semibold text-sm">{we.exercise.name}</p>
                <p className="text-xs text-slate-400 capitalize">
                  {we.exercise.primaryMuscle} · {we.exercise.equipment}
                </p>
              </div>
              <button
                onClick={() => void onRemoveExercise(we.id)}
                className="text-slate-500 hover:text-red-400 text-sm px-2 py-1 rounded"
                aria-label={`Remove ${we.exercise.name}`}
                data-testid={`workout-remove-exercise-${we.id}`}
              >
                Remove
              </button>
            </div>

            {/* Sets table */}
            <div className="px-4 pt-2 pb-1 overflow-x-auto">
              <table className="w-full text-sm" data-testid={`workout-sets-table-${we.id}`}>
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="pb-1 pr-3 font-normal w-8">#</th>
                    <th className="pb-1 pr-3 font-normal">Reps</th>
                    <th className="pb-1 pr-3 font-normal">kg</th>
                    <th className="pb-1 font-normal">RPE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {we.sets.map((set, idx) => (
                    <SetRow
                      key={set.id}
                      index={idx + 1}
                      set={set}
                      we={we}
                      onBlur={onSetBlur}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add set button */}
            <div className="px-4 pb-3 pt-1">
              <button
                onClick={() => void onAddSet(we)}
                className="w-full rounded-lg border border-slate-700 py-2 text-sm text-slate-300 hover:bg-slate-800 transition-colors"
                data-testid={`workout-add-set-${we.id}`}
              >
                + Add set
              </button>
            </div>
          </section>
        ))}
      </div>

      {/* Sticky bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-6 pt-3 bg-gradient-to-t from-slate-950 to-transparent">
        <button
          onClick={() => setShowPicker(true)}
          className="w-full rounded-2xl bg-blue-600 hover:bg-blue-500 py-4 text-base font-semibold transition-colors"
          data-testid="workout-add-exercise"
        >
          Add exercise
        </button>
      </div>

      {/* Exercise picker modal */}
      {showPicker && (
        <ExercisePicker
          onSelect={onExerciseSelect}
          onClose={() => setShowPicker(false)}
        />
      )}
    </main>
  );
}

// ─── SetRow sub-component ─────────────────────────────────────────────────────

type SetRowProps = {
  index: number;
  set: WorkoutSet;
  we: WorkoutExercise;
  onBlur: (
    we: WorkoutExercise,
    set: WorkoutSet,
    field: 'reps' | 'weight' | 'rpe',
    raw: string,
  ) => Promise<void>;
};

function SetRow({ index, set, we, onBlur }: SetRowProps) {
  const [reps, setReps] = useState(String(set.reps));
  const [weight, setWeight] = useState(String(set.weight));
  const [rpe, setRpe] = useState(set.rpe != null ? String(set.rpe) : '');

  return (
    <tr data-testid={`workout-set-row-${set.id}`}>
      <td className="py-1.5 pr-3 text-slate-500 text-xs">{index}</td>
      <td className="py-1.5 pr-3">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={reps}
          onChange={(e) => setReps(e.target.value)}
          onBlur={() => void onBlur(we, set, 'reps', reps)}
          className="w-16 rounded bg-slate-800 px-2 py-1 text-sm text-right"
          aria-label={`Set ${index} reps`}
          data-testid={`set-reps-${set.id}`}
        />
      </td>
      <td className="py-1.5 pr-3">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={0.5}
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          onBlur={() => void onBlur(we, set, 'weight', weight)}
          className="w-20 rounded bg-slate-800 px-2 py-1 text-sm text-right"
          aria-label={`Set ${index} weight`}
          data-testid={`set-weight-${set.id}`}
        />
      </td>
      <td className="py-1.5">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={10}
          step={0.5}
          placeholder="—"
          value={rpe}
          onChange={(e) => setRpe(e.target.value)}
          onBlur={() => void onBlur(we, set, 'rpe', rpe)}
          className="w-16 rounded bg-slate-800 px-2 py-1 text-sm text-right placeholder-slate-600"
          aria-label={`Set ${index} RPE`}
          data-testid={`set-rpe-${set.id}`}
        />
      </td>
    </tr>
  );
}
