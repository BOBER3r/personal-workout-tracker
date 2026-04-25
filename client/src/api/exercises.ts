export type Exercise = {
  id: string;
  slug: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  mechanic: string | null;
  instructions: string | null;
  mediaUrl: string | null;
  createdAt: string;
};

export type ListExercisesResponse = {
  items: Exercise[];
  page: number;
  pageSize: number;
  total: number;
};

export type ListExercisesParams = {
  q?: string;
  muscle?: string;
  equipment?: string;
  page?: number;
  pageSize?: number;
};

export async function listExercises(
  params: ListExercisesParams,
  signal?: AbortSignal,
): Promise<ListExercisesResponse> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.muscle) qs.set('muscle', params.muscle);
  if (params.equipment) qs.set('equipment', params.equipment);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));

  const res = await fetch(`/api/exercises?${qs.toString()}`, {
    credentials: 'include',
    signal,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed: ${res.status}`);
  }
  return res.json() as Promise<ListExercisesResponse>;
}

export async function getExercise(slug: string, signal?: AbortSignal): Promise<Exercise> {
  const res = await fetch(`/api/exercises/${encodeURIComponent(slug)}`, {
    credentials: 'include',
    signal,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed: ${res.status}`);
  }
  const data = (await res.json()) as { exercise: Exercise };
  return data.exercise;
}
