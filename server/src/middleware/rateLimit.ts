import rateLimit from 'express-rate-limit';

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  limit: 10,                 // 10 req / IP / window
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
  // Skip rate limiting in test env so supertest cases don't hit 429
  skip: () => process.env.NODE_ENV === 'test',
});
