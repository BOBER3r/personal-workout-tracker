import { describe, it, expect, vi } from 'vitest';
import { recommendByRules } from './rules';
import type { RecommendInput } from './types';

// ─── Fake DB helper ───────────────────────────────────────────────────────────

type ExRow = { slug: string; name: string; primaryMuscle: string; equipment: string };

function fakeDb(rows: ExRow[]) {
  return {
    exercise: {
      findMany: vi.fn(async (args: { where?: { primaryMuscle?: { in?: string[] }; equipment?: { in?: string[] } }; orderBy?: { name?: string }; take?: number } = {}) => {
        let out = rows.filter((r) => {
          const muscleOk = !args.where?.primaryMuscle?.in || args.where.primaryMuscle.in.includes(r.primaryMuscle);
          const equipOk = !args.where?.equipment?.in || args.where.equipment.in.includes(r.equipment);
          return muscleOk && equipOk;
        });
        if (args.orderBy?.name === 'asc') {
          out = [...out].sort((a, b) => a.name.localeCompare(b.name));
        }
        if (args.take) out = out.slice(0, args.take);
        return out;
      }),
    },
  } as ReturnType<typeof fakeDb>;
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const CHEST_ROWS: ExRow[] = [
  { slug: 'bench-press',  name: 'Bench Press',             primaryMuscle: 'chest', equipment: 'barbell'    },
  { slug: 'incline-db',   name: 'Incline Dumbbell Press',  primaryMuscle: 'chest', equipment: 'dumbbell'   },
  { slug: 'pushup',       name: 'Push-up',                 primaryMuscle: 'chest', equipment: 'bodyweight' },
  { slug: 'cable-fly',    name: 'Cable Fly',               primaryMuscle: 'chest', equipment: 'cable'      },
];

const BASE_INPUT: RecommendInput = {
  goal: 'hypertrophy',
  equipment: ['barbell', 'dumbbell', 'bodyweight'],
  focus: ['chest'],
  durationMinutes: 45,
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('recommendByRules', () => {
  it('strength → 5×5 with rest=180', async () => {
    const db = fakeDb(CHEST_ROWS);
    const result = await recommendByRules({ ...BASE_INPUT, goal: 'strength' }, db);
    expect(result.blocks.length).toBeGreaterThanOrEqual(3);
    for (const b of result.blocks) {
      expect(b.sets).toBe(5);
      expect(b.reps).toBe(5);
      expect(b.restSeconds).toBe(180);
    }
  });

  it('hypertrophy → 4×10 with rest=90', async () => {
    const db = fakeDb(CHEST_ROWS);
    const result = await recommendByRules({ ...BASE_INPUT, goal: 'hypertrophy' }, db);
    expect(result.blocks.length).toBeGreaterThanOrEqual(3);
    for (const b of result.blocks) {
      expect(b.sets).toBe(4);
      expect(b.reps).toBe(10);
      expect(b.restSeconds).toBe(90);
    }
  });

  it('endurance → 3×15 with rest=60', async () => {
    const db = fakeDb(CHEST_ROWS);
    const result = await recommendByRules({ ...BASE_INPUT, goal: 'endurance' }, db);
    for (const b of result.blocks) {
      expect(b.sets).toBe(3);
      expect(b.reps).toBe(15);
      expect(b.restSeconds).toBe(60);
    }
  });

  it('fat-loss → 3×12 with rest=45', async () => {
    const db = fakeDb(CHEST_ROWS);
    const result = await recommendByRules({ ...BASE_INPUT, goal: 'fat-loss' }, db);
    for (const b of result.blocks) {
      expect(b.sets).toBe(3);
      expect(b.reps).toBe(12);
      expect(b.restSeconds).toBe(45);
    }
  });

  it('filters exercises by equipment AND focus when pool is large enough', async () => {
    // Use a bigger pool so strict filter yields ≥3 and we DON'T widen.
    const bigChestRows: ExRow[] = [
      { slug: 'bench-press',    name: 'Bench Press',            primaryMuscle: 'chest', equipment: 'barbell'    },
      { slug: 'incline-db',     name: 'Incline Dumbbell Press', primaryMuscle: 'chest', equipment: 'dumbbell'   },
      { slug: 'db-fly',         name: 'Dumbbell Fly',           primaryMuscle: 'chest', equipment: 'dumbbell'   },
      { slug: 'cable-fly',      name: 'Cable Fly',              primaryMuscle: 'chest', equipment: 'cable'      },
      { slug: 'pushup',         name: 'Push-up',                primaryMuscle: 'chest', equipment: 'bodyweight' },
    ];
    const db = fakeDb(bigChestRows);
    // Only barbell + dumbbell equipment requested — cable fly and pushup should be excluded
    const result = await recommendByRules({ ...BASE_INPUT, equipment: ['barbell', 'dumbbell'] }, db);
    const slugs = result.blocks.map((b) => b.exerciseSlug);
    expect(slugs).not.toContain('cable-fly');
    expect(slugs).not.toContain('pushup');
  });

  it('widens filter when strict pool < 3', async () => {
    // Only 2 barbell chest exercises → should widen to include all chest
    const rows: ExRow[] = [
      { slug: 'bench-press', name: 'Bench Press', primaryMuscle: 'chest', equipment: 'barbell' },
      { slug: 'barbell-fly', name: 'Barbell Fly', primaryMuscle: 'chest', equipment: 'barbell' },
      { slug: 'pushup',      name: 'Push-up',     primaryMuscle: 'chest', equipment: 'bodyweight' },
      { slug: 'dumbbell-press', name: 'Dumbbell Press', primaryMuscle: 'chest', equipment: 'dumbbell' },
    ];
    const db = fakeDb(rows);
    const result = await recommendByRules({ ...BASE_INPUT, equipment: ['barbell'] }, db);
    // Widened — should pick from all chest exercises (at least 3)
    expect(result.blocks.length).toBeGreaterThanOrEqual(3);
    // All blocks should have the widened notes
    for (const b of result.blocks) {
      expect(b.notes).toBe('Substituting equipment due to limited matches');
    }
  });

  it('deterministic — same input → same blocks', async () => {
    const db1 = fakeDb(CHEST_ROWS);
    const db2 = fakeDb(CHEST_ROWS);
    const r1 = await recommendByRules(BASE_INPUT, db1);
    const r2 = await recommendByRules(BASE_INPUT, db2);
    expect(r1.blocks.map((b) => b.exerciseSlug)).toEqual(r2.blocks.map((b) => b.exerciseSlug));
  });

  it('title includes capitalized goal and focus', async () => {
    const db = fakeDb(CHEST_ROWS);
    const result = await recommendByRules(BASE_INPUT, db);
    // Goal is capitalized in the title: 'Hypertrophy session — chest'
    expect(result.title).toContain('Hypertrophy');
    expect(result.title).toContain('chest');
  });

  it('final fallback: returns exercises when focus has no matches', async () => {
    // No 'legs' exercises at all → falls back to alphabetical first 4
    const rows: ExRow[] = [
      { slug: 'a', name: 'Alpha', primaryMuscle: 'chest', equipment: 'barbell' },
      { slug: 'b', name: 'Bravo', primaryMuscle: 'back',  equipment: 'barbell' },
      { slug: 'c', name: 'Charlie', primaryMuscle: 'chest', equipment: 'barbell' },
      { slug: 'd', name: 'Delta', primaryMuscle: 'back',  equipment: 'barbell' },
    ];
    const db = fakeDb(rows);
    const result = await recommendByRules({ ...BASE_INPUT, focus: ['legs'] }, db);
    expect(result.blocks.length).toBeGreaterThanOrEqual(3);
  });
});
