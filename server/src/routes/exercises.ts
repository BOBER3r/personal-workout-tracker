import { Router, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { listExercisesQuerySchema } from '../schemas/exercises';

export const exercisesRouter = Router();

function badRequest(res: Response, err: z.ZodError) {
  const msg = err.issues[0]?.message ?? 'Invalid request';
  return res.status(400).json({ error: msg });
}

exercisesRouter.get('/', async (req: Request, res: Response) => {
  const parsed = listExercisesQuerySchema.safeParse(req.query);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { q, muscle, equipment, page, pageSize } = parsed.data;

  const where: Prisma.ExerciseWhereInput = {};
  if (muscle) where.primaryMuscle = muscle;
  if (equipment) where.equipment = equipment;
  if (q) {
    where.name = { contains: q, mode: 'insensitive' };
  }

  const [items, total] = await Promise.all([
    prisma.exercise.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.exercise.count({ where }),
  ]);

  return res.json({ items, page, pageSize, total });
});

exercisesRouter.get('/:slug', async (req: Request, res: Response) => {
  const { slug } = req.params;
  const exercise = await prisma.exercise.findUnique({ where: { slug } });
  if (!exercise) return res.status(404).json({ error: 'Exercise not found' });
  return res.json({ exercise });
});
