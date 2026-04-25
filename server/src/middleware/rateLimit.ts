import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  limit: 10,                 // 10 req / IP / window
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
  // Skip rate limiting in test env so supertest cases don't hit 429
  skip: () => process.env.NODE_ENV === 'test',
});

// Per-user limiter for AI endpoint. 5 req / minute / user.
// keyGenerator returns req.user.id — requireAuth always runs before this middleware,
// so req.user is guaranteed to be set on any request that reaches this limiter.
// In NODE_ENV=test we skip entirely (matches the existing pattern).
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many AI requests, please slow down.' },
  // requireAuth has already verified the user before this runs — req.user is defined.
  keyGenerator: (req: Request) => req.user?.id ?? 'anon',
  validate: { trustProxy: false, xForwardedForHeader: false },
  skip: () => process.env.NODE_ENV === 'test',
});
