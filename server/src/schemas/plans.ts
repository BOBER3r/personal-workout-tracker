import { z } from 'zod';

export const GOALS = ['strength', 'hypertrophy', 'endurance', 'fat-loss'] as const;

export const planExerciseSchema = z.object({
  exerciseSlug: z.string().min(1),
  sets: z.number().int().min(1).max(20),
  reps: z.number().int().min(1).max(100),
  restSeconds: z.number().int().min(0).max(600),
  notes: z.string().max(500).optional(),
});

export const planDaySchema = z.object({
  dayIndex: z.number().int().min(0).max(6),
  title: z.string().max(200).optional(),
  exercises: z.array(planExerciseSchema).min(1).max(20),
});

export const createPlanSchema = z.object({
  title: z.string().min(1).max(80),
  goal: z.enum(GOALS),
  durationWeeks: z.number().int().min(1).max(52),
  days: z.array(planDaySchema).min(1).max(7),
});

export type PlanExerciseInput = z.infer<typeof planExerciseSchema>;
export type PlanDayInput = z.infer<typeof planDaySchema>;
export type CreatePlanBody = z.infer<typeof createPlanSchema>;

export const startSessionSchema = z.object({
  dayIndex: z.number().int().min(0).max(6),
});
export type StartSessionBody = z.infer<typeof startSessionSchema>;
