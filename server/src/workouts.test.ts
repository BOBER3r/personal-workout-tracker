/**
 * Workout route tests using a mocked Prisma client.
 * No live Postgres is required — vi.mock('./lib/prisma') intercepts all DB calls.
 *
 * JWT_SECRET is set via vitest.config.ts env before any module is imported.
 *
 * We use vi.hoisted() + vi.fn() (not vitest-mock-extended) because the server
 * compiles as CommonJS and vitest-mock-extended's CJS build cannot require('vitest').
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures these are created before vi.mock() factory runs.
const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  workout: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  workoutExercise: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  exercise: {
    findUnique: vi.fn(),
  },
  set: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
}));

// Hoisted mock — replaces ./lib/prisma so routes and requireAuth see our stub.
vi.mock('./lib/prisma', () => ({ prisma: prismaMock }));

import { app } from './app';
import { signTestCookie } from './test-helpers/cookie';

const USER_1 = { id: 'u1', email: 'user1@test.com', passwordHash: 'x', createdAt: new Date(), updatedAt: new Date() };
const USER_2 = { id: 'u2', email: 'user2@test.com', passwordHash: 'x', createdAt: new Date(), updatedAt: new Date() };

const WORKOUT_1 = {
  id: 'w1',
  userId: 'u1',
  date: new Date('2026-04-25T10:00:00Z'),
  title: 'Morning session',
  notes: null,
  planId: null,
  planDayIndex: null,
  completedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const EXERCISE_ROW = {
  id: 'e1',
  slug: 'barbell-bench-press',
  name: 'Barbell Bench Press',
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps'],
  equipment: 'barbell',
  mechanic: 'compound',
  instructions: null,
  mediaUrl: null,
  createdAt: new Date(),
};

const WE_1 = {
  id: 'we1',
  workoutId: 'w1',
  exerciseId: 'e1',
  order: 1,
  targetSets: null,
  targetReps: null,
  targetRestSeconds: null,
};

// Prisma Decimal mock: behaves like a number but needs Number() conversion
// In production, Prisma returns a Decimal object; here we return a simple number
// because the test mock doesn't replicate the Decimal type. toApiSet calls Number()
// on the value, which is safe for both real Decimals and JS numbers.
const SET_1 = {
  id: 's1',
  workoutExerciseId: 'we1',
  order: 1,
  reps: 5,
  weight: 100,   // mock returns raw number (toApiSet handles real Decimal in production)
  rpe: 8,
  completed: false,
};

const WORKOUT_WITH_EXERCISES = {
  ...WORKOUT_1,
  exercises: [
    {
      ...WE_1,
      exercise: EXERCISE_ROW,
      sets: [SET_1],
    },
  ],
};

beforeEach(() => {
  prismaMock.user.findUnique.mockReset();
  prismaMock.workout.findUnique.mockReset();
  prismaMock.workout.findMany.mockReset();
  prismaMock.workout.create.mockReset();
  prismaMock.workout.update.mockReset();
  prismaMock.workout.delete.mockReset();
  prismaMock.workoutExercise.findUnique.mockReset();
  prismaMock.workoutExercise.create.mockReset();
  prismaMock.workoutExercise.delete.mockReset();
  prismaMock.workoutExercise.count.mockReset();
  prismaMock.exercise.findUnique.mockReset();
  prismaMock.set.findUnique.mockReset();
  prismaMock.set.findMany.mockReset();
  prismaMock.set.create.mockReset();
  prismaMock.set.update.mockReset();
  prismaMock.set.delete.mockReset();
  prismaMock.set.count.mockReset();
});

// ─── Test 1: POST /api/workouts unauthenticated → 401 ────────────────────────

describe('POST /api/workouts', () => {
  it('returns 401 without a cookie', async () => {
    const res = await request(app).post('/api/workouts').send({});
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
  });

  // ─── Test 2: POST /api/workouts authenticated → 201 ────────────────────────

  it('creates a workout and returns 201 when authenticated', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.create.mockResolvedValueOnce(WORKOUT_WITH_EXERCISES);

    const res = await request(app)
      .post('/api/workouts')
      .set('Cookie', [signTestCookie('u1')])
      .send({ title: 'Morning session' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('workout');
    expect(res.body.workout.userId).toBe('u1');
  });

  it('returns 400 when date is malformed', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);

    const res = await request(app)
      .post('/api/workouts')
      .set('Cookie', [signTestCookie('u1')])
      .send({ date: 'not-a-date' });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

// ─── Test 3: GET /api/workouts/:id without auth → 401 ────────────────────────

describe('GET /api/workouts/:id', () => {
  it('returns 401 without cookie', async () => {
    const res = await request(app).get('/api/workouts/w1');
    expect(res.status).toBe(401);
  });

  // ─── Test 4: GET /api/workouts/:id cross-user → 403 ────────────────────────

  it('returns 403 when workout belongs to another user (cross-user ownership check)', async () => {
    // User 2 is authenticated but workout belongs to User 1
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1); // userId: 'u1'

    const res = await request(app)
      .get('/api/workouts/w1')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 200 with nested exercises and sets for the owner', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique
      .mockResolvedValueOnce(WORKOUT_1) // loadWorkout
      .mockResolvedValueOnce(WORKOUT_WITH_EXERCISES); // handler findUnique with include
    // The handler issues a second query for all user sets to compute PR flags
    prismaMock.set.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .get('/api/workouts/w1')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.workout.id).toBe('w1');
    expect(res.body.workout.exercises).toHaveLength(1);
    // New session fields surface in response (additive — null for non-plan workouts)
    expect(res.body.workout).toHaveProperty('planId', null);
    expect(res.body.workout).toHaveProperty('planDayIndex', null);
    expect(res.body.workout).toHaveProperty('completedAt', null);
    const we = res.body.workout.exercises[0];
    expect(we).toHaveProperty('targetSets', null);
    expect(we).toHaveProperty('targetReps', null);
    expect(we).toHaveProperty('targetRestSeconds', null);
    const set = we.sets[0];
    expect(set).toHaveProperty('completed', false);
  });

  it('flags isPRWeight / isPRReps on the first set ever logged', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique
      .mockResolvedValueOnce(WORKOUT_1)               // loadWorkout
      .mockResolvedValueOnce(WORKOUT_WITH_EXERCISES); // handler with include
    prismaMock.set.findMany.mockResolvedValueOnce([
      // ONE set in user history → first-ever → both flags true
      {
        id: 's1',
        order: 1,
        reps: 5,
        weight: 100,
        workoutExercise: {
          exerciseId: 'e1',
          order: 1,
          workout: { id: 'w1', date: new Date('2026-04-25T10:00:00Z') },
        },
      },
    ]);
    const res = await request(app)
      .get('/api/workouts/w1')
      .set('Cookie', [signTestCookie('u1')]);
    expect(res.status).toBe(200);
    expect(res.body.workout.exercises[0].sets[0].isPRWeight).toBe(true);
    expect(res.body.workout.exercises[0].sets[0].isPRReps).toBe(true);
  });
});

// ─── Test 5: POST /api/workouts/:id/exercises with unknown exerciseId → 404 ──

describe('POST /api/workouts/:id/exercises', () => {
  it('returns 404 when exerciseId does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.exercise.findUnique.mockResolvedValueOnce(null); // exercise not found

    const res = await request(app)
      .post('/api/workouts/w1/exercises')
      .set('Cookie', [signTestCookie('u1')])
      .send({ exerciseId: 'does-not-exist' });

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 403 when posting to another users workout', async () => {
    // User 2 tries to add exercise to User 1s workout
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1); // belongs to u1

    const res = await request(app)
      .post('/api/workouts/w1/exercises')
      .set('Cookie', [signTestCookie('u2')])
      .send({ exerciseId: 'e1' });

    expect(res.status).toBe(403);
  });
});

// ─── Test 6: POST sets happy path → 201 ──────────────────────────────────────

describe('POST /api/workouts/:id/exercises/:weId/sets', () => {
  it('creates a set and returns 201 (happy path)', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.workoutExercise.findUnique.mockResolvedValueOnce(WE_1);
    prismaMock.set.count.mockResolvedValueOnce(0);
    prismaMock.set.create.mockResolvedValueOnce(SET_1);

    const res = await request(app)
      .post('/api/workouts/w1/exercises/we1/sets')
      .set('Cookie', [signTestCookie('u1')])
      .send({ reps: 5, weight: 100, rpe: 8 });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('set');
    expect(res.body.set.reps).toBe(5);
    expect(res.body.set.weight).toBe(100);
    expect(res.body.set.rpe).toBe(8);
  });

  it('returns 400 when rpe is out of range (>10)', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.workoutExercise.findUnique.mockResolvedValueOnce(WE_1);

    const res = await request(app)
      .post('/api/workouts/w1/exercises/we1/sets')
      .set('Cookie', [signTestCookie('u1')])
      .send({ reps: 5, weight: 100, rpe: 15 });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 when reps is negative', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.workoutExercise.findUnique.mockResolvedValueOnce(WE_1);

    const res = await request(app)
      .post('/api/workouts/w1/exercises/we1/sets')
      .set('Cookie', [signTestCookie('u1')])
      .send({ reps: -1, weight: 100 });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

// ─── Test 7: PATCH set across user boundary → 403 ────────────────────────────

describe('PATCH /api/workouts/:id/exercises/:weId/sets/:setId', () => {
  it('returns 403 when patching another users workout set', async () => {
    // User 2 tries to patch a set in User 1s workout
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1); // belongs to u1

    const res = await request(app)
      .patch('/api/workouts/w1/exercises/we1/sets/s1')
      .set('Cookie', [signTestCookie('u2')])
      .send({ reps: 3 });

    expect(res.status).toBe(403);
  });

  it('returns 200 when owner updates their own set', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.workoutExercise.findUnique.mockResolvedValueOnce(WE_1);
    prismaMock.set.findUnique.mockResolvedValueOnce(SET_1);
    prismaMock.set.update.mockResolvedValueOnce({ ...SET_1, reps: 3 });
    // PATCH handler now fetches set history to compute PR flags
    prismaMock.set.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .patch('/api/workouts/w1/exercises/we1/sets/s1')
      .set('Cookie', [signTestCookie('u1')])
      .send({ reps: 3 });

    expect(res.status).toBe(200);
    expect(res.body.set.reps).toBe(3);
  });

  it('flags isPRWeight / isPRReps on PATCH set update', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.workoutExercise.findUnique.mockResolvedValueOnce(WE_1);
    prismaMock.set.findUnique.mockResolvedValueOnce(SET_1);
    prismaMock.set.update.mockResolvedValueOnce({ ...SET_1, weight: 200, reps: 5 });
    // Single set in user history — first ever → both PR flags true
    prismaMock.set.findMany.mockResolvedValueOnce([
      {
        id: 's1',
        order: 1,
        reps: 5,
        weight: 200,
        workoutExercise: {
          exerciseId: 'e1',
          order: 1,
          workout: { id: 'w1', date: new Date('2026-04-25T10:00:00Z') },
        },
      },
    ]);

    const res = await request(app)
      .patch('/api/workouts/w1/exercises/we1/sets/s1')
      .set('Cookie', [signTestCookie('u1')])
      .send({ weight: 200, reps: 5 });

    expect(res.status).toBe(200);
    expect(res.body.set.isPRWeight).toBe(true);
    expect(res.body.set.isPRReps).toBe(true);
  });
});

// ─── GET /api/workouts (list with summary stats) ─────────────────────────────

describe('GET /api/workouts (list with summary)', () => {
  it('returns rows with summary stats sorted by date desc', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findMany.mockResolvedValueOnce([
      {
        id: 'w2',
        userId: 'u1',
        date: new Date('2026-04-26T10:00:00Z'),
        title: 'Push',
        planId: 'plan-abc',
        planDayIndex: 2,
        completedAt: new Date('2026-04-26T11:00:00Z'),
        createdAt: new Date(),
        updatedAt: new Date(),
        exercises: [
          { id: 'we10', sets: [{ reps: 5, weight: 100 }, { reps: 5, weight: 100 }] },
          { id: 'we11', sets: [{ reps: 8, weight: 60 }] },
        ],
      },
      {
        id: 'w1',
        userId: 'u1',
        date: new Date('2026-04-25T10:00:00Z'),
        title: 'Legs',
        planId: null,
        planDayIndex: null,
        completedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        exercises: [],
      },
    ]);

    const res = await request(app)
      .get('/api/workouts')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.workouts).toHaveLength(2);
    // Most recent first
    expect(res.body.workouts[0].id).toBe('w2');
    expect(res.body.workouts[0].exerciseCount).toBe(2);
    expect(res.body.workouts[0].totalSets).toBe(3);
    expect(res.body.workouts[0].totalVolume).toBe(5 * 100 + 5 * 100 + 8 * 60); // 1480
    expect(res.body.workouts[1].id).toBe('w1');
    expect(res.body.workouts[1].exerciseCount).toBe(0);
    expect(res.body.workouts[1].totalSets).toBe(0);
    expect(res.body.workouts[1].totalVolume).toBe(0);
    // Session fields present on list items
    expect(res.body.workouts[0]).toMatchObject({ planId: 'plan-abc', planDayIndex: 2 });
    expect(res.body.workouts[0].completedAt).toBeTruthy();
    expect(res.body.workouts[1]).toMatchObject({ planId: null, planDayIndex: null, completedAt: null });
    // Verify orderBy passed to prisma
    expect(prismaMock.workout.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        orderBy: { date: 'desc' },
      }),
    );
  });

  it('returns an empty array for users with no workouts', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .get('/api/workouts')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.workouts).toEqual([]);
  });

  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/workouts');
    expect(res.status).toBe(401);
  });
});

// ─── Test 8: DELETE workout → cascade via mock ────────────────────────────────

describe('DELETE /api/workouts/:id', () => {
  it('deletes the workout and returns 204', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1);
    prismaMock.workout.delete.mockResolvedValueOnce(WORKOUT_1);

    const res = await request(app)
      .delete('/api/workouts/w1')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(204);
    // Verify the delete was called with the correct id
    expect(prismaMock.workout.delete).toHaveBeenCalledWith({ where: { id: 'w1' } });
  });

  it('returns 403 when another user tries to delete the workout', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_1); // belongs to u1

    const res = await request(app)
      .delete('/api/workouts/w1')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    // Ensure delete was NOT called
    expect(prismaMock.workout.delete).not.toHaveBeenCalled();
  });
});
