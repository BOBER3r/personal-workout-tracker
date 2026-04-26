/**
 * Tests for POST /api/workouts/:id/complete
 *
 * Uses the callback form of $transaction (not array form) because the handler
 * needs to count AFTER the update. The mock detects callback-vs-array form and
 * routes accordingly.
 *
 * Test file lives flat in server/src/ to match the existing convention
 * (workouts.test.ts, plans.test.ts, etc.) so relative imports work correctly.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures the mock is created before vi.mock() factory runs.
const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  workout: {
    findUnique: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  workoutPlan: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  planDay: {
    findMany: vi.fn(),
    count: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('./lib/prisma', () => ({ prisma: prismaMock }));

import { app } from './app';
import { signTestCookie } from './test-helpers/cookie';

// ─── Fixtures ──────────────────────────────────────────────────────────────────

const USER_1 = {
  id: 'u1',
  email: 'u1@test.com',
  passwordHash: 'x',
  createdAt: new Date(),
  updatedAt: new Date(),
};

// A workout that belongs to u1, attached to plan p1, not yet completed
const WORKOUT_OPEN = {
  id: 'w1',
  userId: 'u1',
  planId: 'p1',
  planDayIndex: 0,
  completedAt: null,
  title: 'Morning session',
  notes: null,
  date: new Date('2026-04-25T10:00:00Z'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ─── beforeEach: reset all mocks + install $transaction passthrough ─────────

beforeEach(() => {
  // Reset all function mocks
  Object.values(prismaMock).forEach((v) => {
    if (typeof v === 'object' && v !== null) {
      Object.values(v).forEach((fn) => {
        (fn as ReturnType<typeof vi.fn>).mockReset?.();
      });
    }
  });
  prismaMock.$transaction.mockReset();

  // Callback-form passthrough: invoke the callback with prismaMock as the tx client.
  // This works because prismaMock has the same model namespaces (workout, workoutPlan, etc.)
  // that the handler uses via the `tx` parameter.
  prismaMock.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof prismaMock) => Promise<unknown>)(prismaMock);
    }
    // Array form — not used by this handler, included for symmetry
    return Promise.all(arg as Promise<unknown>[]);
  });
});

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('POST /api/workouts/:id/complete', () => {
  it('returns 401 without an auth cookie', async () => {
    const res = await request(app).post('/api/workouts/w1/complete');
    expect(res.status).toBe(401);
  });

  it('returns 403 for cross-user access (no mutation occurs)', async () => {
    // Authenticate as u2 but the workout belongs to u1
    prismaMock.user.findUnique.mockResolvedValueOnce({ ...USER_1, id: 'u2', email: 'u2@test.com' });
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_OPEN); // userId is 'u1'

    const res = await request(app)
      .post('/api/workouts/w1/complete')
      .set('Cookie', [signTestCookie('u2')]);

    expect(res.status).toBe(403);
    expect(prismaMock.workout.update).not.toHaveBeenCalled();
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('is idempotent — second call returns existing completedAt without running $transaction', async () => {
    const alreadyCompleted = {
      ...WORKOUT_OPEN,
      completedAt: new Date('2026-04-25T10:00:00Z'),
    };

    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(alreadyCompleted);

    const res = await request(app)
      .post('/api/workouts/w1/complete')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    // completedAt is already set in the response
    expect(res.body.workout.completedAt).toBeTruthy();
    // No transaction and no update should have been called
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.workout.update).not.toHaveBeenCalled();
  });

  it('sets completedAt on happy path (first completion)', async () => {
    const completedWorkout = { ...WORKOUT_OPEN, completedAt: new Date() };

    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_OPEN);
    prismaMock.workout.update.mockResolvedValueOnce(completedWorkout);
    prismaMock.workout.count.mockResolvedValueOnce(3); // below threshold
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce({
      durationWeeks: 2,
      isActive: true,
      _count: { days: 3 }, // totalSessions = 6
    });

    const res = await request(app)
      .post('/api/workouts/w1/complete')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(res.body.workout.completedAt).toBeTruthy();
    expect(prismaMock.workout.update).toHaveBeenCalledWith({
      where: { id: 'w1' },
      data: { completedAt: expect.any(Date) as Date },
    });
  });

  it('flips isActive=false when completion count reaches durationWeeks * planDayCount (6th of 6)', async () => {
    const completedWorkout = { ...WORKOUT_OPEN, completedAt: new Date() };

    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_OPEN);
    prismaMock.workout.update.mockResolvedValueOnce(completedWorkout);
    prismaMock.workout.count.mockResolvedValueOnce(6); // exactly at threshold
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce({
      durationWeeks: 2,
      isActive: true,
      _count: { days: 3 }, // totalSessions = 6
    });
    prismaMock.workoutPlan.update.mockResolvedValueOnce({ id: 'p1', isActive: false });

    const res = await request(app)
      .post('/api/workouts/w1/complete')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(prismaMock.workoutPlan.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { isActive: false },
    });
  });

  it('does NOT flip isActive when count is below threshold (5th of 6)', async () => {
    const completedWorkout = { ...WORKOUT_OPEN, completedAt: new Date() };

    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_OPEN);
    prismaMock.workout.update.mockResolvedValueOnce(completedWorkout);
    prismaMock.workout.count.mockResolvedValueOnce(5); // below threshold
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce({
      durationWeeks: 2,
      isActive: true,
      _count: { days: 3 }, // totalSessions = 6
    });

    const res = await request(app)
      .post('/api/workouts/w1/complete')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    expect(prismaMock.workoutPlan.update).not.toHaveBeenCalled();
  });

  it('does NOT flip isActive again when plan is already inactive (defensive — 7th of 6)', async () => {
    const completedWorkout = { ...WORKOUT_OPEN, completedAt: new Date() };

    prismaMock.user.findUnique.mockResolvedValueOnce(USER_1);
    prismaMock.workout.findUnique.mockResolvedValueOnce(WORKOUT_OPEN);
    prismaMock.workout.update.mockResolvedValueOnce(completedWorkout);
    prismaMock.workout.count.mockResolvedValueOnce(7); // past threshold
    prismaMock.workoutPlan.findUnique.mockResolvedValueOnce({
      durationWeeks: 2,
      isActive: false, // already inactive
      _count: { days: 3 },
    });

    const res = await request(app)
      .post('/api/workouts/w1/complete')
      .set('Cookie', [signTestCookie('u1')]);

    expect(res.status).toBe(200);
    // plan.isActive is false so the deactivation branch is skipped
    expect(prismaMock.workoutPlan.update).not.toHaveBeenCalled();
  });
});
