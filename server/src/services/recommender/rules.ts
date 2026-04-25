// Deterministic rules-based recommender. Source of truth for the response shape.
// The Prisma client is passed in (rather than imported) so unit tests can pass
// a fake client without vi.mock plumbing.
import type { PrismaClient } from '@prisma/client';
import type { RecommendInput, WorkoutSuggestion } from './types';

// ─── Goal → protocol map ──────────────────────────────────────────────────────
type Protocol = { sets: number; reps: number; restSeconds: number };
const PROTOCOL: Record<RecommendInput['goal'], Protocol> = {
  'strength':    { sets: 5, reps: 5,  restSeconds: 180 },
  'hypertrophy': { sets: 4, reps: 10, restSeconds: 90  },
  'endurance':   { sets: 3, reps: 15, restSeconds: 60  },
  'fat-loss':    { sets: 3, reps: 12, restSeconds: 45  },
};

const TARGET_MIN = 4;
const TARGET_MAX = 7;
const MIN_VIABLE = 3; // below this we widen filters

function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

// Deterministic sort: primaryMuscle asc, then name asc. Same input → same output.
function sortDeterministic<T extends { primaryMuscle: string; name: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    a.primaryMuscle === b.primaryMuscle
      ? a.name.localeCompare(b.name)
      : a.primaryMuscle.localeCompare(b.primaryMuscle),
  );
}

// ─── Public API ───────────────────────────────────────────────────────────────

// Widen for ${TARGET_MIN}-${TARGET_MAX} exercises. Filters in order:
//  1. equipment ⊇ requested AND primaryMuscle ∈ focus
//  2. ignore equipment, keep focus (with `notes: 'Substituting equipment due to limited matches'` on each block)
//  3. final fallback: alphabetical first 4 by name
export async function recommendByRules(
  input: RecommendInput,
  db: Pick<PrismaClient, 'exercise'>,
): Promise<WorkoutSuggestion> {
  const equipmentLower = input.equipment.map((e) => e.toLowerCase());

  // Pass 1: strict filter
  const strict = await db.exercise.findMany({
    where: {
      primaryMuscle: { in: input.focus as unknown as string[] },
      ...(equipmentLower.length > 0
        ? { equipment: { in: equipmentLower } }
        : {}),
    },
    select: { slug: true, name: true, primaryMuscle: true, equipment: true },
  });

  let pool = sortDeterministic(strict);
  let widened = false;

  // Pass 2: widen by dropping equipment filter
  if (pool.length < MIN_VIABLE) {
    const focusOnly = await db.exercise.findMany({
      where: { primaryMuscle: { in: input.focus as unknown as string[] } },
      select: { slug: true, name: true, primaryMuscle: true, equipment: true },
    });
    pool = sortDeterministic(focusOnly);
    widened = true;
  }

  // Pass 3: final fallback — first 4 alphabetical
  if (pool.length < MIN_VIABLE) {
    const any = await db.exercise.findMany({
      orderBy: { name: 'asc' },
      take: TARGET_MIN,
      select: { slug: true, name: true, primaryMuscle: true, equipment: true },
    });
    pool = any;
    widened = true;
  }

  // Pick — capped at TARGET_MAX, floored at MIN_VIABLE where available.
  const limit = Math.min(pool.length, TARGET_MAX);
  const picked = pool.slice(0, Math.max(MIN_VIABLE, Math.min(limit, TARGET_MAX)));

  const protocol = PROTOCOL[input.goal];
  const blocks = picked.map((ex) => ({
    exerciseSlug: ex.slug,
    exerciseName: ex.name,
    sets: protocol.sets,
    reps: protocol.reps,
    restSeconds: protocol.restSeconds,
    ...(widened ? { notes: 'Substituting equipment due to limited matches' } : {}),
  }));

  const title = `${capitalize(input.goal)} session — ${input.focus.join(' & ')}`;
  return { title, blocks };
}
