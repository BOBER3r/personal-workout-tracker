// AI workout recommendation API helper.
// PII RULE: this module never sends user email or userId — only the form inputs.

// ─── Types ────────────────────────────────────────────────────────────────────

export type Goal = 'strength' | 'hypertrophy' | 'endurance' | 'fat-loss';

export type RecommendInput = {
  goal: Goal;
  equipment: string[];
  focus: string[];
  durationMinutes: number;
};

export type WorkoutBlock = {
  exerciseSlug: string;
  exerciseName: string;
  sets: number;
  reps: number;
  restSeconds: number;
  notes?: string;
};

export type RecommendResponse = {
  provider: 'openrouter' | 'rules';
  model?: string;
  workout: { title: string; blocks: WorkoutBlock[] };
};

// ─── API helper ───────────────────────────────────────────────────────────────

export async function recommendWorkout(
  body: RecommendInput,
  signal?: AbortSignal,
): Promise<RecommendResponse> {
  const res = await fetch('/api/ai/recommend', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed: ${res.status}`);
  }
  return res.json() as Promise<RecommendResponse>;
}
