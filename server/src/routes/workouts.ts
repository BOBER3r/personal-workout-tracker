import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/requireAuth';
import { loadWorkout } from '../middleware/loadWorkout';
import { toApiSet, toApiWorkout } from '../lib/serializeWorkout';
import { computeSetPRFlags, type SetWithContext } from '../services/prs';
import {
  createWorkoutSchema,
  updateWorkoutSchema,
  addExerciseSchema,
  addSetSchema,
  updateSetSchema,
} from '../schemas/workouts';

export const workoutsRouter = Router();

// Inline helper — same pattern as auth.ts and exercises.ts
function badRequest(res: Response, err: z.ZodError) {
  const msg = err.issues[0]?.message ?? 'Invalid request';
  return res.status(400).json({ error: msg });
}

// ─── Workout CRUD ─────────────────────────────────────────────────────────────

// POST /api/workouts — create a new workout
workoutsRouter.post('/', requireAuth, async (req: Request, res: Response) => {
  const parsed = createWorkoutSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { title, notes, date } = parsed.data;

  const workout = await prisma.workout.create({
    data: {
      userId: req.user!.id,
      title,
      notes,
      date: date ?? undefined,
    },
    include: {
      exercises: {
        include: {
          exercise: true,
          sets: { orderBy: { order: 'asc' } },
        },
        orderBy: { order: 'asc' },
      },
    },
  });

  return res.status(201).json({ workout: toApiWorkout(workout) });
});

// GET /api/workouts — list current user's workouts with summary stats
workoutsRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  const rows = await prisma.workout.findMany({
    where: { userId: req.user!.id },
    orderBy: { date: 'desc' },
    include: {
      exercises: {
        select: {
          id: true,
          sets: { select: { reps: true, weight: true } },
        },
      },
    },
  });

  const workouts = rows.map((w) => {
    let totalSets = 0;
    let totalVolume = 0;
    for (const we of w.exercises) {
      for (const s of we.sets) {
        totalSets += 1;
        // s.weight is Prisma.Decimal in prod, plain number in test mocks; Number() handles both
        totalVolume += s.reps * Number(s.weight);
      }
    }
    return {
      id: w.id,
      userId: w.userId,
      date: w.date,
      title: w.title,
      planId: w.planId,
      planDayIndex: w.planDayIndex,
      completedAt: w.completedAt,
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
      exerciseCount: w.exercises.length,
      totalSets,
      totalVolume,
    };
  });

  return res.json({ workouts });
});

// GET /api/workouts/:id — full workout with exercises and sets (includes isPRWeight/isPRReps flags)
workoutsRouter.get('/:id', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const workout = await prisma.workout.findUnique({
    where: { id: req.workout!.id },
    include: {
      exercises: {
        include: {
          exercise: true,
          sets: { orderBy: { order: 'asc' } },
        },
        orderBy: { order: 'asc' },
      },
    },
  });

  if (!workout) return res.status(404).json({ error: 'Workout not found' });

  // Compute isPRWeight / isPRReps flags for each set.
  // Strategy: fetch the user's full set history for the exercise IDs present in this workout,
  // walk them in canonical order, compute PR flags in JS (O(N)). One extra query, no heavy SQL.
  const exerciseIds = new Set(workout.exercises.map((we) => we.exerciseId));

  const allUserSets = await prisma.set.findMany({
    where: {
      workoutExercise: {
        exerciseId: { in: [...exerciseIds] },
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

  const flagged = computeSetPRFlags(allUserSets as unknown as SetWithContext[]);
  const flagMap = new Map(
    flagged.map((s) => [s.id, { isPRWeight: s.isPRWeight, isPRReps: s.isPRReps }]),
  );

  return res.json({ workout: toApiWorkout(workout, flagMap) });
});

// PATCH /api/workouts/:id — update title/notes/date
workoutsRouter.patch('/:id', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const parsed = updateWorkoutSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);

  const workout = await prisma.workout.update({
    where: { id: req.workout!.id },
    data: parsed.data,
    include: {
      exercises: {
        include: {
          exercise: true,
          sets: { orderBy: { order: 'asc' } },
        },
        orderBy: { order: 'asc' },
      },
    },
  });

  return res.json({ workout: toApiWorkout(workout) });
});

// DELETE /api/workouts/:id — cascade delete
workoutsRouter.delete('/:id', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  await prisma.workout.delete({ where: { id: req.workout!.id } });
  return res.status(204).send();
});

// ─── WorkoutExercise endpoints ────────────────────────────────────────────────

// POST /api/workouts/:id/exercises — add an exercise to a workout
workoutsRouter.post('/:id/exercises', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const parsed = addExerciseSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { exerciseId } = parsed.data;

  // Validate exercise exists
  const exercise = await prisma.exercise.findUnique({ where: { id: exerciseId } });
  if (!exercise) return res.status(404).json({ error: 'Exercise not found' });

  // Assign order = count of existing workoutExercises + 1
  const count = await prisma.workoutExercise.count({
    where: { workoutId: req.workout!.id },
  });

  const workoutExercise = await prisma.workoutExercise.create({
    data: {
      workoutId: req.workout!.id,
      exerciseId,
      order: count + 1,
    },
    include: {
      exercise: true,
      sets: { orderBy: { order: 'asc' } },
    },
  });

  return res.status(201).json({ workoutExercise });
});

// DELETE /api/workouts/:id/exercises/:weId
workoutsRouter.delete('/:id/exercises/:weId', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const { weId } = req.params;

  // Validate the workoutExercise belongs to this workout (404, not 403 — path mismatch)
  const we = await prisma.workoutExercise.findUnique({ where: { id: weId } });
  if (!we || we.workoutId !== req.workout!.id) {
    return res.status(404).json({ error: 'Exercise not found in this workout' });
  }

  await prisma.workoutExercise.delete({ where: { id: weId } });
  return res.status(204).send();
});

// ─── Set endpoints ────────────────────────────────────────────────────────────

// POST /api/workouts/:id/exercises/:weId/sets — add a set
workoutsRouter.post('/:id/exercises/:weId/sets', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const { weId } = req.params;

  // Validate weId belongs to req.workout (404 on path mismatch)
  const we = await prisma.workoutExercise.findUnique({ where: { id: weId } });
  if (!we || we.workoutId !== req.workout!.id) {
    return res.status(404).json({ error: 'Exercise not found in this workout' });
  }

  const parsed = addSetSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { reps, weight, rpe } = parsed.data;

  // Assign order = count of existing sets + 1
  const count = await prisma.set.count({ where: { workoutExerciseId: weId } });

  const set = await prisma.set.create({
    data: {
      workoutExerciseId: weId,
      order: count + 1,
      reps,
      weight,
      rpe: rpe ?? null,
    },
  });

  return res.status(201).json({ set: toApiSet(set) });
});

// PATCH /api/workouts/:id/exercises/:weId/sets/:setId — partial update
workoutsRouter.patch('/:id/exercises/:weId/sets/:setId', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const { weId, setId } = req.params;

  // Validate weId belongs to req.workout (404 on path mismatch)
  const we = await prisma.workoutExercise.findUnique({ where: { id: weId } });
  if (!we || we.workoutId !== req.workout!.id) {
    return res.status(404).json({ error: 'Exercise not found in this workout' });
  }

  // Validate setId belongs to this workoutExercise (404 on path mismatch)
  const existingSet = await prisma.set.findUnique({ where: { id: setId } });
  if (!existingSet || existingSet.workoutExerciseId !== weId) {
    return res.status(404).json({ error: 'Set not found in this exercise' });
  }

  const parsed = updateSetSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);

  const set = await prisma.set.update({
    where: { id: setId },
    data: parsed.data,
  });

  // Compute isPRWeight / isPRReps for the updated set — fetch user's full history
  // for this exercise and run computeSetPRFlags (same pattern as GET /api/workouts/:id).
  const allUserSets = await prisma.set.findMany({
    where: {
      workoutExercise: {
        exerciseId: we.exerciseId,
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

  const flagged = computeSetPRFlags(allUserSets as unknown as SetWithContext[]);
  const flags = flagged.find((s) => s.id === setId);

  return res.json({
    set: toApiSet(set, flags ? { isPRWeight: flags.isPRWeight, isPRReps: flags.isPRReps } : undefined),
  });
});

// DELETE /api/workouts/:id/exercises/:weId/sets/:setId
workoutsRouter.delete('/:id/exercises/:weId/sets/:setId', requireAuth, loadWorkout, async (req: Request, res: Response) => {
  const { weId, setId } = req.params;

  // Validate weId belongs to req.workout (404 on path mismatch)
  const we = await prisma.workoutExercise.findUnique({ where: { id: weId } });
  if (!we || we.workoutId !== req.workout!.id) {
    return res.status(404).json({ error: 'Exercise not found in this workout' });
  }

  // Validate setId belongs to this workoutExercise (404 on path mismatch)
  const existingSet = await prisma.set.findUnique({ where: { id: setId } });
  if (!existingSet || existingSet.workoutExerciseId !== weId) {
    return res.status(404).json({ error: 'Set not found in this exercise' });
  }

  await prisma.set.delete({ where: { id: setId } });
  return res.status(204).send();
});
