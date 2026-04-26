import type { Exercise } from './exercises';

// ─── Response Types ───────────────────────────────────────────────────────────

export type WorkoutSet = {
  id: string;
  workoutExerciseId: string;
  order: number;
  reps: number;
  weight: number;
  rpe: number | null;
  completed: boolean;
  isPRWeight?: boolean;
  isPRReps?: boolean;
};

export type WorkoutExercise = {
  id: string;
  workoutId: string;
  exerciseId: string;
  order: number;
  targetSets: number | null;
  targetReps: number | null;
  targetRestSeconds: number | null;
  exercise: Exercise;
  sets: WorkoutSet[];
};

export type Workout = {
  id: string;
  userId: string;
  date: string;
  title: string | null;
  notes: string | null;
  planId: string | null;
  planDayIndex: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  exercises: WorkoutExercise[];
};

export type WorkoutSummary = Omit<Workout, 'exercises' | 'notes'> & {
  exerciseCount: number;
  totalSets: number;
  totalVolume: number;
};

// ─── Request Types ────────────────────────────────────────────────────────────

export type CreateWorkoutBody = {
  title?: string;
  notes?: string;
  date?: string;
};

export type UpdateWorkoutBody = {
  title?: string;
  notes?: string;
  date?: string;
};

export type AddSetBody = {
  reps: number;
  weight: number;
  rpe?: number;
};

export type UpdateSetBody = {
  reps?: number;
  weight?: number;
  rpe?: number | null;
  completed?: boolean;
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

// ─── Workout API helpers ──────────────────────────────────────────────────────

export async function createWorkout(
  body: CreateWorkoutBody = {},
  signal?: AbortSignal,
): Promise<{ workout: Workout }> {
  return apiRequest('/api/workouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

export async function listWorkouts(signal?: AbortSignal): Promise<{ workouts: WorkoutSummary[] }> {
  return apiRequest('/api/workouts', { signal });
}

export async function getWorkout(id: string, signal?: AbortSignal): Promise<{ workout: Workout }> {
  return apiRequest(`/api/workouts/${encodeURIComponent(id)}`, { signal });
}

export async function updateWorkout(
  id: string,
  body: UpdateWorkoutBody,
  signal?: AbortSignal,
): Promise<{ workout: Workout }> {
  return apiRequest(`/api/workouts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

export async function deleteWorkout(id: string, signal?: AbortSignal): Promise<void> {
  return apiRequest(`/api/workouts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    signal,
  });
}

export async function completeWorkout(
  id: string,
  signal?: AbortSignal,
): Promise<{ workout: Workout }> {
  return apiRequest(`/api/workouts/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
    signal,
  });
}

export async function addExercise(
  workoutId: string,
  exerciseId: string,
  signal?: AbortSignal,
): Promise<{ workoutExercise: WorkoutExercise }> {
  return apiRequest(`/api/workouts/${encodeURIComponent(workoutId)}/exercises`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exerciseId }),
    signal,
  });
}

export async function removeExercise(
  workoutId: string,
  weId: string,
  signal?: AbortSignal,
): Promise<void> {
  return apiRequest(
    `/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(weId)}`,
    { method: 'DELETE', signal },
  );
}

export async function addSet(
  workoutId: string,
  weId: string,
  body: AddSetBody,
  signal?: AbortSignal,
): Promise<{ set: WorkoutSet }> {
  return apiRequest(
    `/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(weId)}/sets`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    },
  );
}

export async function updateSet(
  workoutId: string,
  weId: string,
  setId: string,
  body: UpdateSetBody,
  signal?: AbortSignal,
): Promise<{ set: WorkoutSet }> {
  return apiRequest(
    `/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(weId)}/sets/${encodeURIComponent(setId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    },
  );
}

export async function deleteSet(
  workoutId: string,
  weId: string,
  setId: string,
  signal?: AbortSignal,
): Promise<void> {
  return apiRequest(
    `/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(weId)}/sets/${encodeURIComponent(setId)}`,
    { method: 'DELETE', signal },
  );
}
