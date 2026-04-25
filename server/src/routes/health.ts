import { Router } from 'express';
import { APP_VERSION } from '../version';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({ ok: true, version: APP_VERSION });
});
