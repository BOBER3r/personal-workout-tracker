/**
 * Tests for GET /api/plans/:id/progress — completion-cursor endpoint.
 * Uses vi.hoisted Prisma mock + supertest (same pattern as plans.start.test.ts).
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
  durationWeeks: 3,
  isActive: true,
  activatedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

// planWithDays has 3 days — used by the handler's second findUnique (with days include)
const PLAN_WITH_3_DAYS = {
  ...PLAN_1,
  days: [
    { id: 'd1' },
    { id: 'd2' },
    { id: 'd3' },
  ],
};

beforeEach(() => {
  prismaMock.user.findUnique.mockReset();
  prismaMock.workoutPlan.findUnique.mockReset();
  prismaMock.workout.count.mockReset();
});

describe('GET /api/plans/:id/progress', () => {
  // Test 1: unauthenticated — no cookie → 401
  it('returns 401 when no session cookie is provided', async () => {
    const res = await request(app).get('/api/plans/p1/progress');

    expect(res.status).toBe(401);
    expect(prismaMock.workout.count).not.toHaveBeenCalled();
  });

  // Test 2: cross-user — USER_2 requests USER_1's plan → 403
  it('returns 403 when a different user requests another user\'s plan progress', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_2);
    // loadPlan returns PLAN_1 (userId: 'u1'), requester is USER_2
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce(PLAN_1);

    const res = await request(app)
      .get('/api/plans/p1/progress')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Forbidden');
    expect(prismaMock.workout.count).not.toHaveBeenCalled();
  });

  // Test 3: 0 completed → { completedSessions: 0, totalSessions: 9, currentDayIndex: 0, currentWeek: 1 }
  it('returns correct progress when 0 sessions completed (fresh plan)', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    // First findUnique: loadPlan (bare WorkoutPlan)
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      // Second findUnique: handler with days include
      .mockResolvedValueOnce(PLAN_WITH_3_DAYS);
    prismaMock.workout.count.mockResolvedValueOnce(0);

    const res = await request(app)
      .get('/api/plans/p1/progress')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      completedSessions: 0,
      totalSessions: 9,
      currentDayIndex: 0,
      currentWeek: 1,
    });
  });

  // Test 4: exactly planDayCount (3) completed → currentDayIndex: 0, currentWeek: 2
  it('returns day=0, week=2 when exactly planDayCount sessions completed', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      .mockResolvedValueOnce(PLAN_WITH_3_DAYS);
    prismaMock.workout.count.mockResolvedValueOnce(3);

    const res = await request(app)
      .get('/api/plans/p1/progress')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.completedSessions).toBe(3);
    expect(res.body.totalSessions).toBe(9);
    expect(res.body.currentDayIndex).toBe(0);
    expect(res.body.currentWeek).toBe(2);
  });

  // Test 5: full cycle (9 sessions) → currentDayIndex: 0, currentWeek: 3 (clamped)
  it('returns day=0, week=3 (clamped) when full plan completed (9 sessions)', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      .mockResolvedValueOnce(PLAN_WITH_3_DAYS);
    prismaMock.workout.count.mockResolvedValueOnce(9);

    const res = await request(app)
      .get('/api/plans/p1/progress')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.completedSessions).toBe(9);
    expect(res.body.currentDayIndex).toBe(0);
    expect(res.body.currentWeek).toBe(3);
  });

  // Test 6: over-cycle (10 sessions) → currentDayIndex: 1, currentWeek: 3 (clamped)
  it('returns day=1, week=3 (clamped) when sessions exceed totalSessions', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workoutPlan.findUnique
      .mockResolvedValueOnce(PLAN_1)
      .mockResolvedValueOnce(PLAN_WITH_3_DAYS);
    prismaMock.workout.count.mockResolvedValueOnce(10);

    const res = await request(app)
      .get('/api/plans/p1/progress')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.completedSessions).toBe(10);
    expect(res.body.currentDayIndex).toBe(1);
    expect(res.body.currentWeek).toBe(3);
  });
});
