import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

// vi.mock is hoisted — mock prisma BEFORE importing app so the health route
// gets the mocked singleton rather than the real one.
vi.mock('./lib/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

import { app } from './app';
import { prisma } from './lib/prisma';

describe('GET /api/health', () => {
  it('returns ok=true with db=up when DB is reachable', async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ '?column?': 1 }] as unknown[]);
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: 'up', version: expect.any(String) });
  });

  it('returns 503 with db=down when prisma throws', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('connection refused'));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, db: 'down', version: expect.any(String) });
  });

  it('returns JSON 404 for unknown /api/* (not HTML)', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});
