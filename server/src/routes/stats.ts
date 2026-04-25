import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/requireAuth';
import {
  computeVolumeSeries,
  computeWeeklySummary,
  type WorkoutWithRelations,
} from '../services/stats';
import { computeExerciseSeries, type SetWithContext } from '../services/prs';

export const statsRouter = Router();

// Apply requireAuth at router level — all endpoints need auth.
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

// GET /api/stats/exercises/:slug — per-exercise PR series for the current user.
// 401 (router-level requireAuth), 404 if slug doesn't match an Exercise,
// 200 { points: ExercisePoint[] } — empty array if user has no sets for it (still 200).
statsRouter.get('/exercises/:slug', async (req: Request, res: Response) => {
  const { slug } = req.params;
  const exercise = await prisma.exercise.findUnique({ where: { slug } });
  if (!exercise) return res.status(404).json({ error: 'Exercise not found' });

  const sets = await prisma.set.findMany({
    where: {
      workoutExercise: {
        exerciseId: exercise.id,
        workout: { userId: req.user!.id },
      },
    },
    select: {
      id: true,
      order: true,
      reps: true,
      weight: true,
      workoutExercise: {
        select: {
          exerciseId: true,
          order: true,
          workout: { select: { id: true, date: true } },
        },
      },
    },
    orderBy: [
      { workoutExercise: { workout: { date: 'asc' } } },
      { workoutExercise: { order: 'asc' } },
      { order: 'asc' },
    ],
  });

  // Cast: Prisma.Decimal weight → Number() handled inside computeExerciseSeries via Number(weight).
  const points = computeExerciseSeries(sets as unknown as SetWithContext[]);
  return res.json({ points });
});
