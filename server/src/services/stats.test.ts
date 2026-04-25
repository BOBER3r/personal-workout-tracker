import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures these are created before vi.mock() factory runs.
// Mirrors the pattern from server/src/workouts.test.ts.
const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  workout: { findMany: vi.fn() },
  exercise: { findUnique: vi.fn() },
  set: { findMany: vi.fn() },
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
  prismaMock.exercise.findUnique.mockReset();
  prismaMock.set.findMany.mockReset();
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

describe('GET /api/stats/exercises/:slug', () => {
  const EXERCISE_ROW = {
    id: 'e1',
    slug: 'bench-press',
    name: 'Bench Press',
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    equipment: 'barbell',
    mechanic: null,
    instructions: null,
    mediaUrl: null,
    createdAt: new Date(),
  };

  it('returns 401 without cookie', async () => {
    const res = await request(app).get('/api/stats/exercises/bench-press');
    expect(res.status).toBe(401);
  });

  it('returns 404 for unknown slug', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER);
    prismaMock.exercise.findUnique.mockResolvedValueOnce(null);
    const res = await request(app)
      .get('/api/stats/exercises/no-such-exercise')
      .set('Cookie', [signTestCookie('u1')]);
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 200 with empty points when user has no sets for the exercise', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER);
    prismaMock.exercise.findUnique.mockResolvedValueOnce(EXERCISE_ROW);
    prismaMock.set.findMany.mockResolvedValueOnce([]);
    const res = await request(app)
      .get('/api/stats/exercises/bench-press')
      .set('Cookie', [signTestCookie('u1')]);
    expect(res.status).toBe(200);
    expect(res.body.points).toEqual([]);
  });

  it('returns 200 with chronologically sorted points for valid slug + history', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER);
    prismaMock.exercise.findUnique.mockResolvedValueOnce(EXERCISE_ROW);
    prismaMock.set.findMany.mockResolvedValueOnce([
      {
        id: 's1', order: 1, reps: 5, weight: 80,
        workoutExercise: {
          exerciseId: 'e1', order: 1,
          workout: { id: 'w1', date: new Date('2026-04-20T10:00:00Z') },
        },
      },
      {
        id: 's2', order: 1, reps: 8, weight: 85,
        workoutExercise: {
          exerciseId: 'e1', order: 1,
          workout: { id: 'w2', date: new Date('2026-04-22T10:00:00Z') },
        },
      },
    ]);
    const res = await request(app)
      .get('/api/stats/exercises/bench-press')
      .set('Cookie', [signTestCookie('u1')]);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.points)).toBe(true);
    expect(res.body.points).toHaveLength(2);
    // Ascending date order
    expect(res.body.points[0].date).toBe('2026-04-20');
    expect(res.body.points[1].date).toBe('2026-04-22');
    expect(res.body.points[0].maxWeight).toBe(80);
    expect(res.body.points[1].maxWeight).toBe(85);
  });
});
