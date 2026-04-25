/**
 * Auth route tests using a mocked Prisma client.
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
    update: vi.fn(),
    delete: vi.fn(),
    findMany: vi.fn(),
  },
}));

// Hoisted mock — replaces ./lib/prisma so routes and requireAuth see our stub.
vi.mock('./lib/prisma', () => ({
  prisma: prismaMock,
}));

import { app } from './app';
import { hashPassword } from './lib/password';

beforeEach(() => {
  prismaMock.user.findUnique.mockReset();
  prismaMock.user.create.mockReset();
});

// ─── Register ────────────────────────────────────────────────────────────────

describe('POST /api/auth/register', () => {
  it('creates a user and sets a wt_session cookie (201)', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(null);
    prismaMock.user.create.mockResolvedValueOnce({
      id: 'u1',
      email: 'foo@bar.com',
      passwordHash: 'x',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'Foo@Bar.com', password: 'supersecret' });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: 'u1',
      email: 'foo@bar.com',
      createdAt: expect.any(String),
    });
    // passwordHash MUST NOT be in the response body
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const setCookie: string = (res.headers['set-cookie'] as string[])?.[0] ?? '';
    expect(setCookie).toMatch(/wt_session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  it('returns 409 on duplicate email', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'foo@bar.com',
      passwordHash: 'x',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'foo@bar.com', password: 'supersecret' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Email already registered' });
  });

  it('returns 400 on short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'foo@bar.com', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

// ─── Login ───────────────────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  it('returns 200 and sets cookie on valid credentials', async () => {
    const hash = await hashPassword('supersecret');
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'foo@bar.com',
      passwordHash: hash,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'foo@bar.com', password: 'supersecret' });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'u1',
      email: 'foo@bar.com',
      createdAt: expect.any(String),
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    const setCookie: string = (res.headers['set-cookie'] as string[])?.[0] ?? '';
    expect(setCookie).toMatch(/wt_session=/);
  });

  it('returns 401 on wrong password', async () => {
    const hash = await hashPassword('correct-password');
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'foo@bar.com',
      passwordHash: hash,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'foo@bar.com', password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid email or password' });
  });
});

// ─── /me ─────────────────────────────────────────────────────────────────────

describe('GET /api/auth/me', () => {
  it('returns 401 without cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 200 with sanitized user when authenticated', async () => {
    // Step 1: register to get a valid signed session cookie.
    prismaMock.user.findUnique.mockResolvedValueOnce(null); // pre-create duplicate check
    prismaMock.user.create.mockResolvedValueOnce({
      id: 'u1',
      email: 'foo@bar.com',
      passwordHash: await hashPassword('supersecret'),
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    });

    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email: 'foo@bar.com', password: 'supersecret' });

    const cookie = reg.headers['set-cookie'] as string[];
    expect(cookie).toBeDefined();

    // Step 2: GET /me with the cookie — requireAuth calls findUnique once, handler once.
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'foo@bar.com',
      passwordHash: 'x',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    });

    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'u1',
      email: 'foo@bar.com',
      createdAt: expect.any(String),
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});

// ─── Logout ──────────────────────────────────────────────────────────────────

describe('POST /api/auth/logout', () => {
  it('returns 200 and clears the wt_session cookie', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    // The Set-Cookie header should clear the cookie (Max-Age=0 or Expires in the past)
    const setCookie: string = (res.headers['set-cookie'] as string[])?.[0] ?? '';
    expect(setCookie).toMatch(/wt_session=/);
    const isCleared =
      setCookie.includes('Max-Age=0') ||
      setCookie.includes('Expires=Thu, 01 Jan 1970') ||
      setCookie.includes('Expires=Thu, 01-Jan-1970');
    expect(isCleared).toBe(true);
  });
});
