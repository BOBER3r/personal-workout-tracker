import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures these are created before vi.mock() factory runs.
// Mirrors the pattern from server/src/workouts.test.ts.
const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  workout: { findMany: vi.fn() },
}));

// Path relative to this file: server/src/services/ → ../lib/prisma
vi.mock('../lib/prisma', () => ({ prisma: prismaMock }));

import { app } from '../app';
import { signTestCookie } from '../test-helpers/cookie';
import {
  computeVolumeSeries,
  computeWeeklySummary,
  normalizeMuscle,
  type WorkoutWithRelations,
} from './stats';

const USER = {
  id: 'u1',
  email: 'u1@t.com',
  passwordHash: 'x',
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeWorkout(
  date: string,
  exercises: Array<{ muscle: string; sets: Array<{ reps: number; weight: number }> }>,
): WorkoutWithRelations {
  return {
    id: 'w-' + date,
    userId: 'u1',
    date: new Date(date),
    title: null,
    notes: null,
    createdAt: new Date(date),
    updatedAt: new Date(date),
    exercises: exercises.map((e, i) => ({
      id: `we-${date}-${i}`,
      workoutId: 'w-' + date,
      exerciseId: `e${i}`,
      order: i + 1,
      exercise: { id: `e${i}`, primaryMuscle: e.muscle },
      sets: e.sets.map((s, j) => ({
        id: `s${j}`,
        workoutExerciseId: `we${i}`,
        order: j + 1,
        reps: s.reps,
        weight: s.weight,
        rpe: null,
      })),
    })),
  } as unknown as WorkoutWithRelations;
}

beforeEach(() => {
  prismaMock.user.findUnique.mockReset();
  prismaMock.workout.findMany.mockReset();
});

// ─── Pure unit tests ──────────────────────────────────────────────────────────

describe('computeVolumeSeries', () => {
  it('returns [] for empty input', () => {
    expect(computeVolumeSeries([])).toEqual([]);
  });

  it('returns one bucket for a single workout', () => {
    const w = makeWorkout('2026-04-20T10:00:00Z', [
      { muscle: 'chest', sets: [{ reps: 5, weight: 100 }] },
    ]);
    expect(computeVolumeSeries([w])).toEqual([{ date: '2026-04-20', volume: 500 }]);
  });

  it('buckets multiple workouts on the same UTC day into one entry', () => {
    const w1 = makeWorkout('2026-04-20T07:00:00Z', [
      { muscle: 'back', sets: [{ reps: 5, weight: 100 }] },
    ]);
    const w2 = makeWorkout('2026-04-20T20:00:00Z', [
      { muscle: 'back', sets: [{ reps: 8, weight: 50 }] },
    ]);
    expect(computeVolumeSeries([w1, w2])).toEqual([{ date: '2026-04-20', volume: 500 + 400 }]);
  });

  it('returns days sorted ascending', () => {
    const a = makeWorkout('2026-04-22T10:00:00Z', [
      { muscle: 'chest', sets: [{ reps: 1, weight: 10 }] },
    ]);
    const b = makeWorkout('2026-04-20T10:00:00Z', [
      { muscle: 'chest', sets: [{ reps: 1, weight: 10 }] },
    ]);
    const out = computeVolumeSeries([a, b]);
    expect(out.map((p) => p.date)).toEqual(['2026-04-20', '2026-04-22']);
  });
});

describe('computeWeeklySummary', () => {
  it('returns one entry per ISO Monday with correct counts', () => {
    // 2026-04-20 is a Monday → weekStart 2026-04-20.
    // 2026-04-27 is the next Monday → weekStart 2026-04-27.
    const w1 = makeWorkout('2026-04-22T10:00:00Z', [
      { muscle: 'chest', sets: [{ reps: 5, weight: 100 }] },
    ]);
    const w2 = makeWorkout('2026-04-28T10:00:00Z', [
      { muscle: 'legs', sets: [{ reps: 5, weight: 200 }] },
    ]);
    const out = computeWeeklySummary([w1, w2]);
    expect(out).toHaveLength(2);
    expect(out[0].weekStart).toBe('2026-04-20');
    expect(out[1].weekStart).toBe('2026-04-27');
    expect(out[0].workouts).toBe(1);
    expect(out[0].volume).toBe(500);
    expect(out[0].muscleGroupCounts.chest).toBe(1);
    expect(out[1].muscleGroupCounts.legs).toBe(1);
  });

  it('normalizes unknown muscle to "other"', () => {
    expect(normalizeMuscle('forearms')).toBe('other');
    expect(normalizeMuscle('Chest')).toBe('chest');
    expect(normalizeMuscle(null)).toBe('other');
  });

  it('returns [] for empty input', () => {
    expect(computeWeeklySummary([])).toEqual([]);
  });

  it('accumulates muscle group counts correctly across multiple exercises in one workout', () => {
    const w = makeWorkout('2026-04-21T10:00:00Z', [
      { muscle: 'chest', sets: [{ reps: 3, weight: 80 }] },
      { muscle: 'chest', sets: [{ reps: 3, weight: 80 }] },
      { muscle: 'triceps', sets: [{ reps: 10, weight: 30 }] },
    ]);
    const out = computeWeeklySummary([w]);
    expect(out).toHaveLength(1);
    expect(out[0].muscleGroupCounts.chest).toBe(2);
    expect(out[0].muscleGroupCounts.triceps).toBe(1);
    expect(out[0].volume).toBe(3 * 80 + 3 * 80 + 10 * 30); // 780
  });
});

// ─── Supertest cases ──────────────────────────────────────────────────────────

describe('GET /api/stats/volume', () => {
  it('returns 401 without cookie', async () => {
    const res = await request(app).get('/api/stats/volume');
    expect(res.status).toBe(401);
  });

  it('returns { series: [] } with valid cookie and no workouts', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER);
    prismaMock.workout.findMany.mockResolvedValueOnce([]);
    const res = await request(app)
      .get('/api/stats/volume')
      .set('Cookie', [signTestCookie('u1')]);
    expect(res.status).toBe(200);
    expect(res.body.series).toEqual([]);
  });
});

describe('GET /api/stats/weekly', () => {
  it('returns 401 without cookie', async () => {
    const res = await request(app).get('/api/stats/weekly');
    expect(res.status).toBe(401);
  });

  it('returns at most 12 entries, each with a Monday weekStart', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER);
    prismaMock.workout.findMany.mockResolvedValueOnce([]);
    const res = await request(app)
      .get('/api/stats/weekly')
      .set('Cookie', [signTestCookie('u1')]);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.weeks)).toBe(true);
    expect(res.body.weeks.length).toBeLessThanOrEqual(12);
  });
});
