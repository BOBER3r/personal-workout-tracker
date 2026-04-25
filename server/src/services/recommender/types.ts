// Shared types + the canonical zod schema for the AI workout response.
// This schema is the single source of truth — it validates BOTH:
//   - the OpenRouter LLM output (after JSON.parse)
//   - the API response body returned to the client.
import { z } from 'zod';

// ─── Request ──────────────────────────────────────────────────────────────────
export const GOALS = ['strength', 'hypertrophy', 'endurance', 'fat-loss'] as const;
export type Goal = (typeof GOALS)[number];

// Mirrors the muscle taxonomy in services/stats.ts (MUSCLE_GROUPS) — but
// 'other' is excluded from the user-facing focus picker (no point training "other").
export const FOCUS_MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core'] as const;

export const recommendInputSchema = z.object({
  goal: z.enum(GOALS),
  equipment: z.array(z.string().min(1)).max(20),
  focus: z.array(z.enum(FOCUS_MUSCLES)).min(1).max(7),
  durationMinutes: z.number().int().min(15).max(120),
});
export type RecommendInput = z.infer<typeof recommendInputSchema>;

// ─── Response ─────────────────────────────────────────────────────────────────
export const workoutBlockSchema = z.object({
  exerciseSlug: z.string().min(1),
  exerciseName: z.string().min(1),
  sets: z.number().int().min(1).max(10),
  reps: z.number().int().min(1).max(50),
  restSeconds: z.number().int().min(0).max(600),
  notes: z.string().max(500).optional(),
});

export const workoutSchema = z.object({
  title: z.string().min(1).max(200),
  blocks: z.array(workoutBlockSchema).min(3).max(10),
});
export type WorkoutSuggestion = z.infer<typeof workoutSchema>;

export const recommendResponseSchema = z.object({
  provider: z.enum(['openrouter', 'rules']),
  model: z.string().optional(),
  workout: workoutSchema,
});
export type RecommendResponse = z.infer<typeof recommendResponseSchema>;

// Compact summary type for the prompt — date + names ONLY (no PII)
export type WorkoutHistoryItem = { date: string; exerciseNames: string[] };

// Custom error for the OpenRouter wrapper so the orchestrator can distinguish
// transient/network/parse failures and uniformly fall back.
export class OpenRouterError extends Error {
  constructor(message: string, public cause?: unknown) {
    super(message);
    this.name = 'OpenRouterError';
  }
}
