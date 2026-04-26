import type { Workout } from './workouts';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * A single exercise within a plan day.
 * Note: when reading from the DB, Prisma returns `exercises` as `JsonValue`.
 * This type is the expected shape after a type assertion at the boundary.
 */
export type PlanExercise = {
  exerciseSlug: string;
  sets: number;
  reps: number;
  restSeconds: number;
  notes?: string;
};

export type PlanDay = {
  id: string;
  planId: string;
  dayIndex: number;
  title: string | null;
  exercises: PlanExercise[]; // type-asserted from JSON — server guarantees this shape
};

export type Plan = {
  id: string;
  userId: string;
  title: string;
  goal: string;
  durationWeeks: number;
  isActive: boolean;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  days: PlanDay[];
};

export type CreatePlanBody = {
  title: string;
  goal: 'strength' | 'hypertrophy' | 'endurance' | 'fat-loss';
  durationWeeks: number;
  days: Array<{
    dayIndex: number;
    title?: string;
    exercises: PlanExercise[];
  }>;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// ─── Plan API helpers ─────────────────────────────────────────────────────────

export async function createPlan(body: CreatePlanBody): Promise<{ plan: Plan }> {
  return apiRequest('/api/plans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function listPlans(signal?: AbortSignal): Promise<{ plans: Plan[] }> {
  return apiRequest('/api/plans', { signal });
}

export async function getPlan(id: string, signal?: AbortSignal): Promise<{ plan: Plan }> {
  return apiRequest(`/api/plans/${encodeURIComponent(id)}`, { signal });
}

export async function activatePlan(id: string): Promise<{ plan: Plan }> {
  return apiRequest(`/api/plans/${encodeURIComponent(id)}/activate`, { method: 'PATCH' });
}

export async function deletePlan(id: string): Promise<void> {
  return apiRequest(`/api/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ─── Plan Progress types + helpers ────────────────────────────────────────────

export type PlanProgress = {
  completedSessions: number;
  totalSessions: number;
  currentDayIndex: number;
  currentWeek: number;
};

export async function getPlanProgress(
  id: string,
  signal?: AbortSignal,
): Promise<PlanProgress> {
  return apiRequest(`/api/plans/${encodeURIComponent(id)}/progress`, { signal });
}

export async function startPlanDay(
  id: string,
  dayIndex: number,
  signal?: AbortSignal,
): Promise<{ workout: Workout; skipped: string[] }> {
  return apiRequest(`/api/plans/${encodeURIComponent(id)}/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dayIndex }),
    signal,
  });
}
