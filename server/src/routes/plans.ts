import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/requireAuth';
import { loadPlan } from '../middleware/loadPlan';
import { createPlanSchema } from '../schemas/plans';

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

// DELETE /api/plans/:id — cascade delete (plan days cascade from WorkoutPlan)
plansRouter.delete('/:id', loadPlan, async (req: Request, res: Response) => {
  await prisma.workoutPlan.delete({ where: { id: req.plan!.id } });
  return res.status(204).send();
});
