import { z } from 'zod';

export const listExercisesQuerySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  muscle: z.string().trim().min(1).max(50).optional(),
  equipment: z.string().trim().min(1).max(50).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

export type ListExercisesQuery = z.infer<typeof listExercisesQuerySchema>;
