/**
 * Tests for POST /api/plans/:id/start — start-from-plan-day endpoint.
 * Uses vi.hoisted Prisma mock + supertest (same pattern as plans.test.ts).
 * No live Postgres required.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures these are created before vi.mock() factory runs.
const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  workoutPlan: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
  exercise: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  },
  workout: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('./lib/prisma', () => ({ prisma: prismaMock }));

import { app } from './app';
import { signTestCookie } from './test-helpers/cookie';

const USER_1 = {
  id: 'u1',
  email: 'user1@test.com',
  passwordHash: 'x',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const USER_2 = {
  id: 'u2',
  email: 'user2@test.com',
  passwordHash: 'x',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const PLAN_1 = {
  id: 'p1',
  userId: 'u1',
  title: 'My Strength Plan',
  goal: 'strength',
  durationWeeks: 8,
  isActive: true,
  activatedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const DAY_0 = {
  id: 'd1',
  planId: 'p1',
  dayIndex: 0,
  title: 'Day 1',
  exercises: [
    { exerciseSlug: 'squat', sets: 3, reps: 8, restSeconds: 90 },
    { exerciseSlug: 'bench-press', sets: 4, reps: 10, restSeconds: 60 },
    { exerciseSlug: 'deadlift', sets: 3, reps: 12, restSeconds: 45 },
  ],
};

const PLAN_WITH_DAYS = {
  ...PLAN_1,
  days: [DAY_0],
};

const CREATED_WORKOUT = {
  id: 'w-new',
  userId: 'u1',
  planId: 'p1',
  planDayIndex: 0,
  title: 'My Strength Plan — Day 1',
  date: new Date(),
  notes: null,
  completedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  exercises: [
    {
      id: 'we1',
      workoutId: 'w-new',
      exerciseId: 'ea',
      order: 0,
      targetSets: 3,
      targetReps: 8,
      targetRestSeconds: 90,
      exercise: {
        id: 'ea',
        slug: 'squat',
        name: 'Squat',
        primaryMuscle: 'quads',
        secondaryMuscles: [],
        equipment: 'barbell',
        mechanic: 'compound',
        instructions: null,
        mediaUrl: null,
        createdAt: new Date(),
      },
      sets: [
        { id: 'sa1', workoutExerciseId: 'we1', order: 1, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sa2', workoutExerciseId: 'we1', order: 2, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sa3', workoutExerciseId: 'we1', order: 3, reps: 0, weight: 0, rpe: null, completed: false },
      ],
    },
    {
      id: 'we2',
      workoutId: 'w-new',
      exerciseId: 'eb',
      order: 1,
      targetSets: 4,
      targetReps: 10,
      targetRestSeconds: 60,
      exercise: {
        id: 'eb',
        slug: 'bench-press',
        name: 'Bench Press',
        primaryMuscle: 'chest',
        secondaryMuscles: [],
        equipment: 'barbell',
        mechanic: 'compound',
        instructions: null,
        mediaUrl: null,
        createdAt: new Date(),
      },
      sets: [
        { id: 'sb1', workoutExerciseId: 'we2', order: 1, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sb2', workoutExerciseId: 'we2', order: 2, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sb3', workoutExerciseId: 'we2', order: 3, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sb4', workoutExerciseId: 'we2', order: 4, reps: 0, weight: 0, rpe: null, completed: false },
      ],
    },
    {
      id: 'we3',
      workoutId: 'w-new',
      exerciseId: 'ec',
      order: 2,
      targetSets: 3,
      targetReps: 12,
      targetRestSeconds: 45,
      exercise: {
        id: 'ec',
        slug: 'deadlift',
        name: 'Deadlift',
        primaryMuscle: 'hamstrings',
        secondaryMuscles: [],
        equipment: 'barbell',
        mechanic: 'compound',
        instructions: null,
        mediaUrl: null,
        createdAt: new Date(),
      },
      sets: [
        { id: 'sc1', workoutExerciseId: 'we3', order: 1, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sc2', workoutExerciseId: 'we3', order: 2, reps: 0, weight: 0, rpe: null, completed: false },
        { id: 'sc3', workoutExerciseId: 'we3', order: 3, reps: 0, weight: 0, rpe: null, completed: false },
      ],
    },
  ],
};

beforeEach(() => {
  prismaMock.user.findUnique.mockReset();
  prismaMock.workoutPlan.findUnique.mockReset();
  prismaMock.workoutPlan.findMany.mockReset();
  prismaMock.exercise.findMany.mockReset();
  prismaMock.workout.create.mockReset();
  prismaMock.workout.findUnique.mockReset();
  prismaMock.$transaction.mockReset();
});

describe('POST /api/plans/:id/start', () => {
  // Test 1: happy path — creates a workout with correct shape (3 exercises, targetSets [3,4,3])
  it('creates a workout with correct shape and returns 201 with skipped=[]', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    // First findUnique: loadPlan middleware (bare WorkoutPlan)
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      // Second findUnique: handler with days include
      .mockResolvedValueOnce(PLAN_WITH_DAYS);
    prismaMock.exercise.findMany.mockResolvedValueOnce([
      { id: 'ea', slug: 'squat' },
      { id: 'eb', slug: 'bench-press' },
      { id: 'ec', slug: 'deadlift' },
    ]);
    prismaMock.workout.create.mockResolvedValueOnce(CREATED_WORKOUT);

    const res = await request(app)
      .post('/api/plans/p1/start')
      .set('Cookie', [signTestCookie('u1')])
      .send({ dayIndex: 0 });

    expect(res.status).toBe(201);
    expect(res.body.workout.planId).toBe('p1');
    expect(res.body.workout.planDayIndex).toBe(0);
    expect(res.body.workout.title).toBe('My Strength Plan — Day 1');
    expect(res.body.workout.exercises).toHaveLength(3);
    expect(res.body.workout.exercises[0].sets).toHaveLength(3);
    expect(res.body.workout.exercises[1].sets).toHaveLength(4);
    expect(res.body.workout.exercises[2].sets).toHaveLength(3);
    expect(res.body.workout.exercises[0].targetSets).toBe(3);
    expect(res.body.workout.exercises[1].targetSets).toBe(4);
    expect(res.body.workout.exercises[0].sets[0].completed).toBe(false);
    expect(res.body.skipped).toEqual([]);
    // Verify single nested write — no loop awaits
    expect(prismaMock.workout.create).toHaveBeenCalledTimes(1);
    const createCall = prismaMock.workout.create.mock.calls[0][0];
    expect(createCall.data.planId).toBe('p1');
    expect(createCall.data.planDayIndex).toBe(0);
    expect(createCall.data.exercises.create).toHaveLength(3);
  });

  // Test 2: unknown slug appears in 'skipped' but workout still created
  it('includes unknown slugs in skipped array but still creates the workout', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      .mockResolvedValueOnce(PLAN_WITH_DAYS);
    // Only 'squat' resolves; 'bench-press' and 'deadlift' are unknown
    prismaMock.exercise.findMany.mockResolvedValueOnce([
      { id: 'ea', slug: 'squat' },
    ]);
    // Workout created with only 1 exercise
    const partialWorkout = {
      ...CREATED_WORKOUT,
      exercises: [CREATED_WORKOUT.exercises[0]],
    };
    prismaMock.workout.create.mockResolvedValueOnce(partialWorkout);

    const res = await request(app)
      .post('/api/plans/p1/start')
      .set('Cookie', [signTestCookie('u1')])
      .send({ dayIndex: 0 });

    expect(res.status).toBe(201);
    expect(res.body.skipped).toContain('bench-press');
    expect(res.body.skipped).toContain('deadlift');
    expect(res.body.skipped).toHaveLength(2);
    expect(res.body.workout.exercises).toHaveLength(1);
    expect(prismaMock.workout.create).toHaveBeenCalledTimes(1);
    // Verify only 1 exercise in nested write
    const createCall = prismaMock.workout.create.mock.calls[0][0];
    expect(createCall.data.exercises.create).toHaveLength(1);
    expect(createCall.data.exercises.create[0].order).toBe(0); // contiguous after filter
  });

  // Test 3: dayIndex < 0 → 400 (Zod rejects negative after loadPlan passes)
  it('returns 400 when dayIndex is negative', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1); // loadPlan succeeds

    const res = await request(app)
      .post('/api/plans/p1/start')
      .set('Cookie', [signTestCookie('u1')])
      .send({ dayIndex: -1 });

    expect(res.status).toBe(400);
    expect(prismaMock.workout.create).not.toHaveBeenCalled();
  });

  // Test 4: dayIndex >= days.length → 400
  it('returns 400 when dayIndex is out of range for the plan days', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      .mockResolvedValueOnce(PLAN_WITH_DAYS); // only 1 day (index 0)

    const res = await request(app)
      .post('/api/plans/p1/start')
      .set('Cookie', [signTestCookie('u1')])
      .send({ dayIndex: 5 }); // plan has 1 day at index 0, 5 is out of range

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid dayIndex/);
    expect(prismaMock.workout.create).not.toHaveBeenCalled();
  });

  // Test 5: cross-user (USER_2 hits USER_1's plan) → 403
  it('returns 403 when a different user tries to start a session on another user\'s plan', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    // loadPlan returns PLAN_1 (userId: 'u1'), but requester is USER_2
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1);

    const res = await request(app)
      .post('/api/plans/p1/start')
      .set('Cookie', [signTestCookie('u2')])
      .send({ dayIndex: 0 });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Forbidden');
    expect(prismaMock.workout.create).not.toHaveBeenCalled();
  });

  // Test 6: unauthenticated (no cookie) → 401
  it('returns 401 when no session cookie is provided', async () => {
    const res = await request(app)
      .post('/api/plans/p1/start')
      .send({ dayIndex: 0 });

    expect(res.status).toBe(401);
    expect(prismaMock.workout.create).not.toHaveBeenCalled();
  });

  // Test 7: missing dayIndex → 400 (Zod validation)
  it('returns 400 when dayIndex is missing from body', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1);

    const res = await request(app)
      .post('/api/plans/p1/start')
      .set('Cookie', [signTestCookie('u1')])
      .send({});

    expect(res.status).toBe(400);
    expect(prismaMock.workout.create).not.toHaveBeenCalled();
  });
});
