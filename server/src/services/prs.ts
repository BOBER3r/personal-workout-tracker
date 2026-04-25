// Pure PR computation functions — NO Prisma client, only @prisma/client types.
// All inputs are shaped like what routes/stats.ts and routes/workouts.ts
// fetch from the DB. Callers MUST pre-sort sets in canonical order:
//   workout.date asc → workoutExercise.order asc → set.order asc
//
// UTC BUCKETING RATIONALE: Same as services/stats.ts — UTC-day keys are stable
// and deterministic across timezones. Callers format ticks for display.
//
// PR DEFINITIONS (locked):
//   Weight PR: a set whose weight strictly exceeds the user's previous max weight
//              for that exercise across ALL prior sets in the canonical walk.
//              Same weight repeated → NOT a weight PR.
//   Reps PR:   a set whose reps strictly exceeds the user's previous max reps AT
//              THAT EXACT WEIGHT for that exercise.
//              Same (weight, reps) repeated → NOT a reps PR.
//   e1RM:      weight × (1 + reps/30) (Epley formula). Returns 0 when reps === 0
//              to avoid inflating "empty" sets. Used only for the chart.
import type { Set as PrismaSet } from '@prisma/client';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Input shape for both computeExerciseSeries and computeSetPRFlags.
 * Tolerant weight type: in production Prisma returns Prisma.Decimal;
 * in tests we pass plain numbers. Number(weight) coerces both safely.
 */
export type SetWithContext = Pick<PrismaSet, 'id' | 'order' | 'reps'> & {
  weight: number | { toNumber(): number };
  workoutExercise: {
    exerciseId: string;
    order: number;
    workout: { id: string; date: Date };
  };
};

export type ExercisePoint = {
  date: string;       // YYYY-MM-DD UTC
  maxWeight: number;
  maxReps: number;
  e1RM: number;       // max Epley e1RM across all sets for that day
};

export type SetWithPRFlags<T> = T & { isPRWeight: boolean; isPRReps: boolean };

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** YYYY-MM-DD in UTC. Stable across timezones. Mirrors services/stats.ts. */
function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// ─── Public functions ─────────────────────────────────────────────────────────

/**
 * Epley one-rep-max estimate.
 * Returns 0 when reps === 0 (clamped — a zero-rep "set" adds no signal).
 */
export function epleyE1RM(weight: number, reps: number): number {
  if (reps === 0) return 0;
  return weight * (1 + reps / 30);
}

/**
 * Walk sets in chronological order (caller MUST pre-sort by:
 *   workout.date asc → workoutExercise.order asc → set.order asc).
 * Aggregate per UTC day → returns one ExercisePoint per day.
 *   maxWeight = max weight across all sets that day for this exercise
 *   maxReps   = max reps across all sets that day (irrespective of weight)
 *   e1RM      = max(epleyE1RM(w, r)) across the day's sets
 * Days where every set has reps === 0 OR weight <= 0 are skipped (no usable data).
 * Returns sorted by date ascending. Empty input → [].
 */
export function computeExerciseSeries(setsInOrder: SetWithContext[]): ExercisePoint[] {
  const buckets = new Map<
    string,
    { maxWeight: number; maxReps: number; e1RM: number; hasUsable: boolean }
  >();

  for (const s of setsInOrder) {
    const w = Number(s.weight);
    const r = s.reps;

    // Skip sets with no usable data
    if (w <= 0 || r === 0) continue;

    const key = utcDateKey(s.workoutExercise.workout.date);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { maxWeight: -Infinity, maxReps: -Infinity, e1RM: 0, hasUsable: false };
      buckets.set(key, bucket);
    }

    bucket.hasUsable = true;
    if (w > bucket.maxWeight) bucket.maxWeight = w;
    if (r > bucket.maxReps) bucket.maxReps = r;
    const e = epleyE1RM(w, r);
    if (e > bucket.e1RM) bucket.e1RM = e;
  }

  return [...buckets.entries()]
    .filter(([, b]) => b.hasUsable)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, b]) => ({
      date,
      maxWeight: b.maxWeight,
      maxReps: b.maxReps,
      e1RM: b.e1RM,
    }));
}

/**
 * Walk sets in chronological order (same sort contract as above).
 * Maintains per-exercise accumulators:
 *   bestWeight:       Map<exerciseId, number>
 *   bestRepsAtWeight: Map<exerciseId, Map<weight, number>>
 *
 * For each set, BEFORE updating accumulators:
 *   isPRWeight = weight > bestWeight.get(exerciseId) ?? -Infinity  (strictly greater)
 *   isPRReps   = reps > bestRepsAtWeight.get(exerciseId)?.get(weight) ?? -Infinity
 *
 * Then update accumulators. Strict inequality means exact duplicates are NOT PRs.
 */
export function computeSetPRFlags<T extends SetWithContext>(
  setsInOrder: T[],
): Array<SetWithPRFlags<T>> {
  const bestWeight = new Map<string, number>();
  const bestRepsAtWeight = new Map<string, Map<number, number>>();

  return setsInOrder.map((s) => {
    const exerciseId = s.workoutExercise.exerciseId;
    const w = Number(s.weight);
    const r = s.reps;

    const prevBestWeight = bestWeight.get(exerciseId) ?? -Infinity;
    const prevBestReps =
      bestRepsAtWeight.get(exerciseId)?.get(w) ?? -Infinity;

    const isPRWeight = w > prevBestWeight;
    const isPRReps = r > prevBestReps;

    // Update accumulators AFTER comparison (so duplicates are not PRs)
    if (w > prevBestWeight) {
      bestWeight.set(exerciseId, w);
    }

    const repsMap = bestRepsAtWeight.get(exerciseId) ?? new Map<number, number>();
    const prevRepsAtW = repsMap.get(w) ?? -Infinity;
    if (r > prevRepsAtW) {
      repsMap.set(w, r);
    }
    bestRepsAtWeight.set(exerciseId, repsMap);

    return { ...s, isPRWeight, isPRReps };
  });
}
