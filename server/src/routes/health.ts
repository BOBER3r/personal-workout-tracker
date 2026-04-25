import { Router } from 'express';
import { APP_VERSION } from '../version';
import { prisma } from '../lib/prisma';

export const healthRouter = Router();

const DB_TIMEOUT_MS = 2000;

async function pingDb(): Promise<boolean> {
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('db-timeout')), DB_TIMEOUT_MS),
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}

healthRouter.get('/', async (_req, res) => {
  const dbOk = await pingDb();
  if (!dbOk) {
    return res.status(503).json({ ok: false, db: 'down', version: APP_VERSION });
  }
  return res.status(200).json({ ok: true, db: 'up', version: APP_VERSION });
});
