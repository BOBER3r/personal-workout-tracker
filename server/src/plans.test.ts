/**
 * Plan route tests using a mocked Prisma client.
 * No live Postgres required — vi.mock('./lib/prisma') intercepts all DB calls.
 *
 * JWT_SECRET is set via vitest.config.ts env before any module is imported.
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
  planDay: {
    findMany: vi.fn(),
  },
  exercise: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  },
  $transaction: vi.fn(),
}));

// Hoisted mock — replaces ./lib/prisma so routes and requireAuth see our stub.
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
  isActive: false,
  activatedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const ACTIVATED_PLAN = {
  ...PLAN_1,
  isActive: true,
  activatedAt: new Date(),
  days: [],
};

const VALID_BODY = {
  title: 'My Strength Plan',
  goal: 'strength',
  durationWeeks: 8,
  days: [
    {
      dayIndex: 0,
      title: 'Day 1',
      exercises: [
        {
          exerciseSlug: 'barbell-bench-press',
          sets: 4,
          reps: 8,
          restSeconds: 90,
        },
      ],
    },
  ],
};

beforeEach(() => {
  prismaMock.user.findUnique.mockReset();
  prismaMock.workoutPlan.findUnique.mockReset();
  prismaMock.workoutPlan.findMany.mockReset();
  prismaMock.workoutPlan.create.mockReset();
  prismaMock.workoutPlan.update.mockReset();
  prismaMock.workoutPlan.updateMany.mockReset();
  prismaMock.workoutPlan.delete.mockReset();
  prismaMock.exercise.findMany.mockReset();
  prismaMock.$transaction.mockReset();
});

describe('POST /api/plans', () => {
  it('returns 401 without a session cookie', async () => {
    const res = await request(app).post('/api/plans').send(VALID_BODY);
    expect(res.status).toBe(401);
  });

  it('creates a plan with valid body and returns 201 with isActive=false', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.exercise.findMany.mockResolvedValueOnce([{ slug: 'barbell-bench-press' }]);
    const createdPlan = { ...PLAN_1, days: [{ id: 'd1', planId: 'p1', dayIndex: 0, title: 'Day 1', exercises: VALID_BODY.days[0].exercises }] };
    prismaMock.workoutPlan.create.mockResolvedValueOnce(createdPlan);

    const res = await request(app)
      .post('/api/plans')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(res.status).toBe(201);
    expect(res.body.plan.isActive).toBe(false);
    expect(res.body.plan.title).toBe('My Strength Plan');
    expect(prismaMock.workoutPlan.create).toHaveBeenCalledTimes(1);
  });

  it('returns 400 when an exerciseSlug is unknown', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    // Return empty array — no slugs found
    prismaMock.exercise.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .post('/api/plans')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Unknown exerciseSlug/);
    expect(prismaMock.workoutPlan.create).not.toHaveBeenCalled();
  });

  it('returns 400 when body fails zod validation (missing title)', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);

    const res = await request(app)
      .post('/api/plans')
      .set('Cookie', [signTestCookie('u1')])
      .send({ goal: 'strength', durationWeeks: 4, days: [] });

    expect(res.status).toBe(400);
    expect(prismaMock.workoutPlan.create).not.toHaveBeenCalled();
  });
});

describe('GET /api/plans', () => {
  it('returns 200 with empty plans array when user has no plans', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .get('/api/plans')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.plans).toEqual([]);
  });

  it('returns 200 with plans list', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findMany.mockResolvedValueOnce([{ ...PLAN_1, days: [] }]);

    const res = await request(app)
      .get('/api/plans')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.plans).toHaveLength(1);
  });
});

describe('GET /api/plans/:id', () => {
  it('returns 403 when a different user tries to access the plan', async () => {
    // User 2 is authenticated but the plan belongs to user 1
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1); // userId: 'u1'

    const res = await request(app)
      .get('/api/plans/p1')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Forbidden');
  });

  it('returns 404 when plan does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/plans/nonexistent')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/plans/:id/activate', () => {
  it('atomically activates a plan and deactivates others', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1);
    prismaMock.$transaction.mockResolvedValueOnce([
      { count: 1 },
      ACTIVATED_PLAN,
    ]);

    const res = await request(app)
      .patch('/api/plans/p1/activate')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.plan.isActive).toBe(true);

    // Verify $transaction was called exactly once
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

    // Verify the transaction was called with an array of 2 operations
    const transactionArg = prismaMock.$transaction.mock.calls[0][0];
    expect(Array.isArray(transactionArg)).toBe(true);
    expect(transactionArg).toHaveLength(2);
  });

  it('returns 403 when cross-user tries to activate a plan', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1); // userId: 'u1'

    const res = await request(app)
      .patch('/api/plans/p1/activate')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/plans/:id', () => {
  it('returns 403 and does not delete when cross-user tries to delete', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1); // userId: 'u1'

    const res = await request(app)
      .delete('/api/plans/p1')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    expect(prismaMock.workoutPlan.delete).not.toHaveBeenCalled();
  });

  it('deletes own plan and returns 204', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1);
    prismaMock.workoutPlan.delete.mockResolvedValueOnce(PLAN_1);

    const res = await request(app)
      .delete('/api/plans/p1')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(204);
    expect(prismaMock.workoutPlan.delete).toHaveBeenCalledTimes(1);
  });
});
