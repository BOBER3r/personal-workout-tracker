import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';

// vi.hoisted ensures these are created before vi.mock() factory runs.
const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  exercise: { findMany: vi.fn() },
  workout: { findMany: vi.fn() },
}));

vi.mock('./lib/prisma', () => ({ prisma: prismaMock }));

import { app } from './app';
import { signTestCookie } from './test-helpers/cookie';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const USER = {
  id: 'u1',
  email: 'me@example.com',
  passwordHash: 'x',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const SEED = [
  { slug: 'bench-press', name: 'Bench Press',            primaryMuscle: 'chest', equipment: 'barbell'    },
  { slug: 'pushup',      name: 'Push-up',                primaryMuscle: 'chest', equipment: 'bodyweight' },
  { slug: 'incline-db',  name: 'Incline Dumbbell Press', primaryMuscle: 'chest', equipment: 'dumbbell'   },
];

const VALID_BODY = {
  goal: 'hypertrophy',
  equipment: ['barbell', 'dumbbell', 'bodyweight'],
  focus: ['chest'],
  durationMinutes: 45,
};

// Minimal valid OpenRouter response containing SEED slugs.
function openRouterOkResponse() {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{
        message: {
          content: JSON.stringify({
            title: 'Chest day',
            blocks: [
              { exerciseSlug: 'bench-press', exerciseName: 'wrong-name', sets: 4, reps: 10, restSeconds: 90 },
              { exerciseSlug: 'pushup',      exerciseName: 'whatever',   sets: 3, reps: 12, restSeconds: 60 },
              { exerciseSlug: 'incline-db',  exerciseName: 'meh',        sets: 4, reps: 10, restSeconds: 90 },
            ],
          }),
        },
      }],
    }),
  };
}

// ─── Setup / teardown ─────────────────────────────────────────────────────────

beforeEach(() => {
  prismaMock.user.findUnique.mockReset().mockResolvedValue(USER);
  prismaMock.workout.findMany.mockReset().mockResolvedValue([]);
  prismaMock.exercise.findMany.mockReset().mockResolvedValue(SEED);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('POST /api/ai/recommend', () => {
  it('returns 401 without cookie', async () => {
    const res = await request(app).post('/api/ai/recommend').send(VALID_BODY);
    expect(res.status).toBe(401);
  });

  it('returns 400 when goal is invalid', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send({ ...VALID_BODY, goal: 'bulking' });
    expect(res.status).toBe(400);
  });

  it('no API key → provider: rules', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);
    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
    expect(res.body.workout.blocks.length).toBeGreaterThanOrEqual(3);
  });

  it('empty-string API key treated as missing → provider: rules', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '   ');
    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);
    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
  });

  it('OpenRouter success → provider: openrouter, model present, name canonicalized', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test');
    vi.stubGlobal('fetch', vi.fn(async () => openRouterOkResponse()));

    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('openrouter');
    expect(typeof res.body.model).toBe('string');
    // Canonical DB name should override the LLM-supplied name
    expect(res.body.workout.blocks[0].exerciseName).toBe('Bench Press');
  });

  it('OpenRouter network error → fallback to rules', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNRESET'); }));

    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
  });

  it('OpenRouter malformed JSON → fallback to rules', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test');
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: 'not json {' } }] }),
    })));

    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
  });

  it('LLM returns slug not in DB → fallback to rules', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test');
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              title: 'Bogus',
              blocks: [
                { exerciseSlug: 'made-up',     exerciseName: 'X', sets: 3, reps: 10, restSeconds: 60 },
                { exerciseSlug: 'pushup',      exerciseName: 'X', sets: 3, reps: 10, restSeconds: 60 },
                { exerciseSlug: 'bench-press', exerciseName: 'X', sets: 3, reps: 10, restSeconds: 60 },
              ],
            }),
          },
        }],
      }),
    })));

    // The validateAndEnrich query returns only known slugs (2 of 3), so length mismatch → fallback
    // We need the mock to return fewer slugs when the validation query runs with the LLM slugs
    prismaMock.exercise.findMany.mockImplementation(async (args: { where?: { slug?: { in?: string[] } }; primaryMuscle?: unknown } = {}) => {
      // If this is a slug-validation query (has slug.in), only return known slugs
      if (args.where?.slug?.in) {
        return SEED.filter((s) => args.where!.slug!.in!.includes(s.slug));
      }
      return SEED;
    });

    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
  });

  it('PII guard: prompt body sent to OpenRouter contains no email and no userId', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test');
    const fetchMock = vi.fn(async () => openRouterOkResponse());
    vi.stubGlobal('fetch', fetchMock);

    await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);

    expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
    const sentBody = String((fetchMock.mock.calls[0] as [string, { body?: string }])[1]?.body ?? '');
    expect(sentBody).not.toContain('me@example.com');
    expect(sentBody).not.toContain('u1'); // userId
  });

  it('endpoint resolves in < 25s even when fetch rejects after a short delay', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test');
    // Fetch rejects after 50ms — exercises the fallback path without a true 25s wait.
    vi.stubGlobal('fetch', vi.fn(() => new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error('simulated timeout')), 50);
    })));

    const start = Date.now();
    const res = await request(app)
      .post('/api/ai/recommend')
      .set('Cookie', [signTestCookie('u1')])
      .send(VALID_BODY);
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(25_000);
    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
  }, 30_000);
});
