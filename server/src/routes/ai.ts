// AI workout recommendation endpoint.
// All routes require auth (applied at router level).
// POST /recommend is further rate-limited per user (5 req/min, skipped in test).
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/requireAuth';
import { aiRateLimiter } from '../middleware/rateLimit';
import { recommend } from '../services/recommender';
import { recommendInputSchema } from '../services/recommender/types';

export const aiRouter = Router();

// All endpoints require auth.
aiRouter.use(requireAuth);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function badRequest(res: Response, err: z.ZodError) {
  const msg = err.issues[0]?.message ?? 'Invalid request';
  return res.status(400).json({ error: msg });
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// POST /api/ai/recommend — rate limited to 5 req/min/user (test env skips).
aiRouter.post('/recommend', aiRateLimiter, async (req: Request, res: Response) => {
  const parsed = recommendInputSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);

  const result = await recommend(parsed.data, {
    userId: req.user!.id,
    db: prisma,
  });
  return res.json(result);
});
