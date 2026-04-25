import type { Request, Response, NextFunction } from 'express';
import type { WorkoutPlan } from '@prisma/client';
import { prisma } from '../lib/prisma';

// Extend Express.Request to carry the loaded plan.
declare global {
  namespace Express {
    interface Request {
      plan?: WorkoutPlan;
    }
  }
}

/**
 * Must be mounted AFTER requireAuth (which populates req.user).
 *
 * Reads :id from req.params, fetches the WorkoutPlan from DB.
 * - 404 if not found
 * - 403 if plan.userId !== req.user.id (cross-user ownership check)
 * - Attaches req.plan for downstream handlers on success
 */
export async function loadPlan(req: Request, res: Response, next: NextFunction) {
  const { id } = req.params;
  const plan = await prisma.workoutPlan.findUnique({ where: { id } });
  if (!plan) return res.status(404).json({ error: 'Plan not found' });
  if (plan.userId !== req.user!.id) return res.status(403).json({ error: 'Forbidden' });
  req.plan = plan;
  return next();
}
