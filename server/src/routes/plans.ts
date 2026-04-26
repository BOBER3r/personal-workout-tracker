import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/requireAuth';
import { loadPlan } from '../middleware/loadPlan';
import { createPlanSchema, startSessionSchema, type PlanExerciseInput } from '../schemas/plans';
import { toApiWorkout } from '../lib/serializeWorkout';
import { computeProgress } from '../services/planProgress';

export const plansRouter = Router();

// Inline helper — same pattern as workouts.ts
function badRequest(res: Response, err: z.ZodError) {
  const msg = err.issues[0]?.message ?? 'Invalid request';
  return res.status(400).json({ error: msg });
}

// All endpoints require auth
plansRouter.use(requireAuth);

// POST /api/plans — create a new plan
plansRouter.post('/', async (req: Request, res: Response) => {
  const parsed = createPlanSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { title, goal, durationWeeks, days } = parsed.data;

  // Validate every exerciseSlug exists in the Exercise table
  const slugs = Array.from(
    new Set(days.flatMap((d) => d.exercises.map((e) => e.exerciseSlug))),
  );
  const found = await prisma.exercise.findMany({
    where: { slug: { in: slugs } },
    select: { slug: true },
  });
  const knownSlugs = new Set(found.map((e) => e.slug));
  const missing = slugs.filter((s) => !knownSlugs.has(s));
  if (missing.length > 0) {
    return res.status(400).json({ error: `Unknown exerciseSlug(s): ${missing.join(', ')}` });
  }

  const plan = await prisma.workoutPlan.create({
    data: {
      userId: req.user!.id,
      title,
      goal,
      durationWeeks,
      // isActive defaults to false in schema
      days: {
        create: days.map((d) => ({
          dayIndex: d.dayIndex,
          title: d.title ?? null,
          exercises: d.exercises, // JSON column — Prisma accepts plain JS objects/arrays
        })),
      },
    },
    include: { days: { orderBy: { dayIndex: 'asc' } } },
  });

  return res.status(201).json({ plan });
});

// GET /api/plans — list current user's plans (with days included for Dashboard use)
plansRouter.get('/', async (req: Request, res: Response) => {
  const plans = await prisma.workoutPlan.findMany({
    where: { userId: req.user!.id },
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    include: { days: { orderBy: { dayIndex: 'asc' } } },
  });
  return res.json({ plans });
});

// GET /api/plans/:id — detail with days
plansRouter.get('/:id', loadPlan, async (req: Request, res: Response) => {
  const plan = await prisma.workoutPlan.findUnique({
    where: { id: req.plan!.id },
    include: { days: { orderBy: { dayIndex: 'asc' } } },
  });
  return res.json({ plan });
});

// PATCH /api/plans/:id/activate — atomic: deactivate all others, activate this one
plansRouter.patch('/:id/activate', loadPlan, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const id = req.plan!.id;

  const [, activated] = await prisma.$transaction([
    prisma.workoutPlan.updateMany({
      where: { userId, NOT: { id } },
      data: { isActive: false },
    }),
    prisma.workoutPlan.update({
      where: { id },
      data: { isActive: true, activatedAt: new Date() },
      include: { days: { orderBy: { dayIndex: 'asc' } } },
    }),
  ]);

  return res.json({ plan: activated });
});

// POST /api/plans/:id/start — snapshot a plan day into a new workout with pre-created sets
plansRouter.post('/:id/start', loadPlan, async (req: Request, res: Response) => {
  const parsed = startSessionSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { dayIndex } = parsed.data;

  // Fetch plan with its days (req.plan is the bare WorkoutPlan; days live separately)
  const planWithDays = await prisma.workoutPlan.findUnique({
    where: { id: req.plan!.id },
    include: { days: { orderBy: { dayIndex: 'asc' } } },
  });
  if (!planWithDays || dayIndex < 0 || dayIndex >= planWithDays.days.length) {
    return res.status(400).json({ error: 'Invalid dayIndex' });
  }
  const day = planWithDays.days[dayIndex];
  const dayExercises = day.exercises as PlanExerciseInput[];

  // Resolve slugs BEFORE the create — capture skipped list
  const slugs = dayExercises.map((e) => e.exerciseSlug);
  const found = await prisma.exercise.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true },
  });
  const slugToId = new Map(found.map((e) => [e.slug, e.id]));
  const resolved = dayExercises
    .map((pe) => ({ pe, exerciseId: slugToId.get(pe.exerciseSlug) }))
    .filter((r): r is { pe: PlanExerciseInput; exerciseId: string } => Boolean(r.exerciseId));
  const skipped = dayExercises
    .filter((pe) => !slugToId.has(pe.exerciseSlug))
    .map((pe) => pe.exerciseSlug);

  // Single nested write — no awaits in loop, atomic snapshot
  const workout = await prisma.workout.create({
    data: {
      userId: req.user!.id,
      planId: planWithDays.id,
      planDayIndex: dayIndex,
      title: `${planWithDays.title} — Day ${dayIndex + 1}`,
      exercises: {
        create: resolved.map((r, idx) => ({
          exerciseId: r.exerciseId,
          order: idx,
          targetSets: r.pe.sets,
          targetReps: r.pe.reps,
          targetRestSeconds: r.pe.restSeconds,
          sets: {
            create: Array.from({ length: r.pe.sets }, (_, i) => ({
              order: i + 1,
              reps: 0,
              weight: 0,
              completed: false,
            })),
          },
        })),
      },
    },
    include: {
      exercises: {
        include: { exercise: true, sets: { orderBy: { order: 'asc' } } },
        orderBy: { order: 'asc' },
      },
    },
  });

  return res.status(201).json({ workout: toApiWorkout(workout), skipped });
});

// GET /api/plans/:id/progress — completion cursor for the active plan
plansRouter.get('/:id/progress', loadPlan, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const planId = req.plan!.id;

  const [planWithDays, completedSessions] = await Promise.all([
    prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: { days: { select: { id: true } } },
    }),
    prisma.workout.count({
      where: { userId, planId, completedAt: { not: null } },
    }),
  ]);

  const planDayCount = planWithDays?.days.length ?? 0;
  const result = computeProgress({
    durationWeeks: req.plan!.durationWeeks,
    planDayCount,
    completedSessions,
  });

  return res.json(result);
});

// DELETE /api/plans/:id — cascade delete (plan days cascade from WorkoutPlan)
plansRouter.delete('/:id', loadPlan, async (req: Request, res: Response) => {
  await prisma.workoutPlan.delete({ where: { id: req.plan!.id } });
  return res.status(204).send();
});
