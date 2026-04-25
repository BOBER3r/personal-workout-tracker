import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/requireAuth';
import {
  computeVolumeSeries,
  computeWeeklySummary,
  type WorkoutWithRelations,
} from '../services/stats';

export const statsRouter = Router();

// Apply requireAuth at router level — both endpoints need auth.
statsRouter.use(requireAuth);

// GET /api/stats/volume — last 90 days, grouped by UTC day
statsRouter.get('/volume', async (req: Request, res: Response) => {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const workouts = (await prisma.workout.findMany({
    where: { userId: req.user!.id, date: { gte: since } },
    orderBy: { date: 'asc' },
    include: {
      exercises: {
        include: {
          exercise: { select: { id: true, primaryMuscle: true } },
          sets:     { select: { reps: true, weight: true } },
        },
      },
    },
  })) as unknown as WorkoutWithRelations[];

  return res.json({ series: computeVolumeSeries(workouts) });
});

// GET /api/stats/weekly — last 12 ISO weeks (~84 days). Use 90d window to cover
// edge weeks; trim to 12 in JS.
statsRouter.get('/weekly', async (req: Request, res: Response) => {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const workouts = (await prisma.workout.findMany({
    where: { userId: req.user!.id, date: { gte: since } },
    orderBy: { date: 'asc' },
    include: {
      exercises: {
        include: {
          exercise: { select: { id: true, primaryMuscle: true } },
          sets:     { select: { reps: true, weight: true } },
        },
      },
    },
  })) as unknown as WorkoutWithRelations[];

  const all = computeWeeklySummary(workouts);
  return res.json({ weeks: all.slice(-12) });
});
