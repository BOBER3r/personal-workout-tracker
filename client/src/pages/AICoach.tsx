import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { recommendWorkout, type Goal, type RecommendResponse } from '../api/ai';
import { createWorkout } from '../api/workouts';
import { getExercise } from '../api/exercises';
import { addExercise } from '../api/workouts';
import { createPlan } from '../api/plans';

// ─── Constants ────────────────────────────────────────────────────────────────

const GOALS: Goal[] = ['strength', 'hypertrophy', 'endurance', 'fat-loss'];
const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core'];
const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'bodyweight', 'cable', 'kettlebell'];

const GOAL_LABELS: Record<Goal, string> = {
  strength: 'Strength',
  hypertrophy: 'Hypertrophy',
  endurance: 'Endurance',
  'fat-loss': 'Fat Loss',
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function AICoach() {
  const navigate = useNavigate();
  const [goal, setGoal] = useState<Goal>('hypertrophy');
  const [equipment, setEquipment] = useState<string[]>(['barbell', 'dumbbell']);
  const [focus, setFocus] = useState<string[]>(['chest']);
  const [duration, setDuration] = useState(45);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendResponse | null>(null);
  const [starting, setStarting] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);

  function toggleChip(arr: string[], v: string): string[] {
    return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  }

  async function onGenerate() {
    if (focus.length === 0) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await recommendWorkout({ goal, equipment, focus, durationMinutes: duration });
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate workout');
    } finally {
      setLoading(false);
    }
  }

  // "Start this workout":
  //  1. POST /api/workouts → new workout
  //  2. For each block, resolve slug → exerciseId via /api/exercises/:slug,
  //     then POST /api/workouts/:id/exercises (sequentially to preserve order)
  //  3. navigate(`/workouts/${id}`)
  async function onStart() {
    if (!result) return;
    setStarting(true);
    setError(null);
    try {
      const { workout } = await createWorkout({ title: result.workout.title });
      for (const block of result.workout.blocks) {
        try {
          const exercise = await getExercise(block.exerciseSlug);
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

  // "Save as plan":
  //  1. Convert the current recommendation to a single-day plan
  //  2. POST /api/plans → new plan
  //  3. navigate(`/plans/${plan.id}`)
  async function onSavePlan() {
    if (!result) return;
    setSavingPlan(true);
    setError(null);
    try {
      const { plan } = await createPlan({
        title: result.workout.title,
        goal,
        durationWeeks: 4, // sensible default; no multi-week editor UI in this sprint
        days: [
          {
            dayIndex: 0,
            title: result.workout.title,
            exercises: result.workout.blocks.map((b) => ({
              exerciseSlug: b.exerciseSlug,
              sets: b.sets,
              reps: b.reps,
              restSeconds: b.restSeconds,
              notes: b.notes,
            })),
          },
        ],
      });
      navigate(`/plans/${plan.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save plan');
    } finally {
      setSavingPlan(false);
    }
  }

  return (
    <main className="min-h-screen p-4 space-y-5" data-testid="coach-page">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">AI Coach</h1>
        <p className="text-sm text-slate-400 mt-1">
          Generate a personalised workout based on your goal and available equipment.
        </p>
      </header>

      <div className="rounded-2xl bg-slate-900 p-4 space-y-5">
        {/* ── Goal ── */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Goal
          </legend>
          <div className="flex flex-wrap gap-2" data-testid="coach-goal-group">
            {GOALS.map((g) => (
              <label
                key={g}
                className={`flex items-center gap-2 cursor-pointer rounded-xl px-3 py-2 text-sm font-medium border transition-colors ${
                  goal === g
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <input
                  type="radio"
                  name="goal"
                  value={g}
                  checked={goal === g}
                  onChange={() => setGoal(g)}
                  className="sr-only"
                  data-testid={`coach-goal-${g}`}
                />
                {GOAL_LABELS[g]}
              </label>
            ))}
          </div>
        </fieldset>

        {/* ── Focus muscles ── */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Focus muscles <span className="text-slate-500 normal-case">(select at least 1)</span>
          </legend>
          <div className="flex flex-wrap gap-2" data-testid="coach-focus-group">
            {MUSCLES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFocus(toggleChip(focus, m))}
                className={`rounded-xl px-3 py-1.5 text-sm font-medium border transition-colors capitalize ${
                  focus.includes(m)
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
                data-testid={`coach-focus-${m}`}
              >
                {m}
              </button>
            ))}
          </div>
        </fieldset>

        {/* ── Equipment ── */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Equipment <span className="text-slate-500 normal-case">(leave empty for bodyweight)</span>
          </legend>
          <div className="flex flex-wrap gap-2" data-testid="coach-equipment-group">
            {EQUIPMENT.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEquipment(toggleChip(equipment, e))}
                className={`rounded-xl px-3 py-1.5 text-sm font-medium border transition-colors capitalize ${
                  equipment.includes(e)
                    ? 'bg-emerald-700 border-emerald-600 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
                data-testid={`coach-equip-${e}`}
              >
                {e}
              </button>
            ))}
          </div>
        </fieldset>

        {/* ── Duration ── */}
        <div className="space-y-2">
          <label
            htmlFor="coach-duration"
            className="text-xs font-semibold uppercase tracking-wider text-slate-400"
          >
            Duration: <span className="text-white font-bold">{duration} min</span>
          </label>
          <input
            id="coach-duration"
            type="range"
            min={15}
            max={120}
            step={5}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full accent-blue-500"
            data-testid="coach-duration"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>15 min</span>
            <span>120 min</span>
          </div>
        </div>

        {/* ── Generate button ── */}
        <button
          type="button"
          onClick={() => void onGenerate()}
          disabled={loading || focus.length === 0}
          className="w-full rounded-2xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:opacity-40 px-4 py-3 font-semibold text-white transition-colors"
          data-testid="coach-generate"
        >
          {loading ? 'Generating…' : 'Generate workout'}
        </button>
      </div>

      {/* ── Error ── */}
      {error && (
        <p className="text-red-400 text-sm rounded-lg bg-red-950/40 px-4 py-3" data-testid="coach-error">
          {error}
        </p>
      )}

      {/* ── Result card ── */}
      {result && (
        <section
          className="rounded-2xl bg-slate-900 p-4 space-y-4 border border-slate-800"
          data-testid="coach-result"
        >
          <header className="flex flex-wrap items-start gap-2">
            <h2 className="font-bold text-lg flex-1" data-testid="coach-workout-title">
              {result.workout.title}
            </h2>
            {result.provider === 'openrouter' ? (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-emerald-700/80 px-2.5 py-0.5 text-xs font-medium text-emerald-100"
                data-testid="coach-badge-ai"
              >
                AI
                {result.model && (
                  <span className="text-emerald-300/70 font-normal">· {result.model}</span>
                )}
              </span>
            ) : (
              <span
                className="inline-flex items-center rounded-full bg-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-200"
                data-testid="coach-badge-rules"
              >
                Smart suggestion
              </span>
            )}
          </header>

          <ul className="space-y-2" data-testid="coach-blocks">
            {result.workout.blocks.map((b, i) => (
              <li
                key={i}
                className="rounded-xl bg-slate-800 px-3 py-3"
                data-testid={`coach-block-${i}`}
              >
                <Link
                  to={`/library/${b.exerciseSlug}`}
                  className="font-semibold text-blue-300 hover:text-blue-200 underline underline-offset-2"
                >
                  {b.exerciseName}
                </Link>
                <div className="text-sm text-slate-300 mt-0.5">
                  {b.sets} sets × {b.reps} reps · rest {b.restSeconds}s
                </div>
                {b.notes && (
                  <p className="text-xs text-slate-400 mt-1 italic">{b.notes}</p>
                )}
              </li>
            ))}
          </ul>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => void onStart()}
              disabled={starting}
              className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-40 px-4 py-3 font-semibold text-white transition-colors"
              data-testid="coach-start"
            >
              {starting ? 'Starting…' : 'Start this workout'}
            </button>
            <button
              type="button"
              onClick={() => void onSavePlan()}
              disabled={savingPlan}
              className="w-full rounded-2xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-40 px-4 py-3 font-semibold text-white transition-colors"
              data-testid="coach-save-plan"
            >
              {savingPlan ? 'Saving…' : 'Save as plan'}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
