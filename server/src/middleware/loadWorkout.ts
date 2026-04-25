import type { Request, Response, NextFunction } from 'express';
import type { Workout } from '@prisma/client';
import { prisma } from '../lib/prisma';

// Extend Express.Request to carry the loaded workout.
declare global {
  namespace Express {
    interface Request {
      workout?: Workout;
    }
  }
}

/**
 * Must be mounted AFTER requireAuth (which populates req.user).
 *
 * Reads :id from req.params, fetches the Workout from DB.
 * - 404 if not found
 * - 403 if workout.userId !== req.user.id (cross-user ownership check)
 * - Attaches req.workout for downstream handlers on success
 */
export async function loadWorkout(req: Request, res: Response, next: NextFunction) {
  const { id } = req.params;
  const workout = await prisma.workout.findUnique({ where: { id } });
  if (!workout) return res.status(404).json({ error: 'Workout not found' });
  if (workout.userId !== req.user!.id) return res.status(403).json({ error: 'Forbidden' });
  req.workout = workout;
  return next();
}
