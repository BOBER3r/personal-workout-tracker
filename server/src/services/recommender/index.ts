// Orchestrator: tries OpenRouter first (if key is set), falls back to the
// deterministic rules-based recommender on any failure, missing key, or
// when the 25-second hard cap fires.
//
// PII NOTE: only date + exercise NAMES are sent to OpenRouter. Never user
// email, userId, workout titles, or any other user-authored content.
import type { PrismaClient } from '@prisma/client';
import { recommendByRules } from './rules';
import { callOpenRouter } from './openrouter';
import { buildMessages } from './prompt';
import type { RecommendInput, RecommendResponse, WorkoutHistoryItem } from './types';

// ─── Constants ────────────────────────────────────────────────────────────────

const HARD_CAP_MS = 25_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Treat empty string the same as missing.
function hasOpenRouterKey(): boolean {
  const k = process.env.OPENROUTER_API_KEY;
  return typeof k === 'string' && k.trim().length > 0;
}

// Fetch last 5 workouts as compact history (date + exercise NAMES only — no PII).
async function fetchUserHistory(
  db: Pick<PrismaClient, 'workout'>,
  userId: string,
): Promise<WorkoutHistoryItem[]> {
  const rows = await db.workout.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    take: 5,
    select: {
      date: true,
      exercises: {
        orderBy: { order: 'asc' },
        select: { exercise: { select: { name: true } } },
      },
    },
  });
  return rows.map((w) => ({
    date: w.date.toISOString().slice(0, 10),
    exerciseNames: w.exercises.map((we) => we.exercise.name),
  }));
}

// Validate every slug in the LLM workout exists in the DB. Returns the canonical
// {slug, name} map so we can REPLACE the LLM-generated names with the DB names.
async function validateAndEnrich(
  db: Pick<PrismaClient, 'exercise'>,
  workout: { blocks: Array<{ exerciseSlug: string }> },
): Promise<Map<string, string> | null> {
  const slugs = [...new Set(workout.blocks.map((b) => b.exerciseSlug))];
  const rows = await db.exercise.findMany({
    where: { slug: { in: slugs } },
    select: { slug: true, name: true },
  });
  if (rows.length !== slugs.length) return null; // ANY missing → fall back
  return new Map(rows.map((r) => [r.slug, r.name]));
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function recommend(
  input: RecommendInput,
  ctx: { userId: string; db: PrismaClient },
): Promise<RecommendResponse> {
  // Short-circuit to rules when no key is configured.
  if (!hasOpenRouterKey()) {
    const workout = await recommendByRules(input, ctx.db);
    return { provider: 'rules', workout };
  }

  const history = await fetchUserHistory(ctx.db, ctx.userId);

  const aiPath = (async (): Promise<RecommendResponse | null> => {
    try {
      const { workout, model } = await callOpenRouter(buildMessages(input, history));
      const slugMap = await validateAndEnrich(ctx.db, workout);
      if (!slugMap) return null; // unknown slug → caller falls back
      const blocks = workout.blocks.map((b) => ({
        ...b,
        exerciseName: slugMap.get(b.exerciseSlug)!, // canonical DB name overrides LLM
      }));
      return { provider: 'openrouter', model, workout: { title: workout.title, blocks } };
    } catch {
      return null;
    }
  })();

  // Hard cap — never hang past 25s. Promise.race against a timer.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), HARD_CAP_MS);
  });

  const winner = await Promise.race([aiPath, timeout]);
  if (timer) clearTimeout(timer);

  if (winner) return winner;

  // Fall back to rules
  const workout = await recommendByRules(input, ctx.db);
  return { provider: 'rules', workout };
}
