/**
 * Exercise route tests using a mocked Prisma client.
 * No live Postgres is required — vi.mock('./lib/prisma') intercepts all DB calls.
 *
 * We use vi.hoisted() + vi.fn() matching the same pattern as auth.test.ts.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures these are created before vi.mock() factory runs.
const prismaMock = vi.hoisted(() => ({
  exercise: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
  },
}));

// Hoisted mock — replaces ./lib/prisma so routes see our stub.
vi.mock('./lib/prisma', () => ({
  prisma: prismaMock,
}));

import { app } from './app';

const sampleRow = {
  id: 'e1',
  slug: 'barbell-bench-press',
  name: 'Barbell Bench Press',
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps', 'shoulders'],
  equipment: 'barbell',
  mechanic: 'compound',
  instructions: 'Lie back on a flat bench...',
  mediaUrl: 'https://example.com/img.jpg',
  createdAt: new Date('2024-01-01'),
};

beforeEach(() => {
  prismaMock.exercise.findMany.mockReset();
  prismaMock.exercise.findUnique.mockReset();
  prismaMock.exercise.count.mockReset();
});

describe('GET /api/exercises', () => {
  it('returns paginated items + total (200)', async () => {
    prismaMock.exercise.findMany.mockResolvedValueOnce([sampleRow]);
    prismaMock.exercise.count.mockResolvedValueOnce(1);

    const res = await request(app).get('/api/exercises');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(24);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].slug).toBe('barbell-bench-press');
  });

  it('filters by muscle — passes primaryMuscle to where clause', async () => {
    prismaMock.exercise.findMany.mockResolvedValueOnce([sampleRow]);
    prismaMock.exercise.count.mockResolvedValueOnce(1);

    const res = await request(app).get('/api/exercises?muscle=chest');

    expect(res.status).toBe(200);
    const args = prismaMock.exercise.findMany.mock.calls[0][0] as { where: { primaryMuscle?: string }; take: number; skip: number };
    expect(args.where.primaryMuscle).toBe('chest');
    expect(args.take).toBe(24);
    expect(args.skip).toBe(0);
  });

  it('rejects pageSize > 100 with 400', async () => {
    const res = await request(app).get('/api/exercises?pageSize=500');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

describe('GET /api/exercises/:slug', () => {
  it('returns 200 with the exercise on a known slug', async () => {
    prismaMock.exercise.findUnique.mockResolvedValueOnce(sampleRow);

    const res = await request(app).get('/api/exercises/barbell-bench-press');

    expect(res.status).toBe(200);
    expect(res.body.exercise.slug).toBe('barbell-bench-press');
  });

  it('returns 404 on unknown slug', async () => {
    prismaMock.exercise.findUnique.mockResolvedValueOnce(null);

    const res = await request(app).get('/api/exercises/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Exercise not found' });
  });
});
