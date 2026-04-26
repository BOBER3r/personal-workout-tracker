import { z } from 'zod';

export const createWorkoutSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  notes: z.string().max(5000).optional(),
  date: z.coerce.date().optional(),
});

export const updateWorkoutSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  notes: z.string().max(5000).optional(),
  date: z.coerce.date().optional(),
});

export const addExerciseSchema = z.object({
  exerciseId: z.string().min(1),
});

export const addSetSchema = z.object({
  reps: z.number().int().min(0),
  weight: z.number().min(0),
  rpe: z.number().min(0).max(10).optional(),
});

export const updateSetSchema = z.object({
  reps: z.number().int().min(0).optional(),
  weight: z.number().min(0).optional(),
  rpe: z.number().min(0).max(10).nullable().optional(),
  completed: z.boolean().optional(),
});

export type CreateWorkoutBody = z.infer<typeof createWorkoutSchema>;
export type UpdateWorkoutBody = z.infer<typeof updateWorkoutSchema>;
export type AddExerciseBody = z.infer<typeof addExerciseSchema>;
export type AddSetBody = z.infer<typeof addSetSchema>;
export type UpdateSetBody = z.infer<typeof updateSetSchema>;
