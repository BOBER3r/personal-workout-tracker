// Pure aggregation functions — NO Prisma client, only @prisma/client types.
// All inputs are the workout shape returned by routes/stats.ts findMany.
//
// UTC BUCKETING RATIONALE: Workout `date` is stored as DateTime (UTC) in Postgres.
// Bucketing by local server time would produce different keys at the day boundary
// for users in different timezones. UTC keys are stable and deterministic for tests.
// The client formats axis ticks back to a friendly local label.
import type { Workout, WorkoutExercise, Exercise, Set as PrismaSet } from '@prisma/client';

// ─── Types ────────────────────────────────────────────────────────────────────

export type WorkoutWithRelations = Workout & {
  exercises: (WorkoutExercise & {
    exercise: Pick<Exercise, 'id' | 'primaryMuscle'>;
    sets: Pick<PrismaSet, 'reps' | 'weight'>[];
  })[];
};

export type VolumePoint = { date: string; volume: number };

export type WeeklyEntry = {
  weekStart: string;                            // YYYY-MM-DD, ISO Monday
  workouts: number;
  volume: number;
  muscleGroupCounts: Record<MuscleGroup, number>;
};

// ─── Muscle taxonomy (matches client/src/pages/Library.tsx:6) ─────────────────
export const MUSCLE_GROUPS = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core', 'other',
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

const KNOWN: ReadonlySet<string> = new Set(MUSCLE_GROUPS.slice(0, -1));

export function normalizeMuscle(raw: string | null | undefined): MuscleGroup {
  const v = (raw ?? '').toLowerCase().trim();
  return (KNOWN.has(v) ? v : 'other') as MuscleGroup;
}

// ─── Date helpers (UTC-based — see rationale above) ──────────────────────────

/** YYYY-MM-DD in UTC. Stable across timezones. */
function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * ISO Monday start in UTC. Avoids date-fns `startOfISOWeek` which respects
 * the host timezone. We need a UTC-stable bucket so two users in different TZs
 * see the same totals. Returns YYYY-MM-DD.
 */
function isoMondayUtc(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  // getUTCDay(): 0=Sun..6=Sat. Convert to 0=Mon..6=Sun, then back-shift to Monday.
  const dow = (t.getUTCDay() + 6) % 7; // 0=Mon..6=Sun
  t.setUTCDate(t.getUTCDate() - dow);
  return t.toISOString().slice(0, 10);
}

// ─── Public functions ─────────────────────────────────────────────────────────

/**
 * Sum reps*weight per UTC day across all sets in all workouts.
 * Returns sorted-ascending series; empty array if input is empty.
 */
export function computeVolumeSeries(workouts: WorkoutWithRelations[]): VolumePoint[] {
  const buckets = new Map<string, number>();
  for (const w of workouts) {
    const key = utcDateKey(w.date);
    let v = buckets.get(key) ?? 0;
    for (const we of w.exercises) {
      for (const s of we.sets) {
        // s.weight is Prisma.Decimal in prod, plain number in test mocks
        v += s.reps * Number(s.weight);
      }
    }
    buckets.set(key, v);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, volume]) => ({ date, volume }));
}

/**
 * Bucket workouts by ISO Monday (UTC). For each bucket compute:
 *  - workouts: count of distinct workouts in the bucket
 *  - volume:   sum of reps*weight across all sets
 *  - muscleGroupCounts: increment by 1 per WorkoutExercise occurrence
 *    (NOT distinct exercises) — counts how often each muscle group was trained.
 */
export function computeWeeklySummary(workouts: WorkoutWithRelations[]): WeeklyEntry[] {
  const buckets = new Map<string, WeeklyEntry>();
  for (const w of workouts) {
    const weekStart = isoMondayUtc(w.date);
    let entry = buckets.get(weekStart);
    if (!entry) {
      entry = {
        weekStart,
        workouts: 0,
        volume: 0,
        muscleGroupCounts: Object.fromEntries(MUSCLE_GROUPS.map((m) => [m, 0])) as Record<MuscleGroup, number>,
      };
      buckets.set(weekStart, entry);
    }
    entry.workouts += 1;
    for (const we of w.exercises) {
      const mg = normalizeMuscle(we.exercise.primaryMuscle);
      entry.muscleGroupCounts[mg] += 1;
      for (const s of we.sets) entry.volume += s.reps * Number(s.weight);
    }
  }
  return [...buckets.values()].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1));
}
