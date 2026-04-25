import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../lib/password';
import { signSession, sessionCookieOptions, COOKIE_NAME } from '../lib/jwt';
import { normalizeEmail } from '../lib/email';
import { toPublicUser } from '../lib/sanitize';
import { registerSchema, loginSchema } from '../schemas/auth';
import { requireAuth } from '../middleware/requireAuth';

export const authRouter = Router();

function badRequest(res: Response, err: z.ZodError) {
  // Use first issue message for { error } shape required by spec.
  const msg = err.issues[0]?.message ?? 'Invalid request';
  return res.status(400).json({ error: msg });
}

authRouter.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);

  const email = normalizeEmail(parsed.data.email);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.create({ data: { email, passwordHash } });

  res.cookie(COOKIE_NAME, signSession(user.id), sessionCookieOptions());
  return res.status(201).json({ user: toPublicUser(user) });
});

authRouter.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);

  const email = normalizeEmail(parsed.data.email);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid email or password' });

  res.cookie(COOKIE_NAME, signSession(user.id), sessionCookieOptions());
  return res.status(200).json({ user: toPublicUser(user) });
});

authRouter.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  return res.status(200).json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  return res.json({ user: toPublicUser(user) });
});
